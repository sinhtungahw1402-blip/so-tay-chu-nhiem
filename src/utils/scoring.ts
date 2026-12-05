import {
  BonusRecord,
  ClassInfo,
  Student,
  StudentViolationSummary,
  ViolationRecord,
} from '../types';

/**
 * Nguồn duy nhất (single source of truth) cho cách tính điểm nề nếp.
 *
 * Công thức: Điểm nề nếp = Điểm ban đầu + Tổng điểm cộng − Tổng điểm trừ,
 * giới hạn trong khoảng [0, 100].
 * Ví dụ: 100 + 5 − 2 = 100 (đã chạm trần 100, phần cộng thừa không cộng dồn).
 */

// Điểm nề nếp tối đa / tối thiểu — không đổi so với trước đây.
export const MAX_SCORE = 100;
export const MIN_SCORE = 0;

/** Tính điểm nề nếp đã giới hạn [0, 100]. */
export function clampScore(initialScore: number, pointsAdded: number, pointsDeducted: number): number {
  const initial = initialScore || MAX_SCORE;
  return Math.min(MAX_SCORE, Math.max(MIN_SCORE, initial + pointsAdded - pointsDeducted));
}

/** Chuỗi công thức hiển thị, ví dụ: "100 + 5 − 2 = 100". */
export function formatScoreFormula(
  initialScore: number,
  pointsAdded: number,
  pointsDeducted: number,
  currentScore: number
): string {
  const initial = initialScore || MAX_SCORE;
  return `${initial} + ${pointsAdded} − ${pointsDeducted} = ${currentScore}`;
}

/**
 * Xếp loại theo điểm nề nếp — giữ nguyên đúng ngưỡng cũ của ứng dụng:
 * - Không có vi phạm nào, hoặc điểm >= 95: 'Tốt'
 * - Điểm >= 80: 'Khá'
 * - Điểm >= 65: 'Đạt'
 * - Còn lại: 'Cần rèn luyện'
 */
export function getRank(
  currentScore: number,
  violationCount: number
): StudentViolationSummary['rank'] {
  if (violationCount === 0 || currentScore >= 95) {
    return 'Tốt';
  } else if (currentScore >= 80) {
    return 'Khá';
  } else if (currentScore >= 65) {
    return 'Đạt';
  }
  return 'Cần rèn luyện';
}

/**
 * Tổng hợp đầy đủ cho một học sinh trong một khoảng thời gian:
 * số lượt cộng/trừ, tổng điểm cộng/trừ, điểm nề nếp (theo công thức trên),
 * xếp loại. Dùng chung cho Báo cáo, Tổng quan, Trực nhật và tin Zalo.
 */
export function buildStudentSummary(
  student: Student,
  violationRecords: ViolationRecord[],
  bonusRecords: BonusRecord[],
  classInfo: ClassInfo
): StudentViolationSummary {
  const totalPointsDeducted = violationRecords.reduce((acc, r) => acc + r.pointsDeducted, 0);
  const totalPointsAdded = bonusRecords.reduce((acc, r) => acc + r.pointsAdded, 0);
  const currentScore = clampScore(classInfo.initialScore, totalPointsAdded, totalPointsDeducted);

  return {
    student,
    records: violationRecords,
    totalViolations: violationRecords.length,
    totalPointsDeducted,
    bonusRecords,
    totalBonusRecords: bonusRecords.length,
    totalPointsAdded,
    currentScore,
    rank: getRank(currentScore, violationRecords.length),
  };
}
