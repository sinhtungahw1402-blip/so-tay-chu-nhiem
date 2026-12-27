import React from 'react';
import { downloadBackupFile } from '../utils/safety';

/** Thay cho trang trắng khi app gặp lỗi: dữ liệu vẫn còn trong máy và tải ra được. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(err: unknown) {
    return { message: err instanceof Error ? err.message : String(err) };
  }

  render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="min-h-screen bg-slate-100 p-5 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-5 space-y-3 text-sm text-slate-700">
          <h1 className="text-base font-bold text-slate-900">Ứng dụng gặp lỗi khi hiển thị</h1>
          <p>
            Dữ liệu của lớp <strong>vẫn còn trong máy</strong>. Hãy tải file sao lưu trước, rồi mở lại ứng dụng. Đừng xóa dữ liệu trình duyệt.
          </p>
          <button
            type="button"
            onClick={downloadBackupFile}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl"
          >
            Tải file sao lưu (.json)
          </button>
          <button
            type="button"
            onClick={() => location.reload()}
            className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl"
          >
            Mở lại ứng dụng
          </button>
          <p className="text-xs text-slate-500 break-words">Mã lỗi: {this.state.message}</p>
        </div>
      </div>
    );
  }
}
