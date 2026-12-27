import { ClassInfo, ConductData, Student, ViolationCategory, ViolationRecord, AppBackupData, FailedDispatchRecord, GatewayConfig, BonusCategory, BonusRecord } from '../types';

const STORAGE_KEYS = {
  CLASS_INFO: 'sochunhiem_class_info_v1',
  STUDENTS: 'sochunhiem_students_v1',
  CATEGORIES: 'sochunhiem_categories_v1',
  RECORDS: 'sochunhiem_records_v1',
  BONUS_CATEGORIES: 'sochunhiem_bonus_categories_v1',
  BONUS_RECORDS: 'sochunhiem_bonus_records_v1',
  FAILED_DISPATCHES: 'sochunhiem_failed_dispatches_v1',
  GATEWAY_CONFIG: 'sochunhiem_gateway_config_v1',
  CONDUCT: 'sochunhiem_conduct_v1',
};

export const DEFAULT_CLASS_INFO: ClassInfo = {
  className: '9A1',
  schoolName: 'THCS Lê Quý Đôn',
  teacherName: 'Cô Nguyễn Thị Mai',
  teacherPhone: '0912345678',
  schoolYear: '2026 - 2027',
  currentSemester: 'HK1',
  initialScore: 100,
};

export const DEFAULT_GATEWAY_CONFIG: GatewayConfig = {
  webhookUrl: '',
  apiKey: '',
  autoSendDelayMs: 400,
};

export const DEFAULT_VIOLATION_CATEGORIES: ViolationCategory[] = [
  // Chuyên cần
  { id: 'cat_1', name: 'Đi học muộn', group: 'Chuyên cần', pointsDeducted: 2, severity: 'nhe' },
  { id: 'cat_2', name: 'Nghỉ học không phép', group: 'Chuyên cần', pointsDeducted: 5, severity: 'nang' },
  { id: 'cat_3', name: 'Trốn tiết / Bỏ tiết', group: 'Chuyên cần', pointsDeducted: 10, severity: 'nang' },

  // Học tập
  { id: 'cat_4', name: 'Không học bài cũ', group: 'Học tập', pointsDeducted: 3, severity: 'trung_binh' },
  { id: 'cat_5', name: 'Không làm bài tập về nhà', group: 'Học tập', pointsDeducted: 3, severity: 'trung_binh' },
  { id: 'cat_6', name: 'Quên sách vở / Đồ dùng học tập', group: 'Học tập', pointsDeducted: 2, severity: 'nhe' },
  { id: 'cat_7', name: 'Gian lận trong kiểm tra', group: 'Học tập', pointsDeducted: 10, severity: 'nang' },
  { id: 'cat_8', name: 'Không chú ý / Ngủ gật trong giờ', group: 'Học tập', pointsDeducted: 2, severity: 'nhe' },

  // Kỷ luật - Tác phong
  { id: 'cat_9', name: 'Mất trật tự / Nói chuyện riêng', group: 'Kỷ luật - Tác phong', pointsDeducted: 2, severity: 'nhe' },
  { id: 'cat_10', name: 'Không mặc đúng đồng phục / Khăn quàng', group: 'Kỷ luật - Tác phong', pointsDeducted: 2, severity: 'nhe' },
  { id: 'cat_11', name: 'Sử dụng điện thoại trong giờ học', group: 'Kỷ luật - Tác phong', pointsDeducted: 5, severity: 'trung_binh' },
  { id: 'cat_12', name: 'Ăn quà vặt trong lớp', group: 'Kỷ luật - Tác phong', pointsDeducted: 2, severity: 'nhe' },
  { id: 'cat_13', name: 'Vô lễ với thầy cô giáo', group: 'Kỷ luật - Tác phong', pointsDeducted: 15, severity: 'nang' },
  { id: 'cat_14', name: 'Gây gổ / Đánh nhau', group: 'Kỷ luật - Tác phong', pointsDeducted: 20, severity: 'nang' },

  // Vệ sinh - Lao động
  { id: 'cat_15', name: 'Không trực nhật / Vệ sinh bẩn', group: 'Vệ sinh - Lao động', pointsDeducted: 3, severity: 'nhe' },
  { id: 'cat_16', name: 'Vứt rác bừa bãi trong lớp', group: 'Vệ sinh - Lao động', pointsDeducted: 2, severity: 'nhe' },
];

