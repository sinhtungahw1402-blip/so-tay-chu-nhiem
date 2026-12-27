import { safeFileName } from '../utils/filename';
import React, { useState, useRef, useMemo } from 'react';
import { ClassInfo, StudentViolationSummary, TimeFilterType } from '../types';
import { generateLeaderboard, generateLeaderboardText } from '../utils/leaderboard';
import { copyToClipboard, shareViaMobile } from '../utils/zalo';
import { exportElementToCanvas, canvasToPngBlob, triggerPngDownload } from '../utils/imageExport';
import { LeaderboardCard } from './LeaderboardCard';
import {
  X,
  Trophy,
  Image as ImageIcon,
  FileText,
  Copy,
  Check,
  Download,
  Share2,
  Users,
} from 'lucide-react';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  summaries: StudentViolationSummary[];
  classInfo: ClassInfo;
  timePeriodLabel: string;
  filterType: TimeFilterType;
  onChangeFilterType: (next: TimeFilterType) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PERIOD_OPTIONS: Array<{ id: TimeFilterType; label: string }> = [
  { id: 'week', label: 'Tuần này' },
  { id: 'last_week', label: 'Tuần trước' },
  { id: 'month', label: 'Tháng này' },
  { id: 'hk1', label: 'Học kì 1' },
  { id: 'hk2', label: 'Học kì 2' },
  { id: 'year', label: 'Cả năm' },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  summaries,
  classInfo,
  timePeriodLabel,
  filterType,
  onChangeFilterType,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'image' | 'text'>('image');
  const [topLimit, setTopLimit] = useState<number>(10);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [hasCopiedText, setHasCopiedText] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const result = useMemo(
    () => generateLeaderboard(summaries, classInfo.initialScore || 100),
    [summaries, classInfo.initialScore]
  );

  const textContent = useMemo(
    () => generateLeaderboardText(classInfo.className, timePeriodLabel, result, topLimit),
    [classInfo.className, timePeriodLabel, result, topLimit]
  );

  if (!isOpen) return null;

  const safePeriodSlug = timePeriodLabel.replace(/[^a-zA-Z0-9\u00C0-\u1EF9]+/g, '_');

  const handleCopyText = async () => {
    const ok = await copyToClipboard(textContent);
    if (ok) {
      setHasCopiedText(true);
      onToast('Đã sao chép bảng xếp hạng tuyên dương!', 'success');
      setTimeout(() => setHasCopiedText(false), 3000);
    } else {
      onToast('Không thể sao chép tự động!', 'error');
    }
  };

  const handleSendTextToZaloGroup = async () => {
    await copyToClipboard(textContent);
    onToast('Đã chép bảng tuyên dương! Đang mở Zalo để dán vào nhóm lớp...', 'success');

    const shared = await shareViaMobile({
      title: `Bảng xếp hạng lớp ${classInfo.className}`,
      text: textContent,
    });
    if (!shared) {
      window.open('https://zalo.me/', '_blank');
    }
  };

  const handleDownloadImage = async () => {
    if (!cardRef.current) return;
    try {
      setIsExportingImage(true);
      onToast('Đang tạo ảnh Bảng Vàng xếp hạng sắc nét...', 'info');
      const canvas = await exportElementToCanvas(cardRef.current);
      const filename = `Bang_Vang_Xep_Hang_Lop_${safeFileName(classInfo.className)}_${safePeriodSlug}.png`;
      triggerPngDownload(canvas, filename);
      onToast('Đã tải ảnh Bảng Vàng về máy! Hãy gửi vào nhóm Zalo lớp để tuyên dương.', 'success');
    } catch (err) {
      console.error(err);
      onToast('Lỗi khi xuất ảnh, vui lòng thử lại!', 'error');
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleShareImageToZalo = async () => {
    if (!cardRef.current) return;
    try {
      setIsExportingImage(true);
      const canvas = await exportElementToCanvas(cardRef.current);
      const blob = await canvasToPngBlob(canvas);
      const filename = `Bang_Vang_Xep_Hang_Lop_${safeFileName(classInfo.className)}_${safePeriodSlug}.png`;

      if (blob) {
        const file = new File([blob], filename, { type: 'image/png' });
        const shared = await shareViaMobile({
          title: `Bảng Vàng Xếp Hạng Lớp ${classInfo.className}`,
          text: `Bảng vàng xếp hạng & tuyên dương ${timePeriodLabel}`,
          file,
        });
        if (shared) return;
      }

      triggerPngDownload(canvas, filename);
      onToast('Đã tải ảnh Bảng Vàng và mở Zalo! Thầy/Cô thả ảnh vừa tải vào nhóm lớp nhé.', 'success');
      window.open('https://zalo.me/', '_blank');
    } catch (err) {
      console.error(err);
      onToast('Lỗi khi xuất ảnh, vui lòng thử lại!', 'error');
    } finally {
      setIsExportingImage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col animate-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-yellow-600 to-orange-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/15 rounded-xl border border-white/25">
              <Trophy className="w-5 h-5 text-yellow-100" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Bảng Xếp Hạng &amp; Tuyên Dương ({result.totalStudents} em)
              </h2>
              <p className="text-[11px] text-amber-100 mt-0.5">
                Lớp {classInfo.className} • {timePeriodLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Period & Top Limit Controls */}
        <div className="px-4 py-2.5 bg-amber-50/70 border-b border-amber-200/70 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-bold text-amber-950">Kỳ xếp hạng:</span>
            <div className="flex flex-wrap items-center gap-1">
              {PERIOD_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFilterType(opt.id)}
                  className={`px-2 py-0.5 rounded-lg font-bold border transition-all ${
                    filterType === opt.id
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-950">Số học sinh hiển thị:</span>
            <div className="flex items-center gap-1 flex-wrap">
              {[
                { label: 'Top 5', val: 5 },
                { label: 'Top 10', val: 10 },
                { label: 'Top 15', val: 15 },
                { label: `Cả lớp (${result.totalStudents})`, val: 0 },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTopLimit(opt.val)}
                  className={`px-2.5 py-0.5 rounded-lg font-bold border transition-all ${
                    topLimit === opt.val
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs: Image vs Text */}
        <div className="flex border-b border-slate-200 bg-white px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('image')}
            className={`flex-1 py-2 text-xs font-bold border-b-2 transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'image'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Dạng Hình ảnh (Bảng Vàng)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className={`flex-1 py-2 text-xs font-bold border-b-2 transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'text'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Dạng Văn bản (Tuyên dương Nhóm)</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-100/80">
          {result.totalStudents === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
              Chưa có học sinh nào trong lớp để xếp hạng.
            </div>
          ) : activeTab === 'image' ? (
            <div className="overflow-x-auto pb-2">
              <LeaderboardCard
                classInfo={classInfo}
                timePeriodLabel={timePeriodLabel}
                result={result}
                topLimit={topLimit}
                cardRef={cardRef}
              />
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed select-all">
                {textContent}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row gap-2">
          {activeTab === 'image' ? (
            <>
              <button
                type="button"
                disabled={isExportingImage || result.totalStudents === 0}
                onClick={handleDownloadImage}
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingImage ? 'Đang tạo ảnh...' : 'Tải ảnh PNG'}</span>
              </button>
              <button
                type="button"
                disabled={isExportingImage || result.totalStudents === 0}
                onClick={handleShareImageToZalo}
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white font-black text-xs rounded-2xl shadow-md shadow-amber-500/25 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" />
                <span>Gửi ảnh vào Nhóm Zalo</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={result.totalStudents === 0}
                onClick={handleCopyText}
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {hasCopiedText ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{hasCopiedText ? 'Đã sao chép!' : 'Sao chép văn bản'}</span>
              </button>
              <button
                type="button"
                disabled={result.totalStudents === 0}
                onClick={handleSendTextToZaloGroup}
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 text-white font-black text-xs rounded-2xl shadow-md shadow-blue-500/25 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                <span>Chép &amp; Mở Zalo gửi Nhóm Lớp</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
