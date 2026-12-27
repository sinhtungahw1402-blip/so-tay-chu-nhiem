/**
 * Điểm tháng / học kì / cả năm = TRUNG BÌNH điểm các tuần có chấm (mỗi tuần thang 100).
 * Mức xếp loại chỉ là GỢI Ý từ điểm nề nếp; giáo viên chủ nhiệm quyết định theo
 * Thông tư 22/2021/TT-BGDĐT (sửa đổi bởi Thông tư 89/2026/TT-BGDĐT), Điều 8.
 */
import {
  BonusRecord,
  ClassInfo,
  ConductData,
  ConductDecision,
  ConductLevel,
  ConductRank,
  PeriodScore,
  Student,
  StudentViolationSummary,
  TimeFilterType,
  ViolationCategory,
  ViolationRecord,
} from '../types';
import {
  formatDateVN,
  getCurrentMonthRange,
  getCurrentWeekRange,
  getLastWeekRange,
  getSemester1Range,
  getSemester2Range,
  getTodayDateString,
} from './date';
import { buildStudentSummary, clampScore, formatScoreFormula, MAX_SCORE } from './scoring';

export const CONDUCT_LEVELS: ConductLevel[] = ['Tốt', 'Khá', 'Đạt', 'Chưa đạt'];
export const NO_DATA = 'Chưa đủ dữ liệu';

export const RANK_COLORS: Record<ConductRank, string> = {
  'Tốt': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Khá': 'bg-blue-100 text-blue-800 border-blue-200',
  'Đạt': 'bg-amber-100 text-amber-800 border-amber-200',
  'Chưa đạt': 'bg-rose-100 text-rose-800 border-rose-200',
  'Cần rèn luyện': 'bg-rose-100 text-rose-800 border-rose-200',
  [NO_DATA]: 'bg-slate-100 text-slate-600 border-slate-200',
};

export type Term = 'HK1' | 'HK2';

export interface Period {
  type: TimeFilterType;
  start: string;
  end: string;
  label: string;
  /** Thứ Hai của các tuần thuộc kỳ, đến tuần hiện tại. null = kỳ một tuần, tính như cũ. */
  weeks: string[] | null;
  schoolYear: string; // "2026-2027"
  term?: Term;
}

