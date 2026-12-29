import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Award,
  Building2,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { isSafeImageUrl } from '../../lib/assets';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  removeCommendation,
  saveCommendation,
  toggleCommendationStatus,
  uploadImageAsset,
} from '../../lib/firestoreService';
import {
  COMMENDATION_AWARD_LABELS,
  COMMENDATION_DISPLAY_MODE_LABELS,
  COMMENDATION_TARGET_LABELS,
  formatVietnameseDate,
} from '../../lib/format';
import { commendationSchema } from '../../lib/validation';
import { ConfirmDialog } from '../ConfirmDialog';
import type {
  Commendation,
  CommendationAwardType,
  CommendationDisplayMode,
  CommendationStatus,
  CommendationTargetType,
  Department,
  UserProfile,
} from '../../types/models';

interface CommendationsTabProps {
  actor: UserProfile;
  departments: Department[];
  commendations: Commendation[];
  onRefresh: () => Promise<void>;
}

interface CommendationFormState {
  id?: string;
  targetType: CommendationTargetType;
  recipientName: string;
  recipientUnit: string;
  awardType: CommendationAwardType;
  title: string;
  content: string;
  decisionNumber: string;
  issuedBy: string;
  issuedDate: string;
  imageUrl: string;
  displayMode: CommendationDisplayMode;
  status: CommendationStatus;
  order: number;
}

function createEmptyForm(isAdmin: boolean, nextOrder: number): CommendationFormState {
  return {
    targetType: 'collective',
    recipientName: '',
    recipientUnit: 'Phòng Kỹ thuật Bảo vệ',
    awardType: 'giay_khen',
    title: '',
    content: '',
    decisionNumber: '',
    issuedBy: '',
    issuedDate: new Date().toISOString().slice(0, 10),
    imageUrl: '',
    displayMode: 'both',
    status: isAdmin ? 'PUBLISHED' : 'DRAFT',
    order: nextOrder,
  };
}