export const DEFAULT_BONUS_CATEGORIES: BonusCategory[] = [
  // Học tập
  { id: 'bonus_1', name: 'Phát biểu bài / Xây dựng bài', group: 'Học tập', pointsAdded: 2 },
  { id: 'bonus_2', name: 'Đạt điểm 9–10 trong kiểm tra', group: 'Học tập', pointsAdded: 3 },
  { id: 'bonus_3', name: 'Làm bài tập đầy đủ, đúng hạn', group: 'Học tập', pointsAdded: 1 },
  { id: 'bonus_4', name: 'Giúp bạn học tập', group: 'Học tập', pointsAdded: 2 },

  // Phong trào - Rèn luyện
  { id: 'bonus_5', name: 'Tham gia phong trào / Văn nghệ / Thể thao', group: 'Phong trào - Rèn luyện', pointsAdded: 3 },
  { id: 'bonus_6', name: 'Đạt giải trong phong trào, cuộc thi', group: 'Phong trào - Rèn luyện', pointsAdded: 5 },
  { id: 'bonus_7', name: 'Trực nhật tốt / Vệ sinh tốt', group: 'Phong trào - Rèn luyện', pointsAdded: 1 },

  // Kỷ luật - Tác phong
  { id: 'bonus_8', name: 'Nhặt được của rơi trả lại người mất', group: 'Kỷ luật - Tác phong', pointsAdded: 2 },
  { id: 'bonus_9', name: 'Làm việc tốt, giúp đỡ bạn', group: 'Kỷ luật - Tác phong', pointsAdded: 2 },
  { id: 'bonus_10', name: 'Gương mẫu, chấp hành tốt nội quy', group: 'Kỷ luật - Tác phong', pointsAdded: 2 },

  // Khác
  { id: 'bonus_11', name: 'Điểm cộng khác do GVCN ghi nhận', group: 'Khác', pointsAdded: 1 },
];

export const SAMPLE_STUDENTS: Student[] = [
  { id: 'stu_1', stt: 1, name: 'Nguyễn Văn An', gender: 'Nam', dob: '2012-03-15', parentPhone: '0987654321', parentName: 'Bác Nguyễn Văn Bình', group: 'Tổ 1', notes: 'Lớp trưởng' },
  { id: 'stu_2', stt: 2, name: 'Trần Thị Bích', gender: 'Nữ', dob: '2012-07-22', parentPhone: '0978123456', parentName: 'Cô Lê Thị Cúc', group: 'Tổ 1', notes: 'Lớp phó học tập' },
  { id: 'stu_3', stt: 3, name: 'Lê Hoàng Dũng', gender: 'Nam', dob: '2012-11-05', parentPhone: '0912345678', parentName: 'Chú Lê Văn Dậu', group: 'Tổ 2', notes: '' },
  { id: 'stu_4', stt: 4, name: 'Phạm Minh Đức', gender: 'Nam', dob: '2012-01-18', parentPhone: '0934567890', parentName: 'Bác Phạm Hùng', group: 'Tổ 2', notes: 'Tổ trưởng tổ 2' },
  { id: 'stu_5', stt: 5, name: 'Hoàng Thu Giang', gender: 'Nữ', dob: '2012-09-30', parentPhone: '0901234567', parentName: 'Cô Hoàng Thu Hà', group: 'Tổ 3', notes: '' },
  { id: 'stu_6', stt: 6, name: 'Vũ Quốc Huy', gender: 'Nam', dob: '2012-05-12', parentPhone: '0945678901', parentName: 'Bác Vũ Đình Khoa', group: 'Tổ 3', notes: '' },
  { id: 'stu_7', stt: 7, name: 'Đặng Ngọc Linh', gender: 'Nữ', dob: '2012-12-04', parentPhone: '', parentName: 'Cô Nguyễn Thu Thủy', group: 'Tổ 4', notes: 'Tổ trưởng tổ 4 (Chưa có SĐT)' },
  { id: 'stu_8', stt: 8, name: 'Bùi Tuấn Nam', gender: 'Nam', dob: '2012-04-20', parentPhone: '0123456789', parentName: 'Chú Bùi Văn Tuấn', group: 'Tổ 4', notes: 'SĐT đầu số cũ cần cập nhật' },
];