export interface ConductContext {
  classInfo: ClassInfo;
  categories: ViolationCategory[];
  records: ViolationRecord[];
  bonusRecords: BonusRecord[];
  conduct: ConductData;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Thứ Hai của tuần chứa ngày này. */
export function mondayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return addDays(date, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
}

/** Tuần thuộc kỳ chứa nhiều ngày của tuần hơn, tức là kỳ chứa ngày thứ Năm. */
function weeksOf(start: string, end: string, today: string): string[] {
  const out: string[] = [];
  let monday = mondayOf(start);
  if (addDays(monday, 3) < start) monday = addDays(monday, 7);
  for (; addDays(monday, 3) <= end && monday <= today; monday = addDays(monday, 7)) out.push(monday);
  return out;
}

export function getPeriod(
  type: TimeFilterType,
  options: { now?: Date; monthOffset?: number; customStart?: string; customEnd?: string } = {}
): Period {
  const now = options.now || new Date();
  const today = getTodayDateString(now);
  const startYear = now.getMonth() + 1 < 8 ? now.getFullYear() - 1 : now.getFullYear();
  const base = { type, schoolYear: `${startYear}-${startYear + 1}` };
  const span = (a: string, b: string) => `${formatDateVN(a)} - ${formatDateVN(b)}`;

  // Kỳ nhiều tuần: lấy trọn các tuần, để danh sách lỗi khớp với điểm
  const whole = (range: { start: string; end: string }, name: string, term?: Term): Period => {
    const all = weeksOf(range.start, range.end, '9999-12-31');
    const start = all[0];
    const end = addDays(all[all.length - 1], 6);
    return { ...base, start, end, label: `${name} (${span(start, end)})`, weeks: all.filter(w => w <= today), term };
  };

  switch (type) {
    case 'week':
    case 'last_week': {
      const range = type === 'week' ? getCurrentWeekRange(now) : getLastWeekRange(now);
      return { ...base, ...range, label: `${type === 'week' ? 'Tuần này' : 'Tuần trước'} (${span(range.start, range.end)})`, weeks: null };
    }
    case 'month': {
      const first = new Date(now.getFullYear(), now.getMonth() + (options.monthOffset || 0), 1);
      return whole(getCurrentMonthRange(first), `Tháng ${first.getMonth() + 1}/${first.getFullYear()}`);
    }
    case 'hk1':
      return whole(getSemester1Range(now), 'Học kì 1', 'HK1');
    case 'hk2':
      return whole(getSemester2Range(now), 'Học kì 2', 'HK2');
    case 'year':
      return whole({ start: getSemester1Range(now).start, end: getSemester2Range(now).end }, 'Cả năm học');
    case 'custom': {
      const start = options.customStart || today;
      const end = options.customEnd || today;
      const weeks: string[] = [];
      for (let m = mondayOf(start); m <= end && m <= today; m = addDays(m, 7)) weeks.push(m);
      return { ...base, start, end, label: `Từ ${formatDateVN(start)} đến ${formatDateVN(end)}`, weeks: weeks.length > 1 ? weeks : null };
    }
  }
}

/** Tuần có chấm: có ít nhất một lượt chấm của lớp. Giáo viên có thể bật/tắt từng tuần. */
export function getCountedWeeks(weeks: string[], ctx: Pick<ConductContext, 'records' | 'bonusRecords' | 'conduct'>): Set<string> {
  const marked = new Set([...ctx.records, ...ctx.bonusRecords].map(r => mondayOf(r.date)));
  return new Set(weeks.filter(w => ctx.conduct.weekOverrides[w] ?? marked.has(w)));
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
/** 97.78 -> "97,78" */
export const formatNumber = (x: number) => String(round2(x)).replace('.', ',');

function isSevere(r: ViolationRecord, severity: Map<string, ViolationCategory['severity']>): boolean {
  const known = severity.get(r.categoryId);
  return known ? known === 'nang' : r.pointsDeducted >= 10;
}

/** Ghép hai học kì thành kết quả cả năm theo điểm b khoản 2 Điều 8. */
export function combineYear(hk1: ConductLevel, hk2: ConductLevel): ConductLevel {
  if (hk2 === 'Chưa đạt') return 'Chưa đạt';
  if (hk2 === 'Tốt') return hk1 === 'Tốt' || hk1 === 'Khá' ? 'Tốt' : 'Khá';
  if (hk2 === 'Khá') return hk1 === 'Chưa đạt' ? 'Đạt' : 'Khá';
  return hk1 === 'Tốt' ? 'Khá' : 'Đạt';
}

export const decisionKey = (schoolYear: string, term: Term, studentId: string) => `${schoolYear}|${term}|${studentId}`;

export function getDecisions(conduct: ConductData, schoolYear: string, term: Term, studentId: string): ConductDecision[] {
  return conduct.decisions[decisionKey(schoolYear, term, studentId)] || [];
}

const inRange = (r: { date: string }, p: Period) => r.date >= p.start && r.date <= p.end;

function scoreStudent(
  student: Student,
  period: Period,
  counted: Set<string>,
  severity: Map<string, ViolationCategory['severity']>,
  ctx: ConductContext
): StudentViolationSummary {
  const violations = ctx.records.filter(r => r.studentId === student.id && inRange(r, period));
  const bonuses = ctx.bonusRecords.filter(r => r.studentId === student.id && inRange(r, period));
  const summary = buildStudentSummary(student, violations, bonuses, ctx.classInfo);
  if (!period.weeks) return summary;

  const { thresholds } = ctx.conduct;
  const joinedWeek = student.joinedDate ? mondayOf(student.joinedDate) : '';
  const own = new Set([...violations, ...bonuses].map(r => mondayOf(r.date)));
  const base = ctx.classInfo.initialScore || MAX_SCORE;
  let total = 0;
  const weeks = period.weeks
    .filter(w => counted.has(w) && (w >= joinedWeek || own.has(w)))
    .map(w => {
      const sum = <T extends { date: string }>(list: T[], points: (r: T) => number) =>
        list.reduce((n, r) => (mondayOf(r.date) === w ? n + points(r) : n), 0);
      const added = sum(bonuses, r => r.pointsAdded);
      const deducted = sum(violations, r => r.pointsDeducted);
      // Tổng cộng dồn tính đủ điểm cộng và trừ, tuần được vượt 100
      total += base + added - deducted;
      return { monday: w, score: clampScore(base, added, deducted) };
    });

  // Trung bình dùng để xếp loại nên mỗi tuần vẫn tối đa 100
  const average = weeks.length ? round2(weeks.reduce((n, w) => n + w.score, 0) / weeks.length) : base;
  const isLongTerm = period.type === 'hk1' || period.type === 'hk2' || period.type === 'year';

  const reasons: string[] = [];
  const severe = violations.filter(r => isSevere(r, severity));
  if (severe.length) {
    reasons.push(`Có ${severe.length} lỗi nặng: ${Array.from(new Set(severe.map(r => r.categoryName))).join(', ')}`);
  }
  const low = weeks.filter(w => w.score < thresholds.lowWeek);
  if (low.length) reasons.push(`${low.length} tuần dưới ${thresholds.lowWeek} điểm (thấp nhất ${Math.min(...low.map(w => w.score))})`);

  let trend: PeriodScore['trend'] = null;
  if (weeks.length >= 4) {
    const half = Math.floor(weeks.length / 2);
    const mean = (list: typeof weeks) => list.reduce((n, w) => n + w.score, 0) / list.length;
    const change = mean(weeks.slice(-half)) - mean(weeks.slice(0, half));
    if (change >= 3) trend = 'up';
    if (change <= -3) {
      trend = 'down';
      reasons.push('Nửa sau của kỳ sa sút so với nửa đầu');
    }
  }

  let suggested: ConductLevel =
    average >= thresholds.good ? 'Tốt' : average >= thresholds.fair ? 'Khá' : average >= thresholds.pass ? 'Đạt' : 'Chưa đạt';
  if (suggested === 'Tốt') {
    // Mức Tốt cần "nhiều biểu hiện nổi bật". Tháng thì ngắn nên không đòi hỏi điểm cộng.
    const noProof = thresholds.goodNeedsBonus && isLongTerm && bonuses.length === 0;
    if (noProof) reasons.push('Chưa có điểm cộng làm minh chứng cho mức Tốt');
    if (noProof || severe.length) suggested = 'Khá';
  }

  return {
    ...summary,
    currentScore: average,
    rank: weeks.length ? suggested : NO_DATA,
    period: { weeks, total, average, suggested: weeks.length ? suggested : null, reasons, trend, isFinal: false },
  };
}

/** Tổng hợp cả lớp trong một kỳ, đã áp dụng mức giáo viên chốt. */
export function summarizeClass(students: Student[], period: Period, ctx: ConductContext, now?: Date): StudentViolationSummary[] {
  const counted = period.weeks ? getCountedWeeks(period.weeks, ctx) : new Set<string>();
  const severity = new Map(ctx.categories.map(c => [c.id, c.severity]));
  const list = students.map(s => scoreStudent(s, period, counted, severity, ctx));

  if (period.term) {
    const term = period.term;
    return list.map(s => {
      const last = getDecisions(ctx.conduct, period.schoolYear, term, s.student.id).at(-1);
      return last && s.period ? { ...s, rank: last.level, period: { ...s.period, isFinal: true } } : s;
    });
  }
  if (period.type === 'year') {
    const hk1 = summarizeClass(students, getPeriod('hk1', { now }), ctx);
    const hk2 = summarizeClass(students, getPeriod('hk2', { now }), ctx);
    return list.map((s, i) => {
      const [a, b] = [hk1[i], hk2[i]];
      const ready = a.rank !== NO_DATA && b.rank !== NO_DATA;
      return {
        ...s,
        rank: ready ? combineYear(a.rank as ConductLevel, b.rank as ConductLevel) : NO_DATA,
        period: s.period && {
          ...s.period,
          suggested: null,
          reasons: [],
          isFinal: ready && !!a.period?.isFinal && !!b.period?.isFinal,
          terms: { hk1: a.rank, hk2: b.rank },
        },
      };
    });
  }
  return list;
}

/** "Tốt" khi đã chốt hoặc là kỳ một tuần; "Tốt (dự kiến)" khi mới là gợi ý. */
export function formatRank(s: StudentViolationSummary): string {
  return s.period && !s.period.isFinal && s.rank !== NO_DATA ? `${s.rank} (dự kiến)` : s.rank;
}

/** Cách tính ra điểm, ví dụ "100 + 5 − 2 = 100" hoặc "trung bình 16 tuần, tổng 1564đ". */
export function formatScoreDetail(s: StudentViolationSummary, initialScore: number): string {
  return s.period
    ? `trung bình ${s.period.weeks.length} tuần, tổng ${formatNumber(s.period.total)}đ`
    : formatScoreFormula(initialScore, s.totalPointsAdded, s.totalPointsDeducted, s.currentScore);
}

/** Dòng điểm trong tin gửi phụ huynh. */
export function formatScoreLine(s: StudentViolationSummary, initialScore: number): string {
  return s.period
    ? `Điểm nề nếp trung bình: ${formatNumber(s.currentScore)}/100 (${s.period.weeks.length} tuần) - Xếp loại: ${formatRank(s)}`
    : `Điểm nề nếp: ${formatScoreDetail(s, initialScore)}/100 (Xếp loại: ${s.rank})`;
}
