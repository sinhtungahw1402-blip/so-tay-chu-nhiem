import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { listSnapshots, restoreSnapshot, Snapshot } from '../utils/safety';

interface SnapshotCardProps {
  onReloadAllData: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

/** Danh sách bản sao lưu tự động trong máy, bấm để quay về. */
export const SnapshotCard: React.FC<SnapshotCardProps> = ({ onReloadAllData, onToast }) => {
  const [list, setList] = useState<Snapshot[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => listSnapshots().then(setList, () => setFailed(true));
  useEffect(() => {
    load();
  }, []);

  const when = (s: Snapshot) => new Date(s.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

  const handleRestore = async (s: Snapshot) => {
    if (
      !confirm(
        `Quay về bản lúc ${when(s)}?\n\nBản này có: lớp ${s.className}, ${s.students} học sinh, ${s.records} lượt lỗi, ${s.bonusRecords} lượt cộng điểm.\n\nNhững gì nhập sau thời điểm đó sẽ không còn hiện, nhưng dữ liệu hiện tại cũng được chụp lại để quay về được.`
      )
    ) {
      return;
    }
    const res = await restoreSnapshot(s.id);
    onToast(res.message, res.success ? 'success' : 'error');
    if (res.success) onReloadAllData();
    load();
  };

  return (
    <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <History className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-800">Bản sao lưu trong máy</h2>
          <p className="text-[11px] text-slate-500">Tự chụp mỗi ngày và trước mỗi việc dễ mất dữ liệu</p>
        </div>
      </div>
      <div className="border-t border-slate-100 text-xs max-h-72 overflow-y-auto divide-y divide-slate-100">
        {failed && (
          <p className="py-3 text-rose-700">
            Trình duyệt này không cho tạo bản sao lưu trong máy (có thể đang mở ở chế độ ẩn danh). Hãy tải file sao lưu thường xuyên.
          </p>
        )}
        {list?.length === 0 && <p className="py-3 text-slate-500">Chưa có bản nào. Bản đầu tiên được tạo khi lớp có dữ liệu.</p>}
        {list?.map(s => (
          <div key={s.id} className="py-2.5 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-800">{when(s)}</p>
              <p className="text-[11px] text-slate-500">{s.reason}</p>
              <p className="text-[11px] text-slate-600">
                Lớp {s.className} • {s.students} HS • {s.records} lỗi • {s.bonusRecords} cộng
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleRestore(s)}
              className="shrink-0 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold rounded-xl"
            >
              Quay về
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
