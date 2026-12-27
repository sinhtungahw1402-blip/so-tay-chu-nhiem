import * as XLSX from 'xlsx';
import { ClassInfo, Student, StudentViolationSummary } from '../types';
import { formatDateVN, normalizeDob } from './date';
import { safeFileName, safeSheetName } from './filename';
import { formatRank, formatScoreDetail } from './conduct';
import { ImportedStudent } from './students';
import { cleanPhoneNumber } from './zalo';

export function downloadSampleExcel(): void {
  const sampleData = [
    {
      'STT': 1,
      'Họ và tên': 'Nguyễn Văn An',
      'Giới tính': 'Nam',
      'Ngày sinh': '15/03/2012',
      'SĐT Phụ huynh (Zalo)': '0987654321',
      'Tên phụ huynh': 'Bác Nguyễn Văn Bình',
      'Tổ': 'Tổ 1',
      'Ghi chú': 'Lớp trưởng'
    },
    {
      'STT': 2,
      'Họ và tên': 'Trần Thị Bích',
      'Giới tính': 'Nữ',
      'Ngày sinh': '22/07/2012',
      'SĐT Phụ huynh (Zalo)': '0978123456',
      'Tên phụ huynh': 'Cô Lê Thị Cúc',
      'Tổ': 'Tổ 1',
      'Ghi chú': 'Lớp phó học tập'
    },
    {
      'STT': 3,
      'Họ và tên': 'Lê Hoàng Dũng',
      'Giới tính': 'Nam',
      'Ngày sinh': '05/11/2012',
      'SĐT Phụ huynh (Zalo)': '0912345678',
      'Tên phụ huynh': 'Chú Lê Văn Dậu',
      'Tổ': 'Tổ 2',
      'Ghi chú': ''
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 6 },  // STT
    { wch: 22 }, // Họ và tên
    { wch: 10 }, // Giới tính
    { wch: 14 }, // Ngày sinh
    { wch: 22 }, // SĐT Phụ huynh (Zalo)
    { wch: 22 }, // Tên phụ huynh
    { wch: 10 }, // Tổ
    { wch: 20 }, // Ghi chú
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DanhSachHocSinh');
  XLSX.writeFile(workbook, 'Mau_Danh_Sach_Hoc_Sinh_Chu_Nhiem.xlsx');
}

export async function parseStudentsFromExcel(file: File): Promise<ImportedStudent[]> {
  // CSV đọc nguyên chữ (raw) để không mất số 0 đầu và không đảo ngày/tháng kiểu Mỹ
  const workbook = /\.csv$/i.test(file.name)
    ? XLSX.read(await file.text(), { type: 'string', raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  // Convert to JSON array of objects
  const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

  const students: ImportedStudent[] = [];

  rawRows.forEach((row, index) => {
    // Normalization helper
    const keys = Object.keys(row);
    const getVal = (patterns: string[], not?: RegExp): string => {
      for (const pattern of patterns) {
        const foundKey = keys.find(k => {
          const key = k.normalize('NFC').toLowerCase().trim();
          return key.includes(pattern) && !not?.test(key);
        });
        if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
          return String(row[foundKey]).trim();
        }
      }
      return '';
    };

    const name = getVal(['họ và tên', 'họ tên', 'tên học sinh', 'tên', 'ho va ten', 'ho ten'], /phụ huynh|bố|mẹ|cha/);
    if (!name) return; // Skip empty rows

    const rawStt = getVal(['stt', 'số thứ tự', 'so thu tu']);
    const stt = rawStt ? parseInt(rawStt, 10) : (index + 1);

    const rawGender = getVal(['giới tính', 'gioi tinh', 'nam/nữ', 'phái']);
    const gender: 'Nam' | 'Nữ' = rawGender.toLowerCase().includes('nữ') || rawGender.toLowerCase().includes('nu') ? 'Nữ' : 'Nam';

    const dob = normalizeDob(getVal(['ngày sinh', 'ngaysinh', 'ngay sinh', 'năm sinh', 'dob']));
    
    // Clean phone number (remove spaces, dots, dashes)
    // Ô ghi nhiều số thì lấy số đầu tiên
    const rawPhone = getVal(['sđt phụ huynh', 'sđt ph', 'số điện thoại', 'điện thoại', 'sđt', 'sdt', 'zalo', 'phone']);
    const parentPhone = cleanPhoneNumber(rawPhone.split(/[,;/\n]/).find(x => /\d/.test(x)) || '');

    const parentName = getVal(['tên phụ huynh', 'họ tên phụ huynh', 'phụ huynh', 'người giám hộ'], /sđt|sdt|điện thoại|zalo|phone|số/);
    const rawGroup = getVal(['tổ', 'nhóm', 'to', 'to hoc tap']);
    const group = /^\d+$/.test(rawGroup) ? `Tổ ${rawGroup}` : rawGroup || 'Tổ 1';
    const notes = getVal(['ghi chú', 'ghi chu', 'chức vụ', 'năng khiếu', 'chú thích']);

    const missing: (keyof Student)[] = [];
    if (!rawStt || isNaN(stt)) missing.push('stt');
    if (!rawGender) missing.push('gender');
    if (!dob) missing.push('dob');
    if (!parentPhone) missing.push('parentPhone');
    if (!parentName) missing.push('parentName');
    if (!rawGroup) missing.push('group');
    if (!notes) missing.push('notes');

    students.push({
      id: `stu_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 6)}`,
      stt: isNaN(stt) ? (index + 1) : stt,
      name,
      gender,
      dob,
      parentPhone,
      parentName,
      group,
      notes,
      missing,
    });
  });

  return students;
}

export function exportStudentsToExcel(students: Student[], className: string): void {
  const exportData = students.map((s, idx) => ({
    'STT': s.stt || (idx + 1),
    'Họ và tên': s.name,
    'Giới tính': s.gender,
    'Ngày sinh': formatDateVN(normalizeDob(s.dob || '')),
    'SĐT Phụ huynh (Zalo)': cleanPhoneNumber(s.parentPhone),
    'Tên phụ huynh': s.parentName || '',
    'Tổ': s.group || '',
    'Ghi chú': s.notes || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 10 },
    { wch: 14 },
    { wch: 20 },
    { wch: 20 },
    { wch: 10 },
    { wch: 20 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName(`Lop_${className}`));
  XLSX.writeFile(workbook, `Danh_Sach_Hoc_Sinh_Lop_${safeFileName(className)}.xlsx`);
}

export function exportViolationReportToExcel(summaries: StudentViolationSummary[], classInfo: ClassInfo, timeLabel: string): void {
  const exportData = summaries.map((item, idx) => ({
    'STT': item.student.stt || (idx + 1),
    'Họ và tên': item.student.name,
    'Tổ': item.student.group || '',
    'SĐT Phụ huynh': item.student.parentPhone,
    'Số lần vi phạm': item.totalViolations,
    'Điểm trừ nề nếp': item.totalPointsDeducted,
    'Số lượt cộng điểm': item.totalBonusRecords,
    'Tổng điểm cộng': item.totalPointsAdded,
    ...(item.period
      ? {
          'Điểm trung bình tuần': item.currentScore,
          'Số tuần tính điểm': item.period.weeks.length,
          'Tổng điểm cộng dồn': item.period.total,
          ...(item.period.terms
            ? { 'Học kì 1': item.period.terms.hk1, 'Học kì 2': item.period.terms.hk2 }
            : { 'Mức gợi ý': item.period.suggested || '', 'Cần xem xét': item.period.reasons.join('; ') }),
        }
      : {
          'Điểm rèn luyện còn lại': item.currentScore,
          'Điểm nề nếp (công thức)': formatScoreDetail(item, classInfo.initialScore),
        }),
    'Xếp loại nề nếp': formatRank(item),
    'Chi tiết lỗi': item.records.map(r => `${r.date}: ${r.categoryName}${r.note ? ` (${r.note})` : ''}`).join('; '),
    'Chi tiết điểm cộng': (item.bonusRecords || []).map(r => `${r.date}: ${r.categoryName} (+${r.pointsAdded}đ)${r.note ? ` (${r.note})` : ''}`).join('; ')
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'TongHopLoi');

  // Sheet điểm từng tuần (kỳ nhiều tuần)
  const weekRows = summaries
    .filter(item => item.period)
    .map(item => ({
      'STT': item.student.stt,
      'Họ và tên': item.student.name,
      ...Object.fromEntries(item.period!.weeks.map(w => [`Tuần ${formatDateVN(w.monday)}`, w.score])),
      'Trung bình': item.period!.average,
      'Tổng': item.period!.total,
    }));
  if (weekRows.length > 0) {
    const mondays = Array.from(new Set(summaries.flatMap(s => s.period?.weeks.map(w => w.monday) || []))).sort();
    const header = ['STT', 'Họ và tên', ...mondays.map(m => `Tuần ${formatDateVN(m)}`), 'Trung bình', 'Tổng'];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(weekRows, { header }), 'DiemTungTuan');
  }

  // Sheet chi tiết từng lượt cộng điểm (cùng kiểu với cột chi tiết lỗi)
  const bonusRows: Record<string, string | number>[] = [];
  summaries.forEach((item) => {
    (item.bonusRecords || []).forEach((r) => {
      bonusRows.push({
        'STT': item.student.stt,
        'Họ và tên': item.student.name,
        'Tổ': item.student.group || '',
        'Ngày': r.date,
        'Nội dung điểm cộng': r.categoryName,
        'Nhóm': r.group,
        'Điểm cộng': r.pointsAdded,
        'Tiết': r.period || '',
        'Môn': r.subject || '',
        'Ghi chú': r.note || '',
      });
    });
  });
  const bonusSheet = XLSX.utils.json_to_sheet(bonusRows);
  XLSX.utils.book_append_sheet(workbook, bonusSheet, 'ChiTietDiemCong');

  XLSX.writeFile(workbook, `Bao_Cao_Ne_Nep_Lop_${safeFileName(classInfo.className)}_${safeFileName(timeLabel)}.xlsx`);
}