const PREFIX = 'sochunhiem_';
export const SAVE_ERROR_EVENT = 'scn-save-error';
export const SAVED_EVENT = 'scn-saved';

const BROKEN_SEEN_KEY = 'scn_da_xem_du_lieu_hong';
const brokenKeys = () => Object.keys(localStorage).filter(k => k.startsWith(PREFIX) && k.includes('__hong_')).sort().join();
/** Có mục dữ liệu hỏng đã cất riêng mà thầy/cô chưa xem cảnh báo. */
export const hasUnseenBrokenData = (): boolean => brokenKeys() !== '' && brokenKeys() !== localStorage.getItem(BROKEN_SEEN_KEY);
export const markBrokenDataSeen = (): void => localStorage.setItem(BROKEN_SEEN_KEY, brokenKeys());

/** Ghi một mục. Không ghi được (bộ nhớ đầy) thì báo ngay, không im lặng. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(SAVED_EVENT));
    return true;
  } catch (err) {
    console.error(err);
    window.dispatchEvent(new Event(SAVE_ERROR_EVENT));
    return false;
  }
}

/** Mục đọc không được: cất nguyên bản sang khóa khác, không để bị ghi đè mất. */
function setAside(key: string, raw: string, empty: unknown): void {
  try {
    localStorage.setItem(`${key}__hong_${Date.now()}`, raw);
    localStorage.setItem(key, JSON.stringify(empty));
  } catch (err) {
    console.error(err);
  }
}

function readList<T extends { id: string }>(key: string, whenMissing: T[], whenBroken: T[] = []): T[] {
  const raw = localStorage.getItem(key);
  if (!raw) return whenMissing;
  try {
    const list = JSON.parse(raw);
    if (Array.isArray(list)) return validItems(list);
  } catch {
    // xử lý bên dưới
  }
  setAside(key, raw, whenBroken);
  return whenBroken;
}

function readObject<T extends object>(key: string, whenMissing: T, base: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return whenMissing;
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return { ...base, ...obj };
  } catch {
    // xử lý bên dưới
  }
  setAside(key, raw, base);
  return base;
}

const validItems = <T extends { id: string }>(x: T[]): T[] => x.filter(i => i && typeof i === 'object' && i.id);

const EMPTY_CLASS_INFO: ClassInfo = {
  className: '',
  schoolName: '',
  teacherName: '',
  teacherPhone: '',
  schoolYear: '',
  currentSemester: 'HK1',
  initialScore: 100,
};

/** Toàn bộ dữ liệu của app, nguyên văn như đang lưu. */
export function dumpRaw(): Record<string, string> {
  const out: Record<string, string> = {};
  Object.keys(localStorage)
    .filter(k => k.startsWith(PREFIX))
    .sort()
    .forEach(k => {
      out[k] = localStorage.getItem(k) || '';
    });
  return out;
}

/** Thay toàn bộ dữ liệu bằng một bản nguyên văn; ghi dở mà lỗi thì trả lại như cũ. */
export function writeRaw(raw: Record<string, string>): boolean {
  const before = dumpRaw();
  const put = (data: Record<string, string>) => {
    Object.keys(dumpRaw()).forEach(k => localStorage.removeItem(k));
    Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v));
  };
  try {
    put(raw);
    return true;
  } catch (err) {
    console.error(err);
    put(before);
    return false;
  }
}

/** Máy chưa có dữ liệu thật: vẫn là 8 học sinh mẫu, chưa đặt tên lớp và chưa chấm lượt nào. */
export function isSampleOnly(): boolean {
  const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
  return (
    (!raw || raw === JSON.stringify(SAMPLE_STUDENTS)) &&
    !localStorage.getItem(STORAGE_KEYS.CLASS_INFO) &&
    [STORAGE_KEYS.RECORDS, STORAGE_KEYS.BONUS_RECORDS].every(k => ['', '[]'].includes(localStorage.getItem(k) || ''))
  );
}

export const getStoredClassInfo = (): ClassInfo =>
  readObject(STORAGE_KEYS.CLASS_INFO, DEFAULT_CLASS_INFO, EMPTY_CLASS_INFO);
export const saveClassInfo = (info: ClassInfo): boolean => write(STORAGE_KEYS.CLASS_INFO, info);