export function CommendationsTab({
  actor,
  departments,
  commendations,
  onRefresh,
}: CommendationsTabProps) {
  const { showToast } = useToast();
  const isAdmin = actor.role === 'admin';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState<'all' | CommendationTargetType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CommendationStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<CommendationFormState>(() => createEmptyForm(isAdmin, 0));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Commendation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commendations.filter((item) => {
      if (targetFilter !== 'all' && item.targetType !== targetFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.recipientName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.decisionNumber.toLowerCase().includes(q) ||
        item.issuedBy.toLowerCase().includes(q)
      );
    });
  }, [commendations, search, targetFilter, statusFilter]);

  const openCreate = () => {
    setFormError(null);
    setForm(createEmptyForm(isAdmin, commendations.length + 1));
    setModalOpen(true);
  };

  const openEdit = (item: Commendation) => {
    setFormError(null);
    setForm({
      id: item.id,
      targetType: item.targetType,
      recipientName: item.recipientName,
      recipientUnit: item.recipientUnit,
      awardType: item.awardType,
      title: item.title,
      content: item.content,
      decisionNumber: item.decisionNumber,
      issuedBy: item.issuedBy,
      issuedDate: item.issuedDate,
      imageUrl: item.imageUrl,
      displayMode: item.displayMode,
      status: item.status,
      order: item.order,
    });
    setModalOpen(true);
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const url = await uploadImageAsset(file, 'evidence/commendations');
      setForm((prev) => ({ ...prev, imageUrl: url }));
      showToast('Đã tải ảnh bằng khen / quyết định lên thành công.', 'success');
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : formatFriendlyFirebaseError(error);
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = commendationSchema.safeParse({
      ...form,
      status: isAdmin ? form.status : 'DRAFT',
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Vui lòng kiểm tra lại thông tin.');
      return;
    }

    if (parsed.data.imageUrl && !isSafeImageUrl(parsed.data.imageUrl)) {
      setFormError('Đường dẫn ảnh phải bắt đầu bằng https:// hoặc http://.');
      return;
    }

    setSaving(true);
    try {
      await saveCommendation(actor, {
        id: form.id,
        ...parsed.data,
      });
      showToast(
        form.id
          ? 'Đã cập nhật mục khen thưởng.'
          : isAdmin
            ? 'Đã thêm mục khen thưởng mới.'
            : 'Đã lưu bản nháp khen thưởng chờ Quản trị viên công bố.',
        'success',
      );
      setModalOpen(false);
      await onRefresh();
    } catch (error) {
      const msg = formatFriendlyFirebaseError(error);
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: Commendation) => {
    if (!isAdmin) return;
    const nextStatus: CommendationStatus =
      item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await toggleCommendationStatus(actor, item, nextStatus);
      showToast(
        nextStatus === 'PUBLISHED'
          ? 'Đã công bố lên sân khấu vinh danh.'
          : 'Đã chuyển về bản nháp (ẩn khỏi trang công khai).',
        'success',
      );
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeCommendation(actor, deleteTarget);
      showToast('Đã xóa mục khen thưởng.', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9A6B16] uppercase tracking-wider mb-1">
            Sân khấu vinh danh phía dưới bảng KPI
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Bằng khen, Giấy khen &amp; Quyết định khen thưởng
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Quản lý danh sách tập thể, cá nhân được khen thưởng bằng chữ, hình ảnh bằng khen/giấy khen hoặc ảnh quyết định khen thưởng.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khen thưởng</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, tiêu đề, số quyết định..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
          />
        </div>
        <select
          value={targetFilter}
          onChange={(e) => setTargetFilter(e.target.value as 'all' | CommendationTargetType)}
          aria-label="Lọc theo đối tượng"
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
        >
          <option value="all">Tất cả đối tượng</option>
          <option value="collective">Tập thể</option>
          <option value="individual">Cá nhân</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CommendationStatus)}
          aria-label="Lọc theo trạng thái"
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="PUBLISHED">Đã công bố</option>
          <option value="DRAFT">Bản nháp</option>
        </select>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <Award className="w-10 h-10 text-[#C99A2E] mx-auto mb-3" />
          <p className="font-serif text-lg font-semibold text-[#7A1216] mb-1">
            {commendations.length === 0
              ? 'Chưa có mục bằng khen, giấy khen nào'
              : 'Không tìm thấy mục khen thưởng phù hợp'}
          </p>
          <p className="text-sm text-slate-500 mb-5">
            {commendations.length === 0
              ? 'Nhấn “Thêm khen thưởng” để đăng tải bằng chữ hoặc hình ảnh bằng khen, giấy khen, ảnh quyết định khen thưởng.'
              : 'Vui lòng thử thay đổi từ khóa hoặc bộ lọc.'}
          </p>
          {commendations.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] text-white text-sm font-medium rounded-lg hover:bg-[#93171C]"
            >
              <Plus className="w-4 h-4" />
              Thêm khen thưởng đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Thứ tự</th>
                  <th className="px-4 py-3">Nội dung khen thưởng</th>
                  <th className="px-4 py-3">Đối tượng / Hình thức</th>
                  <th className="px-4 py-3">Hiển thị</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const hasImg = isSafeImageUrl(item.imageUrl);
                  const canEdit = isAdmin || (item.createdBy === actor.uid && item.status === 'DRAFT');
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {item.order}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-3">
                          {hasImg ? (
                            <button
                              type="button"
                              onClick={() => setPreviewUrl(item.imageUrl)}
                              className="w-14 h-14 rounded-lg border border-slate-200 bg-[#FBF5E4] overflow-hidden shrink-0 group relative"
                              aria-label="Xem ảnh phóng to"
                            >
                              <img
                                src={item.imageUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                                <Maximize2 className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </button>
                          ) : (
                            <div className="w-14 h-14 rounded-lg border border-[#C99A2E]/40 bg-[#FBF5E4] flex items-center justify-center shrink-0">
                              <FileText className="w-6 h-6 text-[#7A1216]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-[#7A1216] truncate">
                              {item.recipientName}
                            </p>
                            <p className="text-slate-800 text-xs sm:text-sm line-clamp-1">
                              {item.title}
                            </p>
                            {(item.decisionNumber || item.issuedDate) && (
                              <p className="text-xs text-slate-500 mt-0.5">
                                {[
                                  item.decisionNumber && `QĐ: ${item.decisionNumber}`,
                                  item.issuedBy,
                                  item.issuedDate && formatVietnameseDate(item.issuedDate),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          {item.targetType === 'collective' ? (
                            <Building2 className="w-3.5 h-3.5 text-[#9A6B16]" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-[#7A1216]" />
                          )}
                          {COMMENDATION_TARGET_LABELS[item.targetType]}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {COMMENDATION_AWARD_LABELS[item.awardType]}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                          {item.displayMode === 'image' ? (
                            <FileImage className="w-3.5 h-3.5 text-[#9A6B16]" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-[#7A1216]" />
                          )}
                          {COMMENDATION_DISPLAY_MODE_LABELS[item.displayMode]}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-xs font-medium ${
                            item.status === 'PUBLISHED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {item.status === 'PUBLISHED' ? 'Đã công bố' : 'Bản nháp'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleToggleStatus(item)}
                              title={
                                item.status === 'PUBLISHED'
                                  ? 'Ẩn về bản nháp'
                                  : 'Công bố lên sân khấu'
                              }
                              className="p-1.5 rounded-lg text-slate-600 hover:text-[#7A1216] hover:bg-slate-100"
                            >
                              {item.status === 'PUBLISHED' ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                title="Chỉnh sửa"
                                className="p-1.5 rounded-lg text-slate-600 hover:text-[#7A1216] hover:bg-slate-100"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title="Xóa"
                                className="p-1.5 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Chỉnh sửa khen thưởng' : 'Thêm mục khen thưởng'}
          className="fixed inset-0 z-50 bg-[#4A090C]/65 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#7A1216]">
                {form.id ? 'Chỉnh sửa mục khen thưởng' : 'Thêm mục khen thưởng mới'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Đối tượng khen thưởng *
                  </label>
                  <select
                    value={form.targetType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        targetType: e.target.value as CommendationTargetType,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  >
                    <option value="collective">Tập thể</option>
                    <option value="individual">Cá nhân</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hình thức khen thưởng *
                  </label>
                  <select
                    value={form.awardType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        awardType: e.target.value as CommendationAwardType,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  >
                    <option value="bang_khen">Bằng khen</option>
                    <option value="giay_khen">Giấy khen</option>
                    <option value="quyet_dinh">Quyết định khen thưởng</option>
                    <option value="khac">Hình thức khen thưởng khác</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tên tập thể / cá nhân *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={form.recipientName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, recipientName: e.target.value }))
                    }
                    placeholder={
                      form.targetType === 'collective'
                        ? 'VD: Đội 1 - Phòng Kỹ thuật Bảo vệ'
                        : 'VD: Thiếu tá Nguyễn Minh Quân'
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Đơn vị / Đội công tác
                  </label>
                  <input
                    type="text"
                    list="commendation-dept-suggestions"
                    maxLength={120}
                    value={form.recipientUnit}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, recipientUnit: e.target.value }))
                    }
                    placeholder="VD: Phòng Kỹ thuật Bảo vệ"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                  <datalist id="commendation-dept-suggestions">
                    <option value="Phòng Kỹ thuật Bảo vệ" />
                    {departments.map((d) => (
                      <option key={d.id} value={d.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tiêu đề khen thưởng *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="VD: Bằng khen vì đã có thành tích xuất sắc trong công tác bảo vệ năm 2026"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Chế độ hiển thị trên sân khấu
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['both', 'text', 'image'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, displayMode: mode }))}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                        form.displayMode === mode
                          ? 'bg-[#FBF5E4] border-[#C99A2E] text-[#7A1216] font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {COMMENDATION_DISPLAY_MODE_LABELS[mode]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Image Upload / URL */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700">
                    Ảnh bằng khen / giấy khen / quyết định khen thưởng (JPG, PNG, WebP ≤ 5MB)
                  </label>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7A1216] hover:bg-[#93171C] text-white text-xs font-medium disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? 'Đang tải ảnh...' : 'Tải ảnh lên'}
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={600}
                  value={form.imageUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="Hoặc dán đường dẫn ảnh (https://...)"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:border-[#7A1216]"
                />

                {form.imageUrl && isSafeImageUrl(form.imageUrl) && (
                  <div className="relative rounded-lg border border-[#C99A2E]/60 bg-[#FBF5E4] p-2">
                    <img
                      src={form.imageUrl}
                      alt="Xem trước ảnh khen thưởng"
                      referrerPolicy="no-referrer"
                      className="max-h-48 w-auto mx-auto object-contain rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                      aria-label="Xóa ảnh"
                      className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#4A090C] text-white flex items-center justify-center hover:bg-rose-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nội dung tuyên dương / trích yếu quyết định
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={form.content}
                  onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="Nhập nội dung khen thưởng, thành tích nổi bật hoặc trích yếu quyết định..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Số quyết định
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.decisionNumber}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, decisionNumber: e.target.value }))
                    }
                    placeholder="VD: 125/QĐ-CAT"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cấp khen thưởng
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={form.issuedBy}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, issuedBy: e.target.value }))
                    }
                    placeholder="VD: Giám đốc Công an..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ngày ký
                  </label>
                  <input
                    type="date"
                    value={form.issuedDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, issuedDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Thứ tự hiển thị (số nhỏ đứng trước)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={form.order}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, order: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                  />
                </div>
                {isAdmin && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Trạng thái công bố
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          status: e.target.value as CommendationStatus,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
                    >
                      <option value="PUBLISHED">Công bố ngay trên trang chủ</option>
                      <option value="DRAFT">Lưu bản nháp</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1216] hover:bg-[#93171C] rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Đang lưu...' : form.id ? 'Lưu thay đổi' : 'Thêm khen thưởng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Image Lightbox */}
      {previewUrl && isSafeImageUrl(previewUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewUrl(null)}
            aria-label="Đóng"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewUrl}
            alt="Xem ảnh bằng khen"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-full object-contain rounded-lg border border-[#C99A2E]/60 bg-[#FBF5E4]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa mục khen thưởng?"
        description={`Bạn có chắc muốn xóa mục khen thưởng "${deleteTarget?.title || ''}" của "${deleteTarget?.recipientName || ''}"? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
