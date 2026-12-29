import { useEffect, useState, type FormEvent } from 'react';
import { Download, Plus, Trash2, Shield, Database } from 'lucide-react';
import { formatTimestampVi } from '../../lib/format';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  exportDatabaseBackup,
  removeInvite,
  saveInvite,
  saveSystemSettings,
  seedInitialUnitData,
  updateUserAccount,
} from '../../lib/firestoreService';
import { inviteSchema, settingsSchema } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ConfirmDialog';
import type {
  AccountStatus,
  AuditLog,
  ClassificationBand,
  Department,
  SystemSettings,
  UserInvite,
  UserProfile,
  UserRole,
} from '../../types/models';

// -----------------------------------------------------------------------------
// 1. Users & Pre-authorized Invites Tab (Admin only)
// -----------------------------------------------------------------------------
export function UsersTab({
  actor,
  departments,
  users,
  invites,
  onRefresh,
}: {
  actor: UserProfile;
  departments: Department[];
  users: UserProfile[];
  invites: UserInvite[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('data_entry');
  const [departmentId, setDepartmentId] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteInviteTarget, setDeleteInviteTarget] = useState<UserInvite | null>(null);

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = inviteSchema.safeParse({
      displayName,
      email,
      role,
      status: 'active',
      departmentId,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Thông tin tài khoản không hợp lệ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveInvite(actor, parsed.data);
      showToast('Đã ủy quyền tài khoản. Cán bộ có thể đăng nhập bằng đúng email Google này.', 'success');
      setDisplayName('');
      setEmail('');
      setRole('data_entry');
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUser = async (
    target: UserProfile,
    nextRole: UserRole,
    nextStatus: AccountStatus,
  ) => {
    if (target.uid === actor.uid && nextStatus === 'disabled') {
      showToast('Không thể tự khóa tài khoản quản trị đang đăng nhập.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateUserAccount(actor, target, {
        displayName: target.displayName,
        role: nextRole,
        status: nextStatus,
        departmentId: target.departmentId,
      });
      showToast(`Đã cập nhật quyền/trạng thái của ${target.email}.`, 'success');
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInvite = async () => {
    if (!deleteInviteTarget) return;
    setSaving(true);
    try {
      await removeInvite(actor, deleteInviteTarget);
      showToast('Đã thu hồi email ủy quyền.', 'success');
      setDeleteInviteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
          Quản lý tài khoản & phân quyền
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Không lưu mật khẩu dạng văn bản. Tài khoản xác thực qua Google và kiểm soát quyền bằng Firestore Security Rules.
        </p>
      </div>

      {/* Add pre-authorized invite */}
      <form
        onSubmit={handleCreateInvite}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-base font-semibold text-[#7A1216]">
          <Shield className="w-4 h-4 text-[#9A6B16]" />
          <span>Ủy quyền tài khoản người nhập liệu / quản trị mới</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <input
            type="text"
            required
            maxLength={120}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Họ và tên cán bộ *"
            className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
          <input
            type="email"
            required
            maxLength={180}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Google *"
            className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          >
            <option value="data_entry">Người nhập liệu (DATA_ENTRY)</option>
            <option value="admin">Quản trị viên (ADMIN)</option>
          </select>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          >
            <option value="">Toàn đơn vị (tùy chọn)</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            Thêm tài khoản ủy quyền
          </button>
        </div>
      </form>

      {/* Active Users */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#7A1216]">
            Tài khoản đã đăng nhập ({users.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Họ và tên</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Vai trò</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-6 font-medium text-[#7A1216]">
                    {u.displayName}
                    {u.uid === actor.uid && (
                      <span className="ml-2 text-xs text-[#9A6B16]">(Bạn)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{u.email}</td>
                  <td className="py-3 px-4">
                    <select
                      disabled={saving || u.uid === actor.uid}
                      value={u.role}
                      onChange={(e) =>
                        handleUpdateUser(u, e.target.value as UserRole, u.status)
                      }
                      className="px-2.5 py-1 border border-slate-200 rounded text-xs disabled:bg-slate-50"
                    >
                      <option value="admin">Quản trị viên</option>
                      <option value="data_entry">Người nhập liệu</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      disabled={saving || u.uid === actor.uid}
                      value={u.status}
                      onChange={(e) =>
                        handleUpdateUser(u, u.role, e.target.value as AccountStatus)
                      }
                      className="px-2.5 py-1 border border-slate-200 rounded text-xs disabled:bg-slate-50"
                    >
                      <option value="active">Hoạt động</option>
                      <option value="disabled">Đã khóa</option>
                    </select>
                  </td>
                  <td className="py-3 px-6 text-right text-xs text-slate-500 tabular-nums">
                    {formatTimestampVi(u.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invites List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#7A1216]">
            Danh sách email đã ủy quyền ({invites.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Họ và tên</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Vai trò cấp</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thu hồi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invites.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Chưa có email ủy quyền bổ sung nào.
                  </td>
                </tr>
              ) : (
                invites.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 px-6 font-medium text-[#7A1216]">{inv.displayName}</td>
                    <td className="py-3 px-4 text-slate-600">{inv.email}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {inv.role === 'admin' ? 'Quản trị viên' : 'Người nhập liệu'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {inv.status === 'active' ? 'Hoạt động' : 'Vô hiệu'}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteInviteTarget(inv)}
                        className="p-1.5 text-slate-500 hover:text-rose-700"
                        title="Thu hồi ủy quyền"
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
        open={Boolean(deleteInviteTarget)}
        title="Thu hồi ủy quyền email"
        description={`Bạn có chắc muốn thu hồi quyền đăng nhập lần đầu của email "${deleteInviteTarget?.email}"?`}
        confirmLabel="Thu hồi"
        danger
        loading={saving}
        onConfirm={handleDeleteInvite}
        onCancel={() => setDeleteInviteTarget(null)}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Audit Logs Tab (Admin only)
// -----------------------------------------------------------------------------
export function AuditLogsTab({ logs }: { logs: AuditLog[] }) {
  const [filterText, setFilterText] = useState('');
  const filtered = logs.filter((l) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      l.description.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.userDisplayName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
          Nhật ký hoạt động
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Lịch sử bất biến ghi nhận mọi thao tác thêm, sửa, xóa, duyệt và công bố dữ liệu.
        </p>
      </div>

      <input
        type="text"
        value={filterText}
        onChange={(e) => setFilterText(e.target.value)}
        placeholder="Lọc theo người thực hiện, hành động hoặc nội dung..."
        className="w-full max-w-md px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm"
      />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Thời gian</th>
                <th className="py-3 px-4 font-medium">Người thực hiện</th>
                <th className="py-3 px-4 font-medium">Thao tác</th>
                <th className="py-3 px-6 font-medium">Mô tả chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    Chưa có nhật ký hoạt động nào.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-6 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatTimestampVi(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#7A1216] whitespace-nowrap">
                      {log.userDisplayName || log.userId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#9A6B16] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-6 text-slate-700">{log.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. System Settings & Backup Tab (Admin only)
// -----------------------------------------------------------------------------
export function SettingsTab({
  actor,
  settings,
  onRefresh,
}: {
  actor: UserProfile;
  settings: SystemSettings;
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    organizationName: settings.organizationName,
    applicationName: settings.applicationName,
    slogan: settings.slogan,
    aboutSummary: settings.aboutSummary,
    excellenceThreshold: String(settings.excellenceThreshold),
    monthlyExcellenceRatio: String(settings.monthlyExcellenceRatio),
    currentPublishedMonth: String(settings.currentPublishedMonth),
    currentPublishedYear: String(settings.currentPublishedYear),
    totalUnitHeadcount: String(settings.totalUnitHeadcount),
  });
  const [bands, setBands] = useState<ClassificationBand[]>(
    settings.classificationBands.map((b) => ({ ...b })),
  );
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setForm({
      organizationName: settings.organizationName,
      applicationName: settings.applicationName,
      slogan: settings.slogan,
      aboutSummary: settings.aboutSummary,
      excellenceThreshold: String(settings.excellenceThreshold),
      monthlyExcellenceRatio: String(settings.monthlyExcellenceRatio),
      currentPublishedMonth: String(settings.currentPublishedMonth),
      currentPublishedYear: String(settings.currentPublishedYear),
      totalUnitHeadcount: String(settings.totalUnitHeadcount),
    });
    setBands(settings.classificationBands.map((b) => ({ ...b })));
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = settingsSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Cấu hình không hợp lệ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveSystemSettings(actor, {
        ...parsed.data,
        classificationBands: bands,
      });
      showToast('Đã lưu cấu hình hệ thống.', 'success');
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setBackingUp(true);
    try {
      const payload = await exportDatabaseBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `guong-sang-ktbv-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Đã xuất tệp sao lưu JSON thành công.', 'success');
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialUnitData(actor);
      showToast('Đã khởi tạo lại danh mục & dữ liệu mẫu vào Firestore.', 'success');
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
          Cấu hình hệ thống
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Điều chỉnh thông tin đơn vị, kỳ công bố mặc định, khung xếp loại KPI và sao lưu dữ liệu.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Tên đơn vị</label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.organizationName}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Tên ứng dụng</label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.applicationName}
              onChange={(e) => setForm({ ...form, applicationName: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Khẩu hiệu (Slogan)</label>
          <input
            type="text"
            maxLength={300}
            value={form.slogan}
            onChange={(e) => setForm({ ...form, slogan: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Nội dung giới thiệu trang chủ / trang Giới thiệu
          </label>
          <textarea
            rows={3}
            maxLength={2000}
            value={form.aboutSummary}
            onChange={(e) => setForm({ ...form, aboutSummary: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tổng quân số đơn vị
            </label>
            <input
              type="number"
              min="0"
              value={form.totalUnitHeadcount}
              onChange={(e) => setForm({ ...form, totalUnitHeadcount: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Ngưỡng Xuất sắc (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.excellenceThreshold}
              onChange={(e) => setForm({ ...form, excellenceThreshold: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tỷ lệ dự kiến (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.monthlyExcellenceRatio}
              onChange={(e) => setForm({ ...form, monthlyExcellenceRatio: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tháng công bố
            </label>
            <input
              type="number"
              min="1"
              max="12"
              value={form.currentPublishedMonth}
              onChange={(e) => setForm({ ...form, currentPublishedMonth: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Năm công bố
            </label>
            <input
              type="number"
              min="2020"
              max="2100"
              value={form.currentPublishedYear}
              onChange={(e) => setForm({ ...form, currentPublishedYear: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <h3 className="text-sm font-semibold text-[#7A1216]">
            Khung xếp loại KPI (% hoàn thành)
          </h3>
          <div className="space-y-2">
            {bands.map((b, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-3 items-center">
                <input
                  type="text"
                  value={b.label}
                  onChange={(e) =>
                    setBands((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item,
                      ),
                    )
                  }
                  className="col-span-6 px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={b.minPercent}
                  onChange={(e) =>
                    setBands((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, minPercent: Number(e.target.value) } : item,
                      ),
                    )
                  }
                  className="col-span-3 px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono"
                />
                <input
                  type="number"
                  step="0.01"
                  value={b.maxPercent}
                  onChange={(e) =>
                    setBands((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, maxPercent: Number(e.target.value) } : item,
                      ),
                    )
                  }
                  className="col-span-3 px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg disabled:opacity-60"
          >
            {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
          </button>
        </div>
      </form>

      {/* Backup & Initial Data Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#7A1216]">Sao lưu dữ liệu (JSON)</h2>
          <p className="text-sm text-slate-600">
            Xuất toàn bộ cấu hình, đơn vị, cán bộ, bộ tiêu chí KPI và kết quả đánh giá thành tệp JSON để lưu trữ dự phòng.
          </p>
          <button
            type="button"
            disabled={backingUp}
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#7A1216] rounded-lg"
          >
            <Download className="w-4 h-4" />
            {backingUp ? 'Đang xuất tệp...' : 'Tải bản sao lưu JSON'}
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#7A1216]">Khởi tạo dữ liệu mẫu</h2>
          <p className="text-sm text-slate-600">
            Ghi bộ dữ liệu mẫu ban đầu (4 đội/tổ, 5 tiêu chí KPI chuẩn, 6 cán bộ và đợt đánh giá mẫu) vào Firestore.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FBF5E4] border border-[#C99A2E] hover:bg-[#C99A2E]/20 text-sm font-medium text-[#7A1216] rounded-lg"
          >
            <Database className="w-4 h-4 text-[#9A6B16]" />
            {seeding ? 'Đang khởi tạo...' : 'Khởi tạo dữ liệu mẫu'}
          </button>
        </div>
      </div>
    </div>
  );
}