export const getStoredStudents = (): Student[] => readList(STORAGE_KEYS.STUDENTS, SAMPLE_STUDENTS);
export const saveStudents = (students: Student[]): boolean => write(STORAGE_KEYS.STUDENTS, students);

export const getStoredCategories = (): ViolationCategory[] =>
  readList(STORAGE_KEYS.CATEGORIES, DEFAULT_VIOLATION_CATEGORIES, DEFAULT_VIOLATION_CATEGORIES);
export const saveCategories = (categories: ViolationCategory[]): boolean => write(STORAGE_KEYS.CATEGORIES, categories);

export const getStoredRecords = (): ViolationRecord[] => readList<ViolationRecord>(STORAGE_KEYS.RECORDS, []);
export const saveRecords = (records: ViolationRecord[]): boolean => write(STORAGE_KEYS.RECORDS, records);

// Điểm cộng: dữ liệu cũ chưa có 2 khóa này vẫn đọc bình thường (danh mục mặc định, 0 lượt cộng).
export const getStoredBonusCategories = (): BonusCategory[] =>
  readList(STORAGE_KEYS.BONUS_CATEGORIES, DEFAULT_BONUS_CATEGORIES, DEFAULT_BONUS_CATEGORIES);
export const saveBonusCategories = (categories: BonusCategory[]): boolean =>
  write(STORAGE_KEYS.BONUS_CATEGORIES, categories);

export const getStoredBonusRecords = (): BonusRecord[] => readList<BonusRecord>(STORAGE_KEYS.BONUS_RECORDS, []);
export const saveBonusRecords = (records: BonusRecord[]): boolean => write(STORAGE_KEYS.BONUS_RECORDS, records);

// Nhật ký các số chưa gửi được
export const getStoredFailedDispatches = (): FailedDispatchRecord[] =>
  readList<FailedDispatchRecord>(STORAGE_KEYS.FAILED_DISPATCHES, []);
export const saveFailedDispatches = (records: FailedDispatchRecord[]): boolean =>
  write(STORAGE_KEYS.FAILED_DISPATCHES, records);

export function addFailedDispatches(newRecords: FailedDispatchRecord[]): void {
  const current = getStoredFailedDispatches();
  // Prepend newest first, keep up to 200 records
  const updated = [...newRecords, ...current].slice(0, 200);
  saveFailedDispatches(updated);
}

export function clearFailedDispatches(): void {
  localStorage.removeItem(STORAGE_KEYS.FAILED_DISPATCHES);
}

// Xếp loại rèn luyện: ngưỡng, tuần không tính, mức giáo viên đã chốt
export const DEFAULT_CONDUCT: ConductData = {
  thresholds: { good: 96, fair: 85, pass: 70, lowWeek: 80, goodNeedsBonus: true },
  weekOverrides: {},
  decisions: {},
};
const fillConduct = (c: Partial<ConductData>): ConductData => ({
  thresholds: { ...DEFAULT_CONDUCT.thresholds, ...c.thresholds },
  weekOverrides: c.weekOverrides || {},
  decisions: c.decisions || {},
});
export const getStoredConduct = (): ConductData => fillConduct(readObject(STORAGE_KEYS.CONDUCT, DEFAULT_CONDUCT, DEFAULT_CONDUCT));
export const saveConduct = (data: ConductData): boolean => write(STORAGE_KEYS.CONDUCT, data);

// Cổng gửi tin
export const getStoredGatewayConfig = (): GatewayConfig =>
  readObject(STORAGE_KEYS.GATEWAY_CONFIG, DEFAULT_GATEWAY_CONFIG, DEFAULT_GATEWAY_CONFIG);
export const saveGatewayConfig = (config: GatewayConfig): boolean => write(STORAGE_KEYS.GATEWAY_CONFIG, config);

// Backup & Restore
export function createBackupPayload(): AppBackupData {
  return {
    version: '1.2.0',
    appName: 'SoChuNhiemSo',
    exportedAt: new Date().toISOString(),
    classInfo: getStoredClassInfo(),
    students: getStoredStudents(),
    violationCategories: getStoredCategories(),
    violationRecords: getStoredRecords(),
    bonusCategories: getStoredBonusCategories(),
    bonusRecords: getStoredBonusRecords(),
    failedDispatches: getStoredFailedDispatches(),
    gatewayConfig: getStoredGatewayConfig(),
    conduct: getStoredConduct(),
  };
}

