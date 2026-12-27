import React, { useState } from 'react';
import { AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';
import { ConductData, ConductLevel, StudentViolationSummary } from '../types';
import { formatDateVN } from '../utils/date';
import { CONDUCT_LEVELS, decisionKey, formatNumber, getDecisions, Period } from '../utils/conduct';

interface ConductDetailProps {
  summary: StudentViolationSummary;
  period: Period;
  conduct: ConductData;
  onChange: (next: ConductData) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

/** Điểm từng tuần của một em, điều cần xem xét và phần giáo viên chốt mức. */
export const ConductDetail: React.FC<ConductDetailProps> = ({ summary, period, conduct, onChange, onToast }) => {
  const score = summary.period;
  const history = period.term ? getDecisions(conduct, period.schoolYear, period.term, summary.student.id) : [];
  const last = history.at(-1);
  const [level, setLevel] = useState<ConductLevel | null>(last?.level ?? score?.suggested ?? null);
  const [reason, setReason] = useState('');
  const [afterDiscipline, setAfterDiscipline] = useState(false);
  if (!score) return null;

  const store = (list: typeof history) =>
    onChange({
      ...conduct,
      decisions: { ...conduct.decisions, [decisionKey(period.schoolYear, period.term!, summary.student.id)]: list },
    });

  const save = () => {
    if (!level) return;
    if (level !== score.suggested && !reason.trim()) {
      onToast('Mức chọn khác gợi ý, hãy ghi lý do để làm căn cứ!', 'error');
      return;
    }
    store([
      ...history,
      {
        level,
        reason: reason.trim() || undefined,
        afterDiscipline: afterDiscipline || undefined,
        decidedAt: new Date().toISOString(),
      },
    ]);
    setReason('');
    setAfterDiscipline(false);
    onToast(`Đã chốt mức ${level} cho em ${summary.student.name}!`, 'success');
  };

  const undo = () => {
    if (confirm(`Bỏ lần chốt gần nhất (mức ${last?.level}) của em ${summary.student.name}?`)) store(history.slice(0, -1));
  };

  return (
    <div className="p-3 bg-white rounded-xl border border-indigo-200 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-slate-800">Điểm từng tuần</span>
        <span className="text-[11px] text-slate-600">
          Trung bình <strong>{formatNumber(score.average)}</strong> • Tổng {formatNumber(score.total)}đ
        </span>
      </div>

      {score.weeks.length === 0 ? (
        <p className="text-[11px] text-slate-500">Chưa có tuần nào được tính trong kỳ này.</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {score.weeks.map(w => (
            <div
              key={w.monday}
              className={`w-11 py-1 rounded-lg text-center ${
                w.score < conduct.thresholds.lowWeek ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <span className="block font-black">{w.score}</span>
              <span className="block text-[9px]">{formatDateVN(w.monday).slice(0, 5)}</span>
            </div>
          ))}
        </div>
      )}

      {score.trend && (
        <p className={`flex items-center gap-1 text-[11px] font-bold ${score.trend === 'up' ? 'text-emerald-700' : 'text-rose-700'}`}>
          {score.trend === 'up' ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
          {score.trend === 'up' ? 'Có tiến bộ ở nửa sau của kỳ' : 'Sa sút ở nửa sau của kỳ'}
        </p>
      )}

      {score.terms && (
        <p className="text-[11px] text-slate-700">
          Học kì 1: <strong>{score.terms.hk1}</strong> • Học kì 2: <strong>{score.terms.hk2}</strong> ➔ Cả năm: <strong>{summary.rank}</strong>
        </p>
      )}

      {score.reasons.length > 0 && (
        <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-950 space-y-0.5">
          <p className="font-bold flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Cần xem xét
          </p>
          {score.reasons.map(r => (
            <p key={r}>• {r}</p>
          ))}
        </div>
      )}

      {period.term && (
        <div className="space-y-2 border-t border-slate-100 pt-2.5">
          <p className="font-bold text-slate-800">
            GVCN chốt mức{score.suggested && <span className="font-medium text-slate-500"> (gợi ý: {score.suggested})</span>}
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {CONDUCT_LEVELS.map(l => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => setLevel(l)}
                className={`py-2 rounded-lg border font-bold ${
                  level === l ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <input
            value={reason}
            onChange={e => setReason(e.target.value)}
            aria-label="Lý do"
            placeholder={level && level !== score.suggested ? 'Lý do (bắt buộc vì khác gợi ý)' : 'Lý do / nhận xét (không bắt buộc)'}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
          />
          <label className="flex items-center gap-2 text-[11px] text-slate-700">
            <input type="checkbox" checked={afterDiscipline} onChange={e => setAfterDiscipline(e.target.checked)} />
            Đánh giá lại sau khi hoàn thành kỷ luật
          </label>
          <button
            type="button"
            onClick={save}
            disabled={!level}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl"
          >
            {last ? 'Chốt lại mức' : 'Chốt mức'}
          </button>
          {history.length > 0 && (
            <div className="text-[11px] text-slate-600 space-y-1">
              {history.map((d, i) => (
                <p key={i}>
                  {new Date(d.decidedAt).toLocaleDateString('vi-VN')}: <strong>{d.level}</strong>
                  {d.afterDiscipline && ' (sau kỷ luật)'}
                  {d.reason && ` - ${d.reason}`}
                </p>
              ))}
              <button type="button" onClick={undo} className="font-bold text-rose-700 underline py-1">
                Bỏ lần chốt gần nhất
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
