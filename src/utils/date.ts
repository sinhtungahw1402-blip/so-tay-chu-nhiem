// Date utilities for Vietnamese school calendar

export function getTodayDateString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateVN(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function getDayOfWeekVN(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    const dayOfWeek = date.getDay();
    switch (dayOfWeek) {
      case 0: return 'Chủ Nhật';
      case 1: return 'Thứ Hai';
      case 2: return 'Thứ Ba';
      case 3: return 'Thứ Tư';
      case 4: return 'Thứ Năm';
      case 5: return 'Thứ Sáu';
      case 6: return 'Thứ Bảy';
      default: return '';
    }
  }
  return '';
}

// Get Monday and Sunday of the current week
export function getCurrentWeekRange(referenceDate = new Date()): { start: string; end: string } {
  const d = new Date(referenceDate);
  const day = d.getDay();
  // day: 0 (Sun) to 6 (Sat)
  // We want Monday (1) to Sunday (0)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return {
    start: toISOFormat(monday),
    end: toISOFormat(sunday)
  };
}

export function getLastWeekRange(referenceDate = new Date()): { start: string; end: string } {
  const currentWeek = getCurrentWeekRange(referenceDate);
  const lastMonday = new Date(`${currentWeek.start}T00:00:00`); // giờ địa phương, không phải UTC
  lastMonday.setDate(lastMonday.getDate() - 7);

  const lastSunday = new Date(lastMonday);
  lastSunday.setDate(lastMonday.getDate() + 6);

  return {
    start: toISOFormat(lastMonday),
    end: toISOFormat(lastSunday)
  };
}

export function getCurrentMonthRange(referenceDate = new Date()): { start: string; end: string } {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);

  return {
    start: toISOFormat(start),
    end: toISOFormat(end)
  };
}

// Năm học bắt đầu từ tháng 8: trước đó vẫn thuộc năm học cũ
function schoolYearStart(now: Date): number {
  return now.getMonth() + 1 < 8 ? now.getFullYear() - 1 : now.getFullYear();
}

export function getSemester1Range(now = new Date()): { start: string; end: string } {
  const y = schoolYearStart(now);
  return { start: `${y}-09-01`, end: `${y + 1}-01-20` };
}

export function getSemester2Range(now = new Date()): { start: string; end: string } {
  const y = schoolYearStart(now);
  return { start: `${y + 1}-01-21`, end: `${y + 1}-05-31` };
}

function toISOFormat(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDateInRange(targetDate: string, startDate: string, endDate: string): boolean {
  return targetDate >= startDate && targetDate <= endDate;
}

/**
 * Đưa ngày sinh về YYYY-MM-DD. Nhận 15/03/2012, 15-3-2012, 2012-03-15 và số ngày kiểu Excel (40983).
 * Không hiểu được (ví dụ chỉ có năm "2012") thì giữ nguyên.
 */
export function normalizeDob(value: string): string {
  const v = (value || '').trim();
  const p = (x: string | number) => String(x).padStart(2, '0');
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${p(m[2])}-${p(m[3])}`;
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m && Number(m[2]) <= 12) return `${m[3]}-${p(m[2])}-${p(m[1])}`;
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86400000);
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  }
  return v;
}
