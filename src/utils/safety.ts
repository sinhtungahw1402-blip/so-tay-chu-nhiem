/**
 * Lưới an toàn dữ liệu.
 * - Bản sao lưu trong máy: nằm ở IndexedDB, tách khỏi localStorage nên thao tác nhầm trong app không xóa được.
 * - Bản sao lưu ra tập tin: tải file .json về máy trước mỗi việc có nguy cơ làm mất dữ liệu.
 */
import {
  createBackupPayload,
  dumpRaw,
  writeRaw,
  getStoredStudents,
  getStoredRecords,
  getStoredBonusRecords,
  getStoredClassInfo,
  isSampleOnly,
} from './storage';
import { getTodayDateString } from './date';
import { safeFileName } from './filename';

const DB_NAME = 'sochunhiem_saoluu';
const STORE = 'snapshots';
const KEEP = 15;
const LAST_FILE_KEY = 'scn_last_file_backup';
export const UPGRADE_REASON = 'Trước khi nâng cấp ứng dụng';

export interface Snapshot {
  id: string;
  createdAt: string;
  day: string; // ngày theo giờ máy, để mỗi ngày chụp một bản
  reason: string;
  className: string;
  students: number;
  records: number;
  bonusRecords: number;
  raw: Record<string, string>;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Cơ sở dữ liệu sao lưu đang bận'));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Mới nhất đứng trước. */
export async function listSnapshots(): Promise<Snapshot[]> {
  const all = (await run<Snapshot[]>('readonly', s => s.getAll())) || [];
  return all.sort((a, b) => b.id.localeCompare(a.id));
}

/** Chụp lại toàn bộ dữ liệu hiện có. Trả về false nếu không lưu được (không ném lỗi). */
export async function takeSnapshot(reason: string): Promise<boolean> {
  try {
    const raw = dumpRaw();
    if (Object.keys(raw).length === 0) return true;
    const old = await listSnapshots();
    if (old[0] && JSON.stringify(old[0].raw) === JSON.stringify(raw)) return true; // y hệt bản mới nhất
    const now = new Date().toISOString();
    const snap: Snapshot = {
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      day: getTodayDateString(),
      reason,
      className: getStoredClassInfo().className,
      students: getStoredStudents().length,
      records: getStoredRecords().length,
      bonusRecords: getStoredBonusRecords().length,
      raw,
    };
    await run('readwrite', s => {
      s.put(snap);
    });
    // Giữ các bản mới nhất, và luôn giữ bản chụp trước khi nâng cấp
    const extra = old.filter(s => s.reason !== UPGRADE_REASON).slice(KEEP - 1);
    if (extra.length > 0) {
      await run('readwrite', s => {
        extra.forEach(x => s.delete(x.id));
      });
    }
    return true;
  } catch (err) {
    console.error('Không tạo được bản sao lưu trong máy', err);
    return false;
  }
}

/** Đưa dữ liệu về đúng một bản đã chụp (dữ liệu hiện tại cũng được chụp lại trước). */
export async function restoreSnapshot(id: string): Promise<{ success: boolean; message: string }> {
  const snap = (await listSnapshots()).find(s => s.id === id);
  if (!snap) return { success: false, message: 'Không tìm thấy bản sao lưu này!' };
  if (!(await takeSnapshot('Trước khi quay về bản sao lưu cũ'))) {
    return { success: false, message: 'Không chụp được dữ liệu hiện tại nên chưa quay về bản cũ!' };
  }
  return writeRaw(snap.raw)
    ? { success: true, message: 'Đã quay về bản sao lưu!' }
    : { success: false, message: 'Bộ nhớ máy đầy, dữ liệu hiện tại được giữ nguyên!' };
}

function stamp(): string {
  const now = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  return `${getTodayDateString()}_${p(now.getHours())}h${p(now.getMinutes())}`;
}

/** Tải file sao lưu .json về máy. */
export function downloadBackupFile(): void {
  const data = createBackupPayload();
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `SaoLuu_SoChuNhiem_Lop_${safeFileName(data.classInfo.className)}_${stamp()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  try {
    localStorage.setItem(LAST_FILE_KEY, new Date().toISOString());
  } catch {
    // chỉ là mốc để nhắc nhở
  }
}

/** Số ngày từ lần tải file sao lưu gần nhất; null = chưa từng tải. */
export function daysSinceFileBackup(): number | null {
  const t = Date.parse(localStorage.getItem(LAST_FILE_KEY) || '');
  return Number.isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000);
}

/**
 * Gọi TRƯỚC mọi việc có thể làm mất dữ liệu: chụp bản trong máy và tải file .json.
 * Trả về false nếu không chụp được và thầy/cô chọn dừng lại.
 */
export async function protectBefore(reason: string): Promise<boolean> {
  if (isSampleOnly()) return true;
  const ok = await takeSnapshot(reason);
  downloadBackupFile();
  if (ok) return true;
  return confirm(
    '⚠️ CẢNH BÁO: máy không tạo được bản sao lưu bên trong ứng dụng.\n\n' +
      'Ứng dụng vừa tải một file sao lưu (.json). Hãy kiểm tra file đó đã có trong mục Tải xuống.\n\n' +
      'Bấm OK nếu đã thấy file và muốn tiếp tục, hoặc Hủy để dừng lại.'
  );
}

/** Chạy khi mở app, trước khi hiện giao diện: một bản trước khi nâng cấp, sau đó mỗi ngày một bản. */
export async function startupSnapshot(): Promise<void> {
  if (isSampleOnly()) return;
  // Xin trình duyệt đừng tự dọn dữ liệu của trang này
  navigator.storage?.persist?.().catch(() => undefined);
  try {
    const list = await listSnapshots();
    if (!list.some(s => s.reason === UPGRADE_REASON)) {
      await takeSnapshot(UPGRADE_REASON);
    } else if (list[0].day !== getTodayDateString()) {
      await takeSnapshot('Tự động mỗi ngày');
    }
  } catch (err) {
    console.error(err);
  }
}
