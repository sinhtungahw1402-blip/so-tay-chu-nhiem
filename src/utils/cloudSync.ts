import { AppBackupData } from '../types';

/**
 * Đồng bộ qua ntfy.sh (dịch vụ công cộng). Dữ liệu được MÃ HÓA trên máy trước khi gửi:
 * - Mã đồng bộ 12 ký tự sinh ngẫu nhiên, không bao giờ gửi lên mạng.
 * - Từ mã suy ra khóa AES-256-GCM và địa chỉ kênh; người xem được kênh cũng không đọc được nội dung.
 * - Không gửi cấu hình cổng Webhook / khóa API.
 */
const HOST = 'https://ntfy.sh/';
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 31 ký tự, bỏ 0 O 1 I L dễ nhầm
export const SYNC_CODE_LENGTH = 12;
const MAX_BYTES = 1_900_000;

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

type Bytes = Uint8Array<ArrayBuffer>;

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

async function derive(code: string): Promise<{ key: CryptoKey; topic: string }> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('trình duyệt chỉ cho mã hóa khi mở app bằng địa chỉ https. Hãy dùng file sao lưu trong Cài đặt.');
  }
  const text = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('sochunhiem-sync-v3'), iterations: 310000 },
      base,
      384
    )
  );
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'scn3_' + Array.from(bits.slice(32), b => b.toString(16).padStart(2, '0')).join('');
  return { key, topic };
}

async function seal(data: AppBackupData, key: CryptoKey): Promise<string> {
  let bytes: Bytes = new TextEncoder().encode(JSON.stringify(data));
  const gz = typeof CompressionStream !== 'undefined';
  if (gz) bytes = await pipe(bytes, new CompressionStream('gzip'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  return JSON.stringify({ v: 3, gz, iv: toB64(iv), data: toB64(enc) });
}

async function unseal(text: string, key: CryptoKey): Promise<AppBackupData> {
  const box = JSON.parse(text);
  let bytes: Bytes = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data))
  );
  if (box.gz) bytes = await pipe(bytes, new DecompressionStream('gzip'));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Bỏ khóa API và địa chỉ cổng gửi tin trước khi chuyển sang máy khác. */
export function stripSecrets(payload: AppBackupData): AppBackupData {
  const rest = { ...payload };
  delete rest.gatewayConfig;
  return rest;
}

export async function uploadToCloudSync(
  payload: AppBackupData,
  code: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { key, topic } = await derive(normalizeSyncCode(code));
    const body = await seal(stripSecrets(payload), key);
    if (body.length > MAX_BYTES) {
      return { success: false, error: 'Dữ liệu quá lớn để đồng bộ bằng mã. Hãy dùng file sao lưu trong Cài đặt.' };
    }
    const response = await fetch(HOST + topic, { method: 'PUT', headers: { Filename: 'dongbo.txt' }, body });
    return response.ok ? { success: true } : { success: false, error: `Máy chủ báo lỗi HTTP ${response.status}` };
  } catch (err) {
    return { success: false, error: `Không gửi được dữ liệu: ${errText(err)}` };
  }
}

export async function downloadFromCloudSync(
  code: string
): Promise<{ success: boolean; data?: AppBackupData; error?: string }> {
  try {
    const clean = normalizeSyncCode(code);
    if (clean.length !== SYNC_CODE_LENGTH) {
      return { success: false, error: `Mã đồng bộ gồm ${SYNC_CODE_LENGTH} ký tự!` };
    }
    const { key, topic } = await derive(clean);
    const response = await fetch(`${HOST}${topic}/json?poll=1&since=all`);
    if (!response.ok) return { success: false, error: `Máy chủ báo lỗi HTTP ${response.status}` };

    const newestFirst = (await response.text()).trim().split('\n').filter(Boolean).reverse();
    for (const line of newestFirst) {
      try {
        const item = JSON.parse(line);
        let text = item.message;
        if (item.attachment?.url) {
          if (!String(item.attachment.url).startsWith(HOST)) continue;
          const file = await fetch(item.attachment.url);
          if (!file.ok) continue;
          text = await file.text();
        }
        const data = await unseal(text, key);
        if (data?.classInfo && Array.isArray(data.students)) return { success: true, data };
      } catch {
        // bản tin này hỏng hoặc không phải của mã này: xem bản tin cũ hơn
      }
    }
    return {
      success: false,
      error: 'Không tìm thấy dữ liệu cho mã này. Mã có thể gõ nhầm hoặc đã hết hạn, hãy tạo mã mới.',
    };
  } catch (err) {
    return { success: false, error: `Lỗi khi đồng bộ: ${errText(err)}` };
  }
}
