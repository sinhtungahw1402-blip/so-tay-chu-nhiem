import { isBackupData } from './storage';
import { SYNC_API_KEY, SYNC_HOST, SYNC_PROJECT_ID } from './syncConfig';
import { SyncData } from './syncMerge';

/**
 * Đồng bộ qua Firestore của riêng giáo viên. Dữ liệu được MÃ HÓA trên máy trước khi gửi:
 * - Mã đồng bộ 12 ký tự sinh ngẫu nhiên, không bao giờ gửi lên mạng.
 * - Từ mã suy ra khóa AES-256-GCM và địa chỉ ô; người xem được ô cũng không đọc được nội dung.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 31 ký tự, bỏ 0 O 1 I L dễ nhầm
export const SYNC_CODE_LENGTH = 12;
// Một ô Firestore chứa tối đa 1 MiB
const MAX_BYTES = 1_000_000;

export function generateSyncCode(): string {
  let out = '';
  while (out.length < SYNC_CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(24))) {
      // 248 = 31 * 8: bỏ phần dư để mọi ký tự có xác suất như nhau
      if (b < 248 && out.length < SYNC_CODE_LENGTH) out += ALPHABET[b % 31];
    }
  }
  return out;
}

export function normalizeSyncCode(code: string): string {
  return code.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, SYNC_CODE_LENGTH);
}

export function formatSyncCode(code: string): string {
  return (code.match(/.{1,4}/g) || []).join('-');
}

export type Bytes = Uint8Array<ArrayBuffer>;

function toB64(bytes: Bytes): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

function fromB64(s: string): Bytes {
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

async function pipe(bytes: Bytes, t: CompressionStream | DecompressionStream): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer());
}

export interface SyncKey {
  key: CryptoKey;
  id: string;
}

export async function deriveKey(code: string): Promise<SyncKey> {
  if (!globalThis.crypto?.subtle) throw new Error('Hãy mở ứng dụng bằng địa chỉ https để đồng bộ.');
  if (typeof CompressionStream === 'undefined') throw new Error('Trình duyệt quá cũ, hãy cập nhật để đồng bộ.');
  const text = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('sochunhiem-sync-v4'), iterations: 310000 },
      base,
      384
    )
  );
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, id: Array.from(bits.slice(32), b => b.toString(16).padStart(2, '0')).join('') };
}

export async function seal(data: SyncData, key: CryptoKey): Promise<{ iv: Bytes; data: Bytes }> {
  const zipped = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('gzip'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, zipped)) };
}

export async function unseal(box: { iv: Bytes; data: Bytes }, key: CryptoKey): Promise<SyncData> {
  const zipped: Bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.data));
  const data: unknown = JSON.parse(new TextDecoder().decode(await pipe(zipped, new DecompressionStream('gzip'))));
  if (!isBackupData(data)) throw new Error('Dữ liệu trên mạng không đúng cấu trúc.');
  return data;
}

export const isSyncConfigured = (): boolean => SYNC_PROJECT_ID !== '';

/** Phiên bản của ô trên mạng: thời điểm ghi do máy chủ đặt và số thứ tự. */
export interface Remote {
  time: string;
  n: number;
}

const DOCS = `projects/${SYNC_PROJECT_ID}/databases/(default)/documents`;

async function call(path: string, params: string[], init?: RequestInit): Promise<Response> {
  const query = [...params, ...(SYNC_API_KEY ? [`key=${SYNC_API_KEY}`] : [])].join('&');
  const url = `${SYNC_HOST}/v1/${DOCS}${path}?${query}`;
  try {
    return await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error('Không có mạng hoặc không tới được máy chủ đồng bộ.');
  }
}

async function fail(res: Response): Promise<never> {
  if (res.status === 429) throw new Error('Máy chủ đồng bộ đã hết lượt miễn phí hôm nay, mai sẽ tự gửi tiếp.');
  if (res.status === 403) throw new Error('Máy chủ đồng bộ từ chối (chưa đặt đúng quy tắc Firestore).');
  throw new Error(`Máy chủ đồng bộ báo lỗi ${res.status}.`);
}

/** Chỉ hỏi phiên bản, không tải dữ liệu. null = chưa có ô này. */
export async function remoteVersion(k: SyncKey): Promise<Remote | null> {
  const res = await call(`/so_lop/${k.id}`, ['mask.fieldPaths=n']);
  if (res.status === 404) return null;
  if (!res.ok) return fail(res);
  const doc = await res.json();
  return { time: doc.updateTime, n: Number(doc.fields.n.integerValue) };
}

export async function download(k: SyncKey): Promise<(Remote & { data: SyncData }) | null> {
  const res = await call(`/so_lop/${k.id}`, []);
  if (res.status === 404) return null;
  if (!res.ok) return fail(res);
  const { fields, updateTime } = await res.json();
  if (Number(fields.v.integerValue) !== 4) throw new Error('Máy kia dùng bản mới hơn. Hãy tải lại trang để cập nhật ứng dụng.');
  const data = await unseal({ iv: fromB64(fields.iv.bytesValue), data: fromB64(fields.data.bytesValue) }, k.key);
  return { time: updateTime, n: Number(fields.n.integerValue), data };
}

/** Gửi lên, chỉ khi trên mạng vẫn đúng phiên bản `over` (null = chưa có gì). Trả về null nếu máy khác đã gửi trước. */
export async function upload(k: SyncKey, data: SyncData, over: Remote | null): Promise<Remote | null> {
  const box = await seal(data, k.key);
  if (box.data.length > MAX_BYTES) throw new Error('Dữ liệu quá lớn để đồng bộ. Hãy dùng file sao lưu trong Cài đặt.');
  const n = (over?.n ?? 0) + 1;
  const res = await call(':commit', [], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${DOCS}/so_lop/${k.id}`,
            fields: {
              v: { integerValue: '4' },
              n: { integerValue: String(n) },
              iv: { bytesValue: toB64(box.iv) },
              data: { bytesValue: toB64(box.data) },
            },
          },
          currentDocument: over ? { updateTime: over.time } : { exists: false },
        },
      ],
    }),
  });
  if (!res.ok) {
    // Lệch phiên bản: máy chủ báo lỗi điều kiện, hoặc quy tắc chặn vì n không nối tiếp
    const now = await remoteVersion(k).catch(() => undefined);
    if (now !== undefined && now?.time !== over?.time) return null;
    return fail(res);
  }
  return { time: (await res.json()).writeResults[0].updateTime, n };
}
