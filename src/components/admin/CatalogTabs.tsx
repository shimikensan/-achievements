import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ListChecks, Pencil, Plus, Trash2, Upload, X, Search } from 'lucide-react';
import { PORTRAIT_PRESETS } from '../../lib/assets';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  applyStandardThreeTeams,
  removeDepartment,
  removeKpiCriterion,
  removePersonnel,
  saveDepartment,
  saveKpiCriterion,
  savePersonnel,
  STANDARD_DEPARTMENTS,
  updatePersonnelAvatar,
  uploadImageAsset,
} from '../../lib/firestoreService';
import {
  departmentSchema,
  kpiCriterionSchema,
  personnelSchema,
} from '../../lib/validation';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ConfirmDialog';
import { OfficerPortrait } from '../OfficerPortrait';
import type {
  Department,
  EntityStatus,
  KpiCriterion,
  Personnel,
  UserProfile,
} from '../../types/models';

// -----------------------------------------------------------------------------
// 1. Departments Management Tab (Admin only)
// -----------------------------------------------------------------------------
export function DepartmentsTab({
  actor,
  departments,
  personnel,
  onRefresh,
}: {
  actor: UserProfile;
  departments: Department[];
  personnel: Personnel[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Department | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<EntityStatus>('active');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [confirmSyncStandard, setConfirmSyncStandard] = useState(false);

  const isStandardThree =
    departments.length === STANDARD_DEPARTMENTS.length &&
    STANDARD_DEPARTMENTS.every((std) =>
      departments.some((d) => d.name === std.name && d.status === 'active'),
    );

  const handleSyncStandard = async () => {
    setSaving(true);
    try {
      const result = await applyStandardThreeTeams(actor);
      showToast(
        `Đã chuẩn hóa 3 đội (Đội 1, Đội 2, Đội 3). Xóa ${result.removed} đơn vị cũ và cập nhật ${result.reassignedPersonnel} cán bộ.`,
        'success',
      );
      setConfirmSyncStandard(false);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setStatus('active');
    setShowForm(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setName(dept.name);
    setDescription(dept.description);
    setStatus(dept.status);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = departmentSchema.safeParse({ name, description, status });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Dữ liệu không hợp lệ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveDepartment(actor, { id: editing?.id, ...parsed.data });
      showToast(editing ? 'Đã cập nhật đơn vị.' : 'Đã thêm đơn vị mới.', 'success');
      setShowForm(false);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeDepartment(actor, deleteTarget);
      showToast('Đã xóa đơn vị công tác.', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Quản lý đơn vị / đội công tác
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Danh mục các đội công tác trực thuộc Phòng Kỹ thuật Bảo vệ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {!isStandardThree && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmSyncStandard(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#FBF5E4] hover:bg-[#F3E5BE] text-[#7A1216] border border-[#C99A2E]/60 text-sm font-medium rounded-lg disabled:opacity-60"
            >
              <ListChecks className="w-4 h-4" />
              Áp dụng 3 đội chuẩn
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Thêm đơn vị
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#7A1216]">
              {editing ? 'Chỉnh sửa đơn vị' : 'Thêm đơn vị / tổ mới'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tên đơn vị / tổ công tác *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Trạng thái
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EntityStatus)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
              >
                <option value="active">Hoạt động</option>
                <option value="inactive">Tạm ẩn</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Mô tả nhiệm vụ</label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#7A1216] text-white rounded-lg hover:bg-[#93171C] disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu đơn vị'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Tên đơn vị / tổ</th>
                <th className="py-3 px-4 font-medium">Mô tả</th>
                <th className="py-3 px-4 font-medium text-right">Cán bộ</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Chưa có đơn vị nào. Nhấn &ldquo;Thêm đơn vị&rdquo; để bắt đầu.
                  </td>
                </tr>
              ) : (
                departments.map((d) => {
                  const count = personnel.filter((p) => p.departmentId === d.id).length;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-medium text-[#7A1216]">{d.name}</td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-md">{d.description || '—'}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {count}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {d.status === 'active' ? 'Hoạt động' : 'Tạm ẩn'}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(d)}
                          className="p-1.5 text-slate-500 hover:text-[#7A1216]"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          className="p-1.5 text-slate-500 hover:text-rose-700 ml-1"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa đơn vị"
        description={`Bạn có chắc muốn xóa đơn vị "${deleteTarget?.name}"? Các hồ sơ cán bộ thuộc đơn vị này sẽ cần gán lại đơn vị khác.`}
        confirmLabel="Xóa đơn vị"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmSyncStandard}
        title="Áp dụng danh sách 3 đội công tác chuẩn"
        description="Hệ thống sẽ thiết lập danh sách gồm đúng 3 đội: Đội 1, Đội 2, Đội 3; tự động chuyển các hồ sơ cán bộ và đánh giá đang gắn với đơn vị cũ sang 3 đội này, sau đó xóa các đơn vị cũ."
        confirmLabel="Xác nhận chuẩn hóa"
        loading={saving}
        onConfirm={handleSyncStandard}
        onCancel={() => setConfirmSyncStandard(false)}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Personnel Management Tab (Admin full CRUD; Data Entry view + avatar upload)
// -----------------------------------------------------------------------------
export function PersonnelTab({
  actor,
  departments,
  personnel,
  onRefresh,
}: {
  actor: UserProfile;
  departments: Department[];
  personnel: Personnel[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const isAdmin = actor.role === 'admin';
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Personnel | null>(null);
  const [fullName, setFullName] = useState('');
  const [rank, setRank] = useState('');
  const [position, setPosition] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [status, setStatus] = useState<EntityStatus>('active');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Personnel | null>(null);

  const deptMap = new Map(departments.map((d) => [d.id, d.name]));

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setRank('');
    setPosition('');
    setDepartmentId(departments[0]?.id || '');
    setAvatarUrl('');
    setStatus('active');
    setShowForm(true);
  };

  const openEdit = (p: Personnel) => {
    setEditing(p);
    setFullName(p.fullName);
    setRank(p.rank);
    setPosition(p.position);
    setDepartmentId(p.departmentId);
    setAvatarUrl(p.avatarUrl);
    setStatus(p.status);
    setShowForm(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageAsset(file, 'portraits');
      setAvatarUrl(url);
      showToast('Đã tải ảnh chân dung lên Firebase Storage.', 'success');
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Không thể tải ảnh lên Storage. Vui lòng kiểm tra Firebase Storage đã bật hoặc dán đường dẫn ảnh.',
        'error',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!isAdmin && editing) {
        await updatePersonnelAvatar(actor, editing.id, editing.fullName, avatarUrl);
        showToast('Đã cập nhật ảnh chân dung cán bộ.', 'success');
        setShowForm(false);
        await onRefresh();
        return;
      }
      const parsed = personnelSchema.safeParse({
        fullName,
        rank,
        position,
        departmentId,
        avatarUrl,
        status,
      });
      if (!parsed.success) {
        showToast(parsed.error.issues[0]?.message || 'Dữ liệu cán bộ không hợp lệ.', 'error');
        setSaving(false);
        return;
      }
      await savePersonnel(actor, { id: editing?.id, ...parsed.data });
      showToast(editing ? 'Đã cập nhật hồ sơ cán bộ.' : 'Đã thêm cán bộ mới.', 'success');
      setShowForm(false);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removePersonnel(actor, deleteTarget);
      showToast('Đã xóa hồ sơ cán bộ.', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = personnel.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.rank.toLowerCase().includes(q) ||
      p.position.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Danh sách cán bộ, chiến sĩ
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? 'Chỉ lưu thông tin tuyên dương công khai, không lưu dữ liệu nhạy cảm cá nhân.'
              : 'Xem danh sách cán bộ và cập nhật ảnh chân dung khi cần thiết.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            disabled={departments.length === 0}
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg self-start disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Thêm cán bộ
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#7A1216]">
              {!isAdmin
                ? `Cập nhật ảnh chân dung: ${editing?.fullName}`
                : editing
                  ? 'Chỉnh sửa hồ sơ cán bộ'
                  : 'Thêm hồ sơ cán bộ mới'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Cấp bậc</label>
                <input
                  type="text"
                  maxLength={80}
                  value={rank}
                  onChange={(e) => setRank(e.target.value)}
                  placeholder="Ví dụ: Thiếu tá, Đại úy..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Chức vụ</label>
                <input
                  type="text"
                  maxLength={120}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Ví dụ: Đội trưởng, Cán bộ kỹ thuật..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Đội công tác *
                </label>
                <select
                  required
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Trạng thái
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EntityStatus)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="active">Đang công tác</option>
                  <option value="inactive">Tạm ẩn</option>
                </select>
              </div>
            </div>
          )}

          {/* Avatar section */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-2 w-24">
              <OfficerPortrait src={avatarUrl} fullName={fullName || 'CB'} />
            </div>
            <div className="md:col-span-10 space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Ảnh chân dung (tải lên JPG/PNG/WebP tối đa 2MB, hoặc chọn mẫu/nhập URL)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Đang tải ảnh...' : 'Tải ảnh từ máy tính'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="Hoặc dán đường dẫn ảnh https://..."
                  className="flex-1 min-w-[220px] px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Chọn nhanh ảnh mẫu có sẵn:</span>
                {PORTRAIT_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                      avatarUrl === preset.url
                        ? 'border-[#C99A2E] bg-[#FBF5E4] text-[#7A1216]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-4 py-2 text-sm font-medium bg-[#7A1216] text-white rounded-lg hover:bg-[#93171C] disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
            </button>
          </div>
        </form>
      )}

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm cán bộ..."
          className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216]"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Cán bộ</th>
                <th className="py-3 px-4 font-medium">Cấp bậc / Chức vụ</th>
                <th className="py-3 px-4 font-medium">Đơn vị</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Chưa có hồ sơ cán bộ phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-11 rounded overflow-hidden shrink-0">
                          <OfficerPortrait
                            src={p.avatarUrl}
                            fullName={p.fullName}
                            aspectClass="w-full h-full"
                          />
                        </div>
                        <span className="font-medium text-[#7A1216]">{p.fullName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {[p.rank, p.position].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {deptMap.get(p.departmentId) || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {p.status === 'active' ? 'Đang công tác' : 'Tạm ẩn'}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 text-slate-500 hover:text-[#7A1216]"
                        title={isAdmin ? 'Chỉnh sửa' : 'Cập nhật ảnh'}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 text-slate-500 hover:text-rose-700 ml-1"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa cán bộ"
        description={`Bạn có chắc chắn muốn xóa hồ sơ của đồng chí "${deleteTarget?.fullName}"?`}
        confirmLabel="Xóa hồ sơ"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. KPI Criteria Management Tab (Admin only)
// -----------------------------------------------------------------------------
export function KpiCriteriaTab({
  actor,
  criteria,
  onRefresh,
}: {
  actor: UserProfile;
  criteria: KpiCriterion[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<KpiCriterion | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxScore, setMaxScore] = useState('20');
  const [weight, setWeight] = useState('1');
  const [order, setOrder] = useState('1');
  const [status, setStatus] = useState<EntityStatus>('active');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KpiCriterion | null>(null);

  const activeWeightedTotal = criteria
    .filter((c) => c.status === 'active')
    .reduce((s, c) => s + c.maxScore * c.weight, 0);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setMaxScore('20');
    setWeight('1');
    setOrder(String(criteria.length + 1));
    setStatus('active');
    setShowForm(true);
  };

  const openEdit = (item: KpiCriterion) => {
    setEditing(item);
    setName(item.name);
    setDescription(item.description);
    setMaxScore(String(item.maxScore));
    setWeight(String(item.weight));
    setOrder(String(item.order));
    setStatus(item.status);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = kpiCriterionSchema.safeParse({
      name,
      description,
      maxScore,
      weight,
      order,
      status,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Thông tin tiêu chí không hợp lệ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveKpiCriterion(actor, { id: editing?.id, ...parsed.data });
      showToast(editing ? 'Đã cập nhật tiêu chí KPI.' : 'Đã thêm tiêu chí KPI.', 'success');
      setShowForm(false);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeKpiCriterion(actor, deleteTarget);
      showToast('Đã xóa tiêu chí KPI.', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Cấu hình bộ tiêu chí KPI
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng điểm quy đổi tối đa hiện tại:{' '}
            <strong className="font-mono text-[#9A6B16] tabular-nums">
              {activeWeightedTotal} điểm
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg self-start"
        >
          <Plus className="w-4 h-4" />
          Thêm tiêu chí
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#7A1216]">
              {editing ? 'Chỉnh sửa tiêu chí KPI' : 'Thêm tiêu chí KPI mới'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tên tiêu chí *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Điểm tối đa *
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="1000"
                required
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Trọng số *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                required
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Thứ tự</label>
              <input
                type="number"
                min="0"
                max="1000"
                required
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Trạng thái
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EntityStatus)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="active">Đang áp dụng</option>
                <option value="inactive">Tạm ngừng</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Mô tả</label>
              <input
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#7A1216] text-white rounded-lg hover:bg-[#93171C] disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu tiêu chí'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">TT</th>
                <th className="py-3 px-4 font-medium">Tên tiêu chí</th>
                <th className="py-3 px-4 font-medium text-right">Điểm tối đa</th>
                <th className="py-3 px-4 font-medium text-right">Trọng số</th>
                <th className="py-3 px-4 font-medium text-right">Quy đổi</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {criteria.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Chưa có tiêu chí KPI nào.
                  </td>
                </tr>
              ) : (
                criteria.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono text-slate-500 tabular-nums">{c.order}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#7A1216]">{c.name}</p>
                      {c.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.maxScore}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">×{c.weight}</td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#9A6B16] tabular-nums">
                      {c.maxScore * c.weight}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {c.status === 'active' ? 'Đang áp dụng' : 'Tạm ngừng'}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 text-slate-500 hover:text-[#7A1216]"
                        title="Chỉnh sửa"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        className="p-1.5 text-slate-500 hover:text-rose-700 ml-1"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa tiêu chí KPI"
        description={`Bạn có chắc chắn muốn xóa tiêu chí "${deleteTarget?.name}"?`}
        confirmLabel="Xóa tiêu chí"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
