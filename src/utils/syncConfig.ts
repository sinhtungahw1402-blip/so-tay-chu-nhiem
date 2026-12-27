/**
 * Dự án Firebase dùng để đồng bộ. Hai giá trị này là thông tin công khai, không phải mật khẩu:
 * dữ liệu lớp đã mã hóa trên máy, và máy chủ chỉ mở đúng ô khi biết mã đồng bộ (xem firebase/firestore.rules).
 * Để trống = chưa bật đồng bộ.
 */
export const SYNC_PROJECT_ID: string = import.meta.env.VITE_SYNC_PROJECT || '';
export const SYNC_API_KEY: string = import.meta.env.VITE_SYNC_KEY || '';
export const SYNC_HOST: string = import.meta.env.VITE_SYNC_HOST || 'https://firestore.googleapis.com';
