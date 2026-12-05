import { ClassInfo, Student, ViolationCategory, ViolationRecord, AppBackupData, FailedDispatchRecord, GatewayConfig, BonusCategory, BonusRecord } from '../types';

const STORAGE_KEYS = {
  CLASS_INFO: 'sochunhiem_class_info_v1',
  STUDENTS: 'sochunhiem_students_v1',
  CATEGORIES: 'sochunhiem_categories_v1',
  RECORDS: 'sochunhiem_records_v1',
  BONUS_CATEGORIES: 'sochunhiem_bonus_categories_v1',
  BONUS_RECORDS: 'sochunhiem_bonus_records_v1',
  FAILED_DISPATCHES: 'sochunhiem_failed_dispatches_v1',
  GATEWAY_CONFIG: 'sochunhiem_gateway_config_v1',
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

export function getStoredClassInfo(): ClassInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLASS_INFO);
    if (!raw) return DEFAULT_CLASS_INFO;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_CLASS_INFO;
  }
}

export function saveClassInfo(info: ClassInfo): void {
  localStorage.setItem(STORAGE_KEYS.CLASS_INFO, JSON.stringify(info));
}

export function getStoredStudents(): Student[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(SAMPLE_STUDENTS));
      return SAMPLE_STUDENTS;
    }
    return JSON.parse(raw);
  } catch {
    return SAMPLE_STUDENTS;
  }
}

export function saveStudents(students: Student[]): void {
  localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
}

export function getStoredCategories(): ViolationCategory[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_VIOLATION_CATEGORIES));
      return DEFAULT_VIOLATION_CATEGORIES;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_VIOLATION_CATEGORIES;
  }
}

export function saveCategories(categories: ViolationCategory[]): void {
  localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
}

export function getStoredRecords(): ViolationRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECORDS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveRecords(records: ViolationRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
}

// Bonus Categories & Records (Điểm cộng)
// Dữ liệu cũ chưa có 2 khóa này vẫn đọc bình thường: danh mục mặc định, 0 lượt cộng.
export function getStoredBonusCategories(): BonusCategory[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BONUS_CATEGORIES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.BONUS_CATEGORIES, JSON.stringify(DEFAULT_BONUS_CATEGORIES));
      return DEFAULT_BONUS_CATEGORIES;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_BONUS_CATEGORIES;
  }
}

export function saveBonusCategories(categories: BonusCategory[]): void {
  localStorage.setItem(STORAGE_KEYS.BONUS_CATEGORIES, JSON.stringify(categories));
}

export function getStoredBonusRecords(): BonusRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BONUS_RECORDS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveBonusRecords(records: BonusRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.BONUS_RECORDS, JSON.stringify(records));
}

// Failed Dispatches Log
export function getStoredFailedDispatches(): FailedDispatchRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAILED_DISPATCHES);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveFailedDispatches(records: FailedDispatchRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.FAILED_DISPATCHES, JSON.stringify(records));
}

export function addFailedDispatches(newRecords: FailedDispatchRecord[]): void {
  const current = getStoredFailedDispatches();
  // Prepend newest first, keep up to 200 records
  const updated = [...newRecords, ...current].slice(0, 200);
  saveFailedDispatches(updated);
}

export function clearFailedDispatches(): void {
  localStorage.removeItem(STORAGE_KEYS.FAILED_DISPATCHES);
}

// Gateway Config
export function getStoredGatewayConfig(): GatewayConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GATEWAY_CONFIG);
    if (!raw) return DEFAULT_GATEWAY_CONFIG;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_GATEWAY_CONFIG;
  }
}

export function saveGatewayConfig(config: GatewayConfig): void {
  localStorage.setItem(STORAGE_KEYS.GATEWAY_CONFIG, JSON.stringify(config));
}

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
  };
}

export function restoreBackupPayload(data: AppBackupData, mode: 'overwrite' | 'merge' = 'overwrite'): { success: boolean; message: string } {
  if (!data || !data.classInfo || !Array.isArray(data.students)) {
    return { success: false, message: 'Tệp sao lưu không đúng định dạng của Sổ Chủ Nhiệm Số!' };
  }

  if (mode === 'overwrite') {
    saveClassInfo(data.classInfo);
    saveStudents(data.students);
    saveCategories(data.violationCategories || DEFAULT_VIOLATION_CATEGORIES);
    saveRecords(data.violationRecords || []);
    // File sao lưu cũ (không có trường điểm cộng) vẫn phục hồi được: giữ danh mục
    // mặc định và 0 lượt cộng, không mất dữ liệu cũ.
    saveBonusCategories(data.bonusCategories || DEFAULT_BONUS_CATEGORIES);
    saveBonusRecords(data.bonusRecords || []);
    if (data.failedDispatches) saveFailedDispatches(data.failedDispatches);
    if (data.gatewayConfig) saveGatewayConfig(data.gatewayConfig);
  } else {
    // Merge mode
    const curStudents = getStoredStudents();
    const curRecords = getStoredRecords();
    const curCategories = getStoredCategories();

    const studentMap = new Map<string, Student>();
    curStudents.forEach(s => studentMap.set(s.id, s));
    data.students.forEach(s => studentMap.set(s.id, s));
    saveStudents(Array.from(studentMap.values()));

    const catMap = new Map<string, ViolationCategory>();
    curCategories.forEach(c => catMap.set(c.id, c));
    (data.violationCategories || []).forEach(c => catMap.set(c.id, c));
    saveCategories(Array.from(catMap.values()));

    const recordMap = new Map<string, ViolationRecord>();
    curRecords.forEach(r => recordMap.set(r.id, r));
    (data.violationRecords || []).forEach(r => recordMap.set(r.id, r));
    saveRecords(Array.from(recordMap.values()));

    const curBonusCategories = getStoredBonusCategories();
    const bonusCatMap = new Map<string, BonusCategory>();
    curBonusCategories.forEach(c => bonusCatMap.set(c.id, c));
    (data.bonusCategories || []).forEach(c => bonusCatMap.set(c.id, c));
    saveBonusCategories(Array.from(bonusCatMap.values()));

    const curBonusRecords = getStoredBonusRecords();
    const bonusRecordMap = new Map<string, BonusRecord>();
    curBonusRecords.forEach(r => bonusRecordMap.set(r.id, r));
    (data.bonusRecords || []).forEach(r => bonusRecordMap.set(r.id, r));
    saveBonusRecords(Array.from(bonusRecordMap.values()));

    if (data.failedDispatches && data.failedDispatches.length > 0) {
      addFailedDispatches(data.failedDispatches);
    }
  }

  return { success: true, message: 'Phục hồi dữ liệu thành công!' };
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
}
