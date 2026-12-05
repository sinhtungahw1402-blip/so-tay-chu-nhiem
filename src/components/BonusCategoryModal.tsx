import React, { useState, useEffect } from 'react';
import { BonusCategory, BonusGroup } from '../types';
import { X, Award, Plus, Trash2 } from 'lucide-react';

interface BonusCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (category: BonusCategory) => void;
  onDelete?: (id: string) => void;
  editingCategory?: BonusCategory | null;
}

const BONUS_GROUPS: BonusGroup[] = ['Học tập', 'Phong trào - Rèn luyện', 'Kỷ luật - Tác phong', 'Khác'];

export const BonusCategoryModal: React.FC<BonusCategoryModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  editingCategory,
}) => {
  const [name, setName] = useState('');
  const [group, setGroup] = useState<BonusGroup>('Học tập');
  const [pointsAdded, setPointsAdded] = useState(2);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name);
      setGroup(editingCategory.group);
      setPointsAdded(editingCategory.pointsAdded);
    } else {
      setName('');
      setGroup('Học tập');
      setPointsAdded(2);
    }
    setError('');
  }, [editingCategory, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên hạng mục điểm cộng!');
      return;
    }

    const savedCat: BonusCategory = {
      id: editingCategory ? editingCategory.id : `bonus_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      group,
      // Điểm cộng chỉ từ 1–5, cân bằng với điểm trừ 2–20 của lỗi vi phạm
      pointsAdded: Math.min(5, Math.max(1, pointsAdded || 1)),
      isCustom: true,
    };

    onSave(savedCat);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-600 text-white rounded-xl">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                {editingCategory ? 'Chỉnh sửa hạng mục điểm cộng' : 'Thêm mới hạng mục điểm cộng'}
              </h2>
              <p className="text-xs text-emerald-700">GVCN tự quy định theo nội quy của trường/lớp</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tên hạng mục điểm cộng <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="VD: Phát biểu bài, Tham gia văn nghệ..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none font-medium text-slate-800"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nhóm điểm cộng</label>
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value as BonusGroup)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                {BONUS_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Điểm cộng (1–5)
              </label>
              <div className="flex items-center">
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={pointsAdded}
                  onChange={(e) => setPointsAdded(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none font-bold text-emerald-600"
                />
                <span className="ml-2 text-xs text-slate-500 font-medium">điểm</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Điểm cộng từ 1–5, thấp hơn nhiều so với điểm trừ của lỗi vi phạm (2–20đ), để điểm
            nề nếp vẫn phản ánh đúng kỷ luật. Điểm nề nếp = Điểm ban đầu + Điểm cộng − Điểm trừ,
            tối đa 100đ.
          </p>

          {/* Action Buttons */}
          <div className="pt-2 flex gap-3">
            {editingCategory && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Bạn có chắc muốn xóa hạng mục điểm cộng này khỏi danh mục?')) {
                    onDelete(editingCategory.id);
                    onClose();
                  }
                }}
                className="p-2.5 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
                title="Xóa hạng mục"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-500/20 rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{editingCategory ? 'Cập nhật hạng mục' : 'Lưu hạng mục mới'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
