import { StudentViolationSummary } from '../types';
import { formatNumber } from './conduct';

export interface LeaderboardEntry {
  rank: number;
  isTied: boolean;
  totalScore: number;
  summary: StudentViolationSummary;
}

export interface LeaderboardResult {
  entries: LeaderboardEntry[];
  totalStudents: number;
  perfectCount: number;
  bonusCount: number;
  initialScore: number;
  highestScore: number;
  isAverage: boolean; // tháng/học kì/năm
}

/**
 * Tính tổng điểm dùng để xếp hạng (không giới hạn trần 100 để phân biệt học sinh có nhiều điểm cộng).
 * Công thức: max(0, điểm ban đầu + tổng điểm cộng - tổng điểm trừ)
 */
export function computeRankingScore(
  summary: StudentViolationSummary,
  initialScore: number = 100
): number {
  if (summary.period) return summary.currentScore; // tháng/học kì/năm: trung bình các tuần
  const base = Number.isFinite(initialScore) && initialScore > 0 ? initialScore : 100;
  return Math.max(0, base + summary.totalPointsAdded - summary.totalPointsDeducted);
}

/**
 * Xếp hạng toàn bộ học sinh theo tổng điểm từ cao xuống thấp.
 * Thứ tự ưu tiên:
 * 1. Tổng điểm của tuần, hoặc điểm trung bình các tuần với tháng/học kì/năm (cao -> thấp);
 *    với tháng/học kì/năm, bằng nhau thì xét tổng điểm cộng trước số lỗi
 * 2. Số lỗi vi phạm (ít -> nhiều)
 * 3. Tổng điểm cộng (nhiều -> ít)
 * 4. Tổng điểm trừ (ít -> nhiều)
 * 5. Số thứ tự trong danh sách lớp (nhỏ -> lớn)
 *
 * Học sinh có cùng tổng điểm, cùng số lỗi và cùng điểm cộng sẽ được xếp đồng hạng (1, 1, 3...).
 */
export function generateLeaderboard(
  summaries: StudentViolationSummary[],
  initialScore: number = 100
): LeaderboardResult {
  const base = Number.isFinite(initialScore) && initialScore > 0 ? initialScore : 100;

  const scored = summaries.map(summary => ({
    summary,
    totalScore: computeRankingScore(summary, base),
  }));

  scored.sort((a, b) => {
    return (
      b.totalScore - a.totalScore ||
      (a.summary.period ? b.summary.totalPointsAdded - a.summary.totalPointsAdded : 0) ||
      a.summary.totalViolations - b.summary.totalViolations ||
      b.summary.totalPointsAdded - a.summary.totalPointsAdded ||
      a.summary.totalPointsDeducted - b.summary.totalPointsDeducted ||
      a.summary.student.stt - b.summary.student.stt
    );
  });

  const rawEntries: LeaderboardEntry[] = [];
  for (let i = 0; i < scored.length; i++) {
    const cur = scored[i];
    let rank = i + 1;

    if (i > 0) {
      const prev = rawEntries[i - 1];
      const isSameStanding =
        prev.totalScore === cur.totalScore &&
        prev.summary.totalViolations === cur.summary.totalViolations &&
        prev.summary.totalPointsAdded === cur.summary.totalPointsAdded;
      if (isSameStanding) {
        rank = prev.rank;
      }
    }

    rawEntries.push({
      rank,
      isTied: false,
      totalScore: cur.totalScore,
      summary: cur.summary,
    });
  }

  // Đánh dấu đồng hạng
  const rankCounts = new Map<number, number>();
  for (const entry of rawEntries) {
    rankCounts.set(entry.rank, (rankCounts.get(entry.rank) || 0) + 1);
  }
  const entries = rawEntries.map(entry => ({
    ...entry,
    isTied: (rankCounts.get(entry.rank) || 0) > 1,
  }));

  const perfectCount = summaries.filter(s => s.totalViolations === 0).length;
  const bonusCount = summaries.filter(s => s.totalPointsAdded > 0).length;
  const highestScore = entries.length > 0 ? entries[0].totalScore : base;

  return {
    entries,
    totalStudents: summaries.length,
    perfectCount,
    bonusCount,
    initialScore: base,
    highestScore,
    isAverage: summaries.some(s => s.period),
  };
}

function getMedalForRank(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  if (rank <= 10) return '⭐';
  return '•';
}

/**
 * Tạo nội dung tin nhắn tuyên dương bảng xếp hạng để gửi trực tiếp vào nhóm Zalo lớp.
 */
export function generateLeaderboardText(
  className: string,
  timePeriodLabel: string,
  result: LeaderboardResult,
  topLimit: number = 10
): string {
  const displayEntries = topLimit > 0 ? result.entries.slice(0, topLimit) : result.entries;

  const lines: string[] = [];
  lines.push(`🏆 BẢNG VÀNG XẾP HẠNG & TUYÊN DƯƠNG LỚP ${className.toUpperCase()}`);
  lines.push(`📅 Kỳ xếp hạng: ${timePeriodLabel}`);
  lines.push(
    `📊 Sĩ số: ${result.totalStudents} em • Nề nếp tốt (0 lỗi): ${result.perfectCount} em • ${result.isAverage ? 'Trung bình tuần cao nhất' : 'Điểm cao nhất'}: ${formatNumber(result.highestScore)}đ`
  );
  lines.push('');

  if (displayEntries.length === 0) {
    lines.push('Chưa có dữ liệu học sinh để xếp hạng.');
    return lines.join('\n');
  }

  const sectionTitle =
    topLimit > 0 && topLimit < result.totalStudents
      ? `🌟 TOP ${displayEntries.length} HỌC SINH DẪN ĐẦU:`
      : `🌟 BẢNG XẾP HẠNG TOÀN LỚP (${displayEntries.length} EM):`;
  lines.push(sectionTitle);

  displayEntries.forEach(entry => {
    const { summary, rank, isTied, totalScore } = entry;
    const medal = getMedalForRank(rank);
    const tiedText = isTied ? ' (đồng hạng)' : '';

    const detailParts: string[] = [];
    if (summary.period) detailParts.push(`tổng ${formatNumber(summary.period.total)}đ/${summary.period.weeks.length} tuần`);
    if (summary.totalPointsAdded > 0) {
      detailParts.push(`+${summary.totalPointsAdded}đ cộng`);
    }
    if (summary.totalViolations > 0) {
      detailParts.push(`-${summary.totalPointsDeducted}đ/${summary.totalViolations} lỗi`);
    } else {
      detailParts.push('0 lỗi');
    }

    lines.push(
      `${medal} Hạng ${rank}${tiedText}: ${summary.student.name} — ${formatNumber(totalScore)}đ (${detailParts.join(', ')})`
    );
  });

  if (topLimit > 0 && result.totalStudents > displayEntries.length) {
    lines.push(`... và ${result.totalStudents - displayEntries.length} học sinh khác trong lớp.`);
  }

  lines.push('');
  lines.push(
    '🎉 Xin chúc mừng và nhiệt liệt biểu dương các em đã đạt thành tích tốt trong kỳ! Chúc tập thể lớp tiếp tục phát huy và giữ vững phong độ!'
  );

  return lines.join('\n');
}
