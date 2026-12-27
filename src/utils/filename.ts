/** Bỏ các ký tự không dùng được trong tên file, ví dụ lớp "9/1" -> "9-1". */
export function safeFileName(s: string): string {
  return (s || '').trim().replace(/[\\/:*?"<>|[\]]+/g, '-').replace(/\s+/g, '_') || 'Lop';
}

/** Tên sheet Excel: thêm giới hạn 31 ký tự. */
export function safeSheetName(s: string): string {
  return safeFileName(s).replace(/'/g, '').slice(0, 31);
}
