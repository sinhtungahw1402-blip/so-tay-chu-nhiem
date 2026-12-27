import React from 'react';
import { AlertTriangle, Download, Link2 } from 'lucide-react';

interface SafetyBannerProps {
  hasBrokenData: boolean;
  onBrokenSeen: () => void;
  needBackup: boolean;
  daysSinceBackup: number | null;
  relinkCount: number;
  onBackup: () => void;
  onRelink: () => void;
}

/** Nhắc các việc liên quan đến an toàn dữ liệu ở đầu trang Tổng quan. */
export const SafetyBanner: React.FC<SafetyBannerProps> = ({
  hasBrokenData,
  onBrokenSeen,
  needBackup,
  daysSinceBackup,
  relinkCount,
  onBackup,
  onRelink,
}) => (
  <div className="px-4 pt-4 space-y-2 max-w-md mx-auto text-xs">
    {hasBrokenData && (
      <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl text-rose-900 flex gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
        <p>
          <strong>Có phần dữ liệu không đọc được.</strong> Bản gốc đã được cất riêng, chưa bị xóa. Hãy vào Cài đặt ➔ Bản sao lưu trong máy để quay về bản gần nhất, trước khi chấm tiếp.{' '}
          <button type="button" onClick={onBrokenSeen} className="underline font-bold py-1">
            Đã hiểu
          </button>
        </p>
      </div>
    )}
    {relinkCount > 0 && (
      <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 space-y-2">
        <p>
          Có <strong>{relinkCount} lượt chấm</strong> không còn gắn với học sinh nào do nhập lại Excel ở bản cũ. Có thể nối lại theo họ tên.
        </p>
        <button
          type="button"
          onClick={onRelink}
          className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
        >
          <Link2 className="w-4 h-4" /> Xem và nối lại
        </button>
      </div>
    )}
    {needBackup && (
      <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-purple-950 flex items-center gap-3">
        <p className="flex-1">
          {daysSinceBackup === null
            ? 'Dữ liệu lớp chỉ nằm trên máy này và chưa có file sao lưu.'
            : `Đã ${daysSinceBackup} ngày chưa tải file sao lưu.`}
        </p>
        <button
          type="button"
          onClick={onBackup}
          className="shrink-0 py-2.5 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Sao lưu
        </button>
      </div>
    )}
  </div>
);
