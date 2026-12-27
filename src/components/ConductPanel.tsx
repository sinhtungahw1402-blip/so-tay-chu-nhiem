import React, { useState } from 'react';
import { CheckCheck, ChevronDown, ChevronUp, ClipboardCheck } from 'lucide-react';
import { ConductData, ConductThresholds, StudentViolationSummary } from '../types';
import { formatDateVN, getTodayDateString } from '../utils/date';
import { addDays, ConductContext, CONDUCT_LEVELS, decisionKey, getCountedWeeks, NO_DATA, Period } from '../utils/conduct';

interface ConductPanelProps {
  period: Period;
  summaries: StudentViolationSummary[];
  context: ConductContext;
  onChange: (next: ConductData) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FIELDS: { key: Exclude<keyof ConductThresholds, 'goodNeedsBonus'>; label: string }[] = [
  { key: 'good', label: 'Tốt từ' },
  { key: 'fair', label: 'Khá từ' },
  { key: 'pass', label: 'Đạt từ' },
  { key: 'lowWeek', label: 'Cảnh báo tuần dưới' },
];

/** Kỳ nhiều tuần: cách tính, tuần nào được tính, ngưỡng gợi ý và duyệt cả lớp. */
export const ConductPanel: React.FC<ConductPanelProps> = ({ period, summaries, context, onChange, onToast }) => {
  const [open, setOpen] = useState(false);
  const { conduct } = context;
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!period.weeks) return null;

  const counted = getCountedWeeks(period.weeks, context);
  const needReview = summaries.filter(s => s.period?.reasons.length && !s.period.isFinal);
  const ready = summaries.filter(s => s.period?.suggested && !s.period.isFinal && s.period.reasons.length === 0);
  const finalCount = summaries.filter(s => s.period?.isFinal).length;
  const isTerm = !!period.term;

  const toggleWeek = (monday: string) =>
    onChange({ ...conduct, weekOverrides: { ...conduct.weekOverrides, [monday]: !counted.has(monday) } });

  const saveThresholds = () => {
    const t = { ...conduct.thresholds };
    for (const { key } of FIELDS) {
      if (draft[key] === undefined) continue;
      const value = Number(draft[key].replace(',', '.'));
      if (draft[key].trim() === '' || !(value >= 0 && value <= 100)) {
        onToast('Ngưỡng phải là số từ 0 đến 100!', 'error');
        return;
      }
      t[key] = value;
    }
    if (!(t.good > t.fair && t.fair > t.pass)) {
      onToast('Ngưỡng phải giảm dần: Tốt > Khá > Đạt!', 'error');
      return;
    }
    onChange({ ...conduct, thresholds: t });
    setDraft({});
    onToast('Đã lưu ngưỡng xếp loại!', 'success');
  };

  const approveAll = () => {
    if (!period.term) return;
    const early = getTodayDateString() < period.end ? '\n\n⚠️ Học kì chưa kết thúc. Nên chốt vào cuối kì.' : '';
    if (
      !confirm(
        `Chốt mức theo gợi ý cho ${ready.length} em không có cảnh báo?\n\n${CONDUCT_LEVELS.map(
          l => `${l}: ${ready.filter(s => s.period?.suggested === l).length} em`
        ).join('\n')}\n\n${needReview.length} em cần xem xét sẽ không bị chốt.${early}`
      )
    ) {
      return;
    }
    const decisions = { ...conduct.decisions };
    const decidedAt = new Date().toISOString();
    for (const s of ready) {
      const key = decisionKey(period.schoolYear, period.term, s.student.id);
      decisions[key] = [...(decisions[key] || []), { level: s.period!.suggested!, decidedAt }];
    }
    onChange({ ...conduct, decisions });
    onToast(`Đã chốt mức cho ${ready.length} em!`, 'success');
  };

  const ranks = [...CONDUCT_LEVELS, NO_DATA] as const;

  return (
    <div className="bg-white p-3.5 rounded-2xl border border-indigo-200 shadow-xs space-y-3 text-xs">
      <div className="flex items-start gap-2">
        <ClipboardCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-800">
            {isTerm ? 'Gợi ý xếp loại rèn luyện' : period.type === 'year' ? 'Xếp loại cả năm' : 'Xếp loại nề nếp'}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Điểm là trung bình <strong>{counted.size} tuần</strong> có chấm, mỗi tuần thang 100.
            {period.type === 'year' && ' Mức cả năm ghép từ Học kì 1 và Học kì 2 theo Điều 8 Thông tư 22/2021.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
        {ranks.map(r => {
          const n = summaries.filter(s => s.rank === r).length;
          return n > 0 || r !== NO_DATA ? (
            <span key={r} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
              {r}: {n}
            </span>
          ) : null;
        })}
        {needReview.length > 0 && (
          <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900">Cần xem xét: {needReview.length}</span>
        )}
      </div>

      {isTerm && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-slate-600">
            GVCN đã chốt {finalCount}/{summaries.length} em. Bấm vào tên từng em bên dưới để chốt hoặc đổi mức.
          </p>
          {ready.length > 0 && (
            <button
              type="button"
              onClick={approveAll}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" /> Chốt theo gợi ý {ready.length} em không có cảnh báo
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full py-2 flex items-center justify-between border-t border-slate-100 pt-3 font-bold text-indigo-700"
      >
        <span>Chọn tuần tính điểm và ngưỡng xếp loại</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {open && (
        <div className="space-y-3">
          <div>
            <p className="text-[11px] text-slate-600 mb-1.5">
              Bấm để bật/tắt một tuần. Tuần lớp không có lượt chấm nào được coi là tuần nghỉ và không tính.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {period.weeks.map(w => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={counted.has(w)}
                  onClick={() => toggleWeek(w)}
                  className={`py-2 rounded-lg border text-[11px] font-bold ${
                    counted.has(w)
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                      : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                  }`}
                >
                  {formatDateVN(w).slice(0, 5)} - {formatDateVN(addDays(w, 6)).slice(0, 5)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {FIELDS.map(({ key, label }) => (
                <label key={key} className="text-[11px] font-semibold text-slate-600">
                  {label}
                  <input
                    inputMode="decimal"
                    value={draft[key] ?? String(conduct.thresholds[key]).replace('.', ',')}
                    onChange={e => setDraft({ ...draft, [key]: e.target.value })}
                    className="mt-1 w-full px-2.5 py-2 text-sm font-bold bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </label>
              ))}
            </div>
            <label className="flex items-start gap-2 text-[11px] text-slate-700">
              <input
                type="checkbox"
                checked={conduct.thresholds.goodNeedsBonus}
                onChange={e =>
                  onChange({ ...conduct, thresholds: { ...conduct.thresholds, goodNeedsBonus: e.target.checked } })
                }
                className="mt-0.5"
              />
              <span>Mức Tốt của học kì cần có điểm cộng làm minh chứng</span>
            </label>
            {Object.keys(draft).length > 0 && (
              <button
                type="button"
                onClick={saveThresholds}
                className="w-full py-2.5 bg-indigo-600 text-white font-bold rounded-xl"
              >
                Lưu ngưỡng
              </button>
            )}
            <p className="text-[11px] text-slate-500">
              Các ngưỡng là quy ước của lớp/trường, Thông tư không quy định điểm số. Em có lỗi nặng không được gợi ý mức Tốt.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
