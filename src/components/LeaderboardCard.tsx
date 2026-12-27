import { formatNumber } from '../utils/conduct';
import React from 'react';
import { ClassInfo } from '../types';
import { LeaderboardEntry, LeaderboardResult } from '../utils/leaderboard';
import { Trophy, Sparkles, Award, Star } from 'lucide-react';

interface LeaderboardCardProps {
  classInfo: ClassInfo;
  timePeriodLabel: string;
  result: LeaderboardResult;
  topLimit: number;
  cardRef: React.RefObject<HTMLDivElement | null>;
}

function getRankMedalLabel(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `${rank}`;
}

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 2) return fullName;
  return `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
}

export const LeaderboardCard: React.FC<LeaderboardCardProps> = ({
  classInfo,
  timePeriodLabel,
  result,
  topLimit,
  cardRef,
}) => {
  const displayEntries = topLimit > 0 ? result.entries.slice(0, topLimit) : result.entries;
  const topThree: LeaderboardEntry[] = result.entries.slice(0, 3);

  // Sắp xếp bục vinh danh theo thứ tự trực quan: #2 - #1 - #3 nếu đủ 3 em
  const podiumOrder: Array<{ entry: LeaderboardEntry; slot: 1 | 2 | 3 }> =
    topThree.length === 3
      ? [
          { entry: topThree[1], slot: 2 },
          { entry: topThree[0], slot: 1 },
          { entry: topThree[2], slot: 3 },
        ]
      : topThree.map((entry, idx) => ({ entry, slot: (idx + 1) as 1 | 2 | 3 }));

  return (
    <div
      ref={cardRef}
      className="w-[460px] bg-white p-5 rounded-3xl shadow-lg border border-amber-200 text-slate-800 font-sans mx-auto text-left relative overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Top gold gradient bar */}
      <div className="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-amber-400 via-yellow-500 to-orange-500" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-amber-100 pb-3 mb-3 pt-1">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              {classInfo.schoolName || 'TRƯỜNG THCS'}
            </h3>
            <p className="text-[10px] text-slate-500 font-medium">
              Năm học: {classInfo.schoolYear} • GVCN: {classInfo.teacherName}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-black rounded-xl">
          LỚP {classInfo.className}
        </span>
      </div>

      {/* Main Title */}
      <div className="text-center mb-3.5">
        <h2 className="text-sm font-black text-slate-900 uppercase tracking-tight">
          Bảng Vàng Xếp Hạng &amp; Tuyên Dương
        </h2>
        <p className="text-[11px] font-bold text-amber-700 mt-0.5">{timePeriodLabel}</p>
        <div className="flex items-center justify-center gap-2 mt-2 text-[10px] font-bold">
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Sĩ số: {result.totalStudents} em
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            0 lỗi: {result.perfectCount} em
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            {result.isAverage ? 'TB cao nhất' : 'Cao nhất'}: {formatNumber(result.highestScore)}đ
          </span>
        </div>
      </div>

      {/* Top 3 Podium */}
      {podiumOrder.length > 0 && (
        <div className="mb-4 px-1">
          <div className="grid grid-cols-3 gap-2 items-end">
            {podiumOrder.map(({ entry, slot }) => {
              const isFirst = slot === 1;
              const isSecond = slot === 2;
              const boxClass = isFirst
                ? 'bg-gradient-to-b from-amber-50 via-yellow-50 to-amber-100/80 border-amber-300 pt-3 pb-2.5'
                : isSecond
                  ? 'bg-gradient-to-b from-slate-50 to-slate-100/90 border-slate-300 pt-2 pb-2'
                  : 'bg-gradient-to-b from-orange-50/70 to-amber-50/70 border-orange-200 pt-2 pb-2';
              const scoreClass = isFirst
                ? 'text-amber-700'
                : isSecond
                  ? 'text-slate-700'
                  : 'text-orange-700';

              return (
                <div
                  key={entry.summary.student.id}
                  className={`rounded-2xl border px-2 text-center shadow-xs ${boxClass} ${
                    podiumOrder.length < 3 ? 'col-span-1' : ''
                  }`}
                >
                  <div className="text-lg leading-none mb-1">
                    {getRankMedalLabel(entry.rank)}
                  </div>
                  <div className="text-[9px] font-extrabold uppercase tracking-wide text-slate-500">
                    Hạng {entry.rank}{entry.isTied ? ' (đồng)' : ''}
                  </div>
                  <div className="text-[11px] font-black text-slate-900 mt-0.5 leading-tight break-words">
                    {getShortName(entry.summary.student.name)}
                  </div>
                  <div className={`text-sm font-black mt-1 ${scoreClass}`}>
                    {formatNumber(entry.totalScore)}đ
                  </div>
                  <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                    {entry.summary.totalPointsAdded > 0 ? `+${entry.summary.totalPointsAdded}đ` : '0 cộng'} •{' '}
                    {entry.summary.totalViolations} lỗi
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ranking Table */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1.5">
          <h4 className="text-[11px] font-black text-indigo-900 uppercase tracking-wide flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>
              {topLimit > 0 && topLimit < result.totalStudents
                ? `Top ${displayEntries.length} học sinh dẫn đầu`
                : `Bảng xếp hạng cả lớp (${displayEntries.length} em)`}
            </span>
          </h4>
          <span className="text-[9px] text-slate-500 font-semibold">
            {result.isAverage ? 'Điểm = trung bình các tuần (thang 100)' : `Tổng điểm = ${result.initialScore} + cộng − trừ`}
          </span>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden text-[11px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[10px]">
                <th className="py-1.5 px-2 font-bold w-11 text-center">Hạng</th>
                <th className="py-1.5 px-2 font-bold">Học sinh</th>
                <th className="py-1.5 px-2 font-bold text-center">Cộng / Trừ</th>
                <th className="py-1.5 px-2 font-bold text-right">{result.isAverage ? 'TB tuần' : 'Tổng điểm'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayEntries.map(entry => {
                const { summary, rank, isTied, totalScore } = entry;
                const rowBg =
                  rank === 1
                    ? 'bg-amber-50/80'
                    : rank === 2
                      ? 'bg-slate-50/90'
                      : rank === 3
                        ? 'bg-orange-50/50'
                        : '';

                return (
                  <tr key={summary.student.id} className={rowBg}>
                    <td className="py-1.5 px-2 text-center font-black text-slate-700">
                      <span>{getRankMedalLabel(rank)}</span>
                      {isTied && (
                        <span className="block text-[8px] font-bold text-amber-700 leading-none">
                          đồng
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2">
                      <div className="font-bold text-slate-900 leading-tight">
                        {summary.student.name}
                      </div>
                      <div className="text-[9px] text-slate-500 font-medium">
                        {summary.student.group || 'Tổ 1'} {summary.period ? `• ${summary.period.weeks.length} tuần` : `• ${summary.rank}`}
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-center text-[10px] font-bold">
                      {summary.totalPointsAdded > 0 && (
                        <span className="text-emerald-600 mr-1">+{summary.totalPointsAdded}đ</span>
                      )}
                      {summary.totalViolations > 0 ? (
                        <span className="text-rose-600">
                          -{summary.totalPointsDeducted}đ ({summary.totalViolations} lỗi)
                        </span>
                      ) : (
                        <span className="text-emerald-700">0 lỗi</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right font-black text-indigo-800">
                      {formatNumber(totalScore)}đ
                      {summary.period && (
                        <span className="block text-[9px] text-slate-500 font-semibold whitespace-nowrap">
                          tổng {formatNumber(summary.period.total)}đ
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer commendation */}
      <div className="pt-2 border-t border-amber-100 flex items-center justify-between text-[10px] text-slate-600 font-semibold">
        <span className="flex items-center gap-1 text-amber-800">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>Biểu dương các em đạt thành tích xuất sắc! Chúc lớp luôn chăm ngoan!</span>
        </span>
        <Star className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1" />
      </div>
    </div>
  );
};
