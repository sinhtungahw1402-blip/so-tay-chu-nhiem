import React, { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Cloud, Copy, Download, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { formatSyncCode, isSyncConfigured, normalizeSyncCode, SYNC_CODE_LENGTH } from '../utils/cloudSync';
import { findSync, joinSync, PullMode, startSync, stopSync } from '../utils/syncEngine';
import { createBackupPayload, describeData, isSampleOnly } from '../utils/storage';
import { copyToClipboard } from '../utils/zalo';
import { useSync } from '../utils/useSync';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  sync: ReturnType<typeof useSync>;
  onUpdate: (mode?: PullMode) => Promise<void>;
  onReload: () => void;
  onDownloadBackup: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const main = 'w-full py-3 px-4 rounded-2xl text-sm font-extrabold text-white flex items-center justify-center gap-2 disabled:opacity-40 bg-indigo-600 hover:bg-indigo-700';
const plain = 'w-full py-2.5 px-4 rounded-2xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-40';
const box = 'p-4 rounded-2xl border space-y-3';

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({ isOpen, onClose, sync, onUpdate, onReload, onDownloadBackup, onToast }) => {
  const [input, setInput] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const { status } = sync;
  const busy = working || sync.busy;
  const run = async (work: () => Promise<void>) => {
    setWorking(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setWorking(false);
    }
  };

  const start = () =>
    run(async () => {
      await startSync();
      await sync.refresh();
      setShowCode(true);
      onToast('Đã bật đồng bộ. Hãy nhập mã này trên máy kia.', 'success');
    });

  const join = () =>
    run(async () => {
      const { code, found } = await findSync(input);
      if (
        !isSampleOnly() &&
        !confirm(
          `THAY THẾ dữ liệu trên máy này?\n\nĐang có trong máy: ${describeData(createBackupPayload())}.\n\nLấy về: ${describeData(found.data)}.\n\nỨng dụng sẽ tải file sao lưu dữ liệu hiện tại trước.`
        )
      ) {
        return;
      }
      await joinSync(code, found);
      setInput('');
      onReload();
      await sync.refresh();
      onToast(`Đã nối. Máy này có ${describeData(found.data)}.`, 'success');
    });

  const stop = () =>
    run(async () => {
      if (!confirm('Ngừng đồng bộ trên máy này?\n\nDữ liệu trong máy vẫn còn. Muốn nối lại thì nhập mã đồng bộ.')) return;
      await stopSync();
      setShowCode(false);
      await sync.refresh();
    });

  const copy = async (code: string) => {
    if (!(await copyToClipboard(formatSyncCode(code)))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col" role="dialog" aria-label="Đồng bộ các máy">
        <div className="px-5 py-4 bg-gradient-to-r from-blue-700 to-indigo-600 text-white flex items-center gap-3">
          <Cloud className="w-6 h-6 text-yellow-300 shrink-0" />
          <div className="flex-1">
            <h2 className="text-base font-bold">Đồng bộ các máy</h2>
            <p className="text-xs text-blue-100">Dữ liệu được mã hóa trên máy trước khi gửi</p>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="p-1.5 hover:bg-white/20 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
          {!isSyncConfigured() ? (
            <p className={`${box} bg-amber-50 border-amber-200 text-amber-900`}>
              Đồng bộ tự động chưa được bật cho ứng dụng này. Tạm thời hãy chuyển dữ liệu bằng file bên dưới.
            </p>
          ) : status.kind === 'off' ? (
            <>
              <div className={`${box} bg-indigo-50 border-indigo-200`}>
                <p className="font-extrabold text-sm text-indigo-950">Máy này đang có dữ liệu lớp mới nhất</p>
                <p>Tạo mã một lần rồi nhập mã đó vào các máy khác. Từ đó mỗi thay đổi sẽ tự gửi đi.</p>
                <button type="button" disabled={busy} onClick={start} className={main}>
                  {busy && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>Bật đồng bộ, tạo mã</span>
                </button>
              </div>
              <div className={`${box} bg-emerald-50 border-emerald-200`}>
                <label htmlFor="sync-code" className="block font-extrabold text-sm text-emerald-950">
                  Đã có mã từ máy khác
                </label>
                <input
                  id="sync-code"
                  type="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  placeholder="XXXX-XXXX-XXXX"
                  value={formatSyncCode(input)}
                  onChange={e => setInput(normalizeSyncCode(e.target.value))}
                  className="w-full text-center text-xl font-mono font-black tracking-wider py-3 px-3 bg-white border-2 border-emerald-400 rounded-2xl outline-none focus:border-emerald-600"
                />
                <button type="button" disabled={busy || input.length !== SYNC_CODE_LENGTH} onClick={join} className={main}>
                  {busy && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>Nối máy này</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {status.kind === 'ok' && (
                <p className={`${box} bg-emerald-50 border-emerald-200 text-emerald-900 font-bold flex items-center gap-2`}>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Mọi thay đổi đã gửi lên. Lần cuối: {new Date(status.at).toLocaleString('vi-VN')}</span>
                </p>
              )}
              {status.kind === 'incoming' && (
                <div className={`${box} bg-emerald-50 border-emerald-300`}>
                  <p className="font-bold text-emerald-900">Máy khác có cập nhật mới: {status.summary}.</p>
                  <button type="button" disabled={busy} onClick={() => onUpdate()} className={main}>Cập nhật</button>
                </div>
              )}
              {status.kind === 'error' && (
                <p className={`${box} bg-rose-50 border-rose-200 text-rose-800 font-bold`}>
                  {status.message} {status.unsent ? 'Thay đổi trên máy này chưa gửi, sẽ tự gửi lại.' : 'Máy này không có thay đổi nào chưa gửi.'}
                </p>
              )}
              {status.kind === 'blocked' && (
                <div className={`${box} bg-amber-50 border-amber-300`}>
                  <p className="font-bold text-amber-950">Máy này vừa xóa {status.lost} so với lần đồng bộ trước. Thầy/Cô muốn làm gì?</p>
                  <button type="button" disabled={busy} onClick={() => onUpdate('discard')} className={main}>Lấy lại dữ liệu đã đồng bộ</button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => confirm(`Xóa ${status.lost} trên TẤT CẢ các máy?`) && onUpdate('accept')}
                    className={plain}
                  >
                    Đúng, xóa trên mọi máy
                  </button>
                </div>
              )}

              <div className={`${box} bg-slate-50 border-slate-200 text-center`}>
                <p className="font-bold">Mã đồng bộ, nhập vào máy khác một lần</p>
                <p className="text-2xl font-mono font-black tracking-wider text-indigo-900">
                  {showCode ? formatSyncCode(status.code) : '••••-••••-••••'}
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowCode(!showCode)} className={plain}>
                    {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    <span>{showCode ? 'Ẩn mã' : 'Hiện mã'}</span>
                  </button>
                  <button type="button" onClick={() => copy(status.code)} className={plain}>
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Đã chép' : 'Chép mã'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">Ai có mã này đều xem và sửa được dữ liệu lớp. Đừng để hiện mã khi đang chiếu.</p>
              </div>

              <button type="button" disabled={busy} onClick={() => sync.refresh()} className={plain}>
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                <span>Kiểm tra ngay</span>
              </button>
              <button type="button" disabled={busy} onClick={stop} className="w-full text-center text-xs font-bold text-rose-700 underline">
                Ngừng đồng bộ trên máy này
              </button>
            </>
          )}

          {error && (
            <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-bold flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-[11px] text-slate-600">
              Không có mạng? Tải file sao lưu, gửi cho chính mình rồi mở ở máy kia trong <strong>Cài đặt ➔ Chọn file sao lưu</strong>. File không mã hóa, đừng gửi cho người khác.
            </p>
            <button type="button" onClick={onDownloadBackup} className={plain}>
              <Download className="w-4 h-4" />
              <span>Tải file sao lưu (.json)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
