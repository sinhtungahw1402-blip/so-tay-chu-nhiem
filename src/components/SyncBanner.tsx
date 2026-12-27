import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { SyncStatus } from '../utils/syncEngine';

interface Props {
  status: SyncStatus;
  busy: boolean;
  onUpdate: () => void;
  onOpen: () => void;
}

/** Dải báo dưới thanh tiêu đề: có bản mới từ máy khác, hoặc việc cần thầy/cô quyết định. */
export const SyncBanner: React.FC<Props> = ({ status, busy, onUpdate, onOpen }) => {
  if (status.kind === 'incoming') {
    return (
      <div className="sticky top-16 z-20 w-full max-w-md mx-auto px-4 pt-3" role="status">
        <div className="p-3 bg-emerald-50 border-2 border-emerald-400 rounded-2xl shadow-md flex items-center gap-3">
          <div className="flex-1 min-w-0 text-xs text-emerald-950">
            <p className="font-extrabold">Máy khác có cập nhật mới</p>
            <p className="text-[11px] text-emerald-800">{status.summary}{status.unsent && '. Thay đổi trên máy này sẽ được gộp chung, không mất.'}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onUpdate}
            className="shrink-0 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black rounded-xl flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            <span>Cập nhật</span>
          </button>
        </div>
      </div>
    );
  }
  const problem =
    status.kind === 'blocked'
      ? `Máy này vừa xóa ${status.lost}. Chưa gửi sang máy khác.`
      : status.kind === 'error' && status.unsent
        ? `Thay đổi trên máy này chưa gửi được. ${status.message}`
        : null;
  if (!problem) return null;
  return (
    <div className="w-full max-w-md mx-auto px-4 pt-3" role="status">
      <button
        type="button"
        onClick={onOpen}
        className="w-full p-3 bg-amber-50 border border-amber-300 rounded-2xl flex items-center gap-2.5 text-left text-xs font-bold text-amber-900"
      >
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
        <span className="flex-1">{problem}</span>
        <span className="underline shrink-0">Xem</span>
      </button>
    </div>
  );
};