/** File/mã sao lưu có dùng được không. */
export function isBackupData(data: unknown): data is AppBackupData {
  const d = data as AppBackupData | null;
  return !!d && typeof d === 'object' && !!d.classInfo && typeof d.classInfo === 'object' && Array.isArray(d.students);
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map(current.map(x => [x.id, x]));
  incoming.forEach(x => map.set(x.id, x));
  return Array.from(map.values());
}

/** Bản sao lưu cũ chưa có phần xếp loại thì giữ phần đang có trong máy. */
function putConduct(incoming: ConductData | undefined, over: boolean): boolean {
  if (!incoming || typeof incoming !== 'object') return true;
  const next = fillConduct(incoming);
  if (over) return saveConduct(next);
  const mine = getStoredConduct();
  return saveConduct({
    thresholds: mine.thresholds,
    weekOverrides: { ...next.weekOverrides, ...mine.weekOverrides },
    decisions: { ...next.decisions, ...mine.decisions },
  });
}

/**
 * Phục hồi dữ liệu. Phần nào bản sao lưu KHÔNG có (ví dụ bản cũ chưa có điểm cộng) thì giữ nguyên
 * phần đang có trong máy. Ghi dở mà lỗi thì trả lại y như trước.
 */
export function restoreBackupPayload(
  data: AppBackupData,
  mode: 'overwrite' | 'merge' = 'overwrite'
): { success: boolean; message: string } {
  if (!isBackupData(data)) {
    return { success: false, message: 'Tệp sao lưu không đúng định dạng của Sổ Chủ Nhiệm Số!' };
  }
  const before = dumpRaw();
  const over = mode === 'overwrite';
  const put = <T extends { id: string }>(
    incoming: T[] | undefined,
    get: () => T[],
    save: (x: T[]) => boolean
  ): boolean =>
    !Array.isArray(incoming) || save(over ? validItems(incoming) : mergeById(get(), validItems(incoming)));

  const ok =
    (!over || saveClassInfo({ ...EMPTY_CLASS_INFO, ...data.classInfo })) &&
    put(data.students, getStoredStudents, saveStudents) &&
    put(data.violationCategories, getStoredCategories, saveCategories) &&
    put(data.violationRecords, getStoredRecords, saveRecords) &&
    put(data.bonusCategories, getStoredBonusCategories, saveBonusCategories) &&
    put(data.bonusRecords, getStoredBonusRecords, saveBonusRecords) &&
    put(data.failedDispatches, getStoredFailedDispatches, x => saveFailedDispatches(x.slice(0, 200))) &&
    putConduct(data.conduct, over) &&
    (!over || !data.gatewayConfig || saveGatewayConfig({ ...DEFAULT_GATEWAY_CONFIG, ...data.gatewayConfig }));

  if (!ok) {
    writeRaw(before);
    return { success: false, message: 'Bộ nhớ máy không đủ chỗ. Dữ liệu cũ được giữ nguyên!' };
  }
  return { success: true, message: 'Phục hồi dữ liệu thành công!' };
}

/** Một dòng mô tả để thầy/cô so sánh trước khi ghi đè. */
export function describeData(
  d: Pick<AppBackupData, 'classInfo' | 'students' | 'violationRecords' | 'bonusRecords'>
): string {
  const n = (x: unknown) => (Array.isArray(x) ? String(x.length) : 'không có');
  return `lớp ${d.classInfo.className || '?'}: ${n(d.students)} học sinh, ${n(d.violationRecords)} lượt lỗi, ${n(d.bonusRecords)} lượt cộng điểm`;
}

export function clearAllData(): void {
  localStorage.removeItem(STORAGE_KEYS.CLASS_INFO);
  localStorage.removeItem(STORAGE_KEYS.STUDENTS);
  localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
  localStorage.removeItem(STORAGE_KEYS.RECORDS);
  localStorage.removeItem(STORAGE_KEYS.BONUS_CATEGORIES);
  localStorage.removeItem(STORAGE_KEYS.BONUS_RECORDS);
  localStorage.removeItem(STORAGE_KEYS.FAILED_DISPATCHES);
  localStorage.removeItem(STORAGE_KEYS.GATEWAY_CONFIG);
  localStorage.removeItem(STORAGE_KEYS.CONDUCT);
}
