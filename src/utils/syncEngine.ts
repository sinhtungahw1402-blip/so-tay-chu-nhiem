import { createBackupPayload, isSampleOnly, restoreBackupPayload } from './storage';
import { protectBefore, takeSnapshot } from './safety';
import {
  deriveKey, download, generateSyncCode, normalizeSyncCode, Remote, remoteVersion, SYNC_CODE_LENGTH, SyncKey, upload,
} from './cloudSync';
import { describeChange, massDeletion, mergeSync, same, SyncData, toSyncData } from './syncMerge';

/** Lưu ở IndexedDB riêng, không đụng tới các khóa dữ liệu lớp trong localStorage. */
interface Link {
  id: 'link';
  code: string;
  base: SyncData; // bản đồng bộ gần nhất: gốc để biết mỗi máy đã đổi gì
  remote: Remote;
  at: string;
}

export type SyncStatus =
  | { kind: 'off' }
  | { kind: 'ok'; code: string; at: string }
  | { kind: 'incoming'; code: string; at: string; summary: string; unsent: boolean } // máy khác có thay đổi, chờ bấm Cập nhật
  | { kind: 'blocked'; code: string; at: string; lost: string } // máy này vừa xóa quá nhiều, chờ xác nhận
  | { kind: 'error'; code: string; at: string; message: string; unsent: boolean };

async function idb<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('sochunhiem_dongbo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('state', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('state', mode);
      const req = work(tx.objectStore('state'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
const loadLink = () => idb<Link | undefined>('readonly', s => s.get('link'));
const saveLink = (link: Link) => idb('readwrite', s => s.put(link));

const now = () => new Date().toISOString();
const local = () => toSyncData(createBackupPayload());

const keys = new Map<string, Promise<SyncKey>>();
function keyFor(code: string): Promise<SyncKey> {
  if (!keys.has(code)) {
    const made = deriveKey(code);
    keys.set(code, made);
    made.catch(() => keys.delete(code));
  }
  return keys.get(code)!;
}

/** Mỗi lúc chỉ một việc đồng bộ, kể cả khi mở nhiều tab. */
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(() => (navigator.locks ? (navigator.locks.request('scn-dongbo', work) as Promise<T>) : work()));
  queue = next.catch(() => undefined);
  return next;
}

/** Bản trên mạng đã tải để xem có gì mới, khỏi tải lại khi bấm Cập nhật. */
let peek: (Remote & { data: SyncData }) | null = null;

async function send(link: Link, data: SyncData): Promise<Link | null> {
  const remote = await upload(await keyFor(link.code), data, link.remote);
  if (!remote) return null;
  const next = { ...link, base: data, remote, at: now() };
  await saveLink(next);
  return next;
}

async function look(link: Link): Promise<SyncStatus> {
  const { code } = link;
  const head = await remoteVersion(await keyFor(code));
  if (!head) throw new Error('Không thấy dữ liệu của mã này trên mạng. Hãy tạo mã mới.');
  const mine = local();
  const lost = isSampleOnly() ? null : massDeletion(link.base, mine);
  if (lost) return { kind: 'blocked', code, at: link.at, lost };

  if (head.time !== link.remote.time) {
    if (peek?.time !== head.time) peek = await download(await keyFor(code));
    if (!peek) throw new Error('Không tải được dữ liệu trên mạng.');
    const target = isSampleOnly() ? peek.data : mergeSync(link.base, mine, peek.data).data;
    if (!same(target, mine)) {
      return { kind: 'incoming', code, at: link.at, summary: describeChange(mine, target) || 'có thay đổi', unsent: !isSampleOnly() && !same(mine, link.base) };
    }
    // Máy này đã có đủ mọi thứ trên mạng (ví dụ lần gửi trước bị mất phản hồi)
    link = { ...link, base: peek.data, remote: { time: peek.time, n: peek.n }, at: now() };
    await saveLink(link);
  }
  if (isSampleOnly()) {
    return { kind: 'incoming', code, at: link.at, summary: 'lấy lại toàn bộ dữ liệu lớp', unsent: false };
  }
  if (!same(mine, link.base)) {
    const sent = await send(link, mine);
    if (!sent) return look(link); // máy khác vừa gửi trước một nhịp
    link = sent;
  }
  return { kind: 'ok', code, at: link.at };
}

/** Gửi thay đổi của máy này nếu có, và xem máy khác có gì mới. Không bao giờ sửa dữ liệu trong máy. */
export function syncTick(): Promise<SyncStatus> {
  return exclusive(async () => {
    const link = await loadLink();
    if (!link) return { kind: 'off' };
    try {
      return await look(link);
    } catch (err) {
      return { kind: 'error', code: link.code, at: link.at, message: text(err), unsent: !same(local(), link.base) };
    }
  });
}
const text = (err: unknown) => (err instanceof Error ? err.message : String(err));

export type PullResult = { ok: true; summary: string; conflicts: number } | { ok: false; message: string };

/**
 * Nút Cập nhật: gộp thay đổi của máy khác vào máy này rồi gửi bản gộp lên.
 */
export type PullMode =
  | 'merge'
  | 'accept' // gộp, và chấp nhận việc máy này đã xóa nhiều
  | 'discard'; // bỏ mọi thay đổi chưa gửi của máy này, lấy đúng bản trên mạng
export function pull(mode: PullMode = 'merge'): Promise<PullResult> {
  return exclusive(async () => {
    try {
      const link = await loadLink();
      if (!link) return { ok: false, message: 'Máy này chưa bật đồng bộ.' };
      const theirs = await download(await keyFor(link.code));
      if (!theirs) return { ok: false, message: 'Không thấy dữ liệu trên mạng.' };
      if (!isSampleOnly() && !(await takeSnapshot('Trước khi cập nhật từ máy khác'))) {
        return { ok: false, message: 'Không tạo được bản sao lưu trong máy nên chưa cập nhật.' };
      }
      // Từ đây tới lúc ghi xong không chờ gì, để không lọt thao tác nào của thầy/cô
      const mine = local();
      const whole = mode === 'discard' || isSampleOnly();
      if (!whole && mode !== 'accept') {
        const lost = massDeletion(link.base, mine);
        if (lost) return { ok: false, message: `Máy này vừa xóa ${lost}. Hãy chọn trong mục Đồng bộ trước.` };
      }
      const { data, conflicts } = whole ? { data: theirs.data, conflicts: 0 } : mergeSync(link.base, mine, theirs.data);
      const gone = massDeletion(mine, data);
      if (gone && !whole && !confirm(`Bản mới sẽ xóa ${gone} khỏi máy này.\n\nỨng dụng đã sao lưu trong máy. Vẫn cập nhật?`)) {
        return { ok: false, message: 'Chưa cập nhật, dữ liệu máy này giữ nguyên.' };
      }
      const res = restoreBackupPayload({ ...data, exportedAt: now() });
      if (!res.success) return { ok: false, message: res.message };
      const next: Link = { ...link, base: theirs.data, remote: { time: theirs.time, n: theirs.n }, at: now() };
      await saveLink(next);
      const summary = describeChange(mine, data);
      if (!same(data, theirs.data)) await send(next, local()).catch(() => null); // lỗi mạng thì nhịp sau gửi lại
      return { ok: true, summary, conflicts };
    } catch (err) {
      return { ok: false, message: text(err) };
    }
  });
}

/** Bật đồng bộ lần đầu: máy đang có dữ liệu lớp tạo mã. */
export function startSync(): Promise<void> {
  return exclusive(async () => {
    if (isSampleOnly()) throw new Error('Máy này chưa có dữ liệu lớp. Hãy tạo mã ở máy đang dùng, rồi nhập mã vào đây.');
    const code = generateSyncCode();
    const data = local();
    const remote = await upload(await keyFor(code), data, null);
    if (!remote) throw new Error('Không tạo được mã, hãy thử lại.');
    await saveLink({ id: 'link', code, base: data, remote, at: now() });
  });
}

/** Máy khác nhập mã. Trả về dữ liệu tìm thấy để hỏi trước khi thay. */
export async function findSync(input: string): Promise<{ code: string; found: Remote & { data: SyncData } }> {
  const code = normalizeSyncCode(input);
  if (code.length !== SYNC_CODE_LENGTH) throw new Error(`Mã đồng bộ gồm ${SYNC_CODE_LENGTH} ký tự.`);
  const found = await download(await keyFor(code));
  if (!found) throw new Error('Không tìm thấy mã này. Hãy xem lại từng ký tự.');
  return { code, found };
}

export function joinSync(code: string, found: Remote & { data: SyncData }): Promise<void> {
  return exclusive(async () => {
    if (!(await protectBefore('Trước khi nối đồng bộ với máy khác'))) throw new Error('Chưa sao lưu được nên chưa nối.');
    const res = restoreBackupPayload({ ...found.data, exportedAt: now() });
    if (!res.success) throw new Error(res.message);
    await saveLink({ id: 'link', code, base: found.data, remote: { time: found.time, n: found.n }, at: now() });
  });
}

export const stopSync = () => exclusive(() => idb('readwrite', s => s.delete('link')));
