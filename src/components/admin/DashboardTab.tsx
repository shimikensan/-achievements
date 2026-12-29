import { useMemo, useState } from 'react';
import { Database, ArrowRight, Clock, Star, Users, UserCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatMonthYear,
  formatScore,
  formatTimestampVi,
  STATUS_LABELS,
  STATUS_STYLES,
} from '../../lib/format';
import { seedInitialUnitData } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import { useToast } from '../../context/ToastContext';
import type {
  Department,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
  UserProfile,
} from '../../types/models';

interface DashboardTabProps {
  actor: UserProfile;
  settings: SystemSettings;
  departments: Department[];
  personnel: Personnel[];
  evaluations: MonthlyEvaluation[];
  usersCount: number;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: 'evaluations' | 'review' | 'publish') => void;
}

export function DashboardTab({
  actor,
  settings,
  departments,
  personnel,
  evaluations,
  usersCount,
  onRefresh,
  onNavigateTab,
}: DashboardTabProps) {
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const isAdmin = actor.role === 'admin';
  const curMonth = settings.currentPublishedMonth;
  const curYear = settings.currentPublishedYear;

  const personMap = useMemo(() => {
    const m = new Map<string, Personnel>();
    personnel.forEach((p) => m.set(p.id, p));
    return m;
  }, [personnel]);

  const deptMap = useMemo(() => {
    const m = new Map<string, Department>();
    departments.forEach((d) => m.set(d.id, d));
    return m;
  }, [departments]);

  const currentMonthExcellence = useMemo(
    () =>
      evaluations.filter(
        (ev) =>
          ev.month === curMonth &&
          ev.year === curYear &&
          ev.isExcellence &&
          (ev.status === 'PUBLISHED' || ev.status === 'APPROVED'),
      ).length,
    [evaluations, curMonth, curYear],
  );

  const pendingCount = useMemo(
    () => evaluations.filter((ev) => ev.status === 'SUBMITTED').length,
    [evaluations],
  );

  const monthlyTrendData = useMemo(() => {
    const buckets = new Map<string, { label: string; excellence: number; total: number; sortKey: string }>();
    for (const ev of evaluations) {
      const sortKey = `${ev.year}-${String(ev.month).padStart(2, '0')}`;
      const existing = buckets.get(sortKey) || {
        label: `T${ev.month}/${ev.year}`,
        excellence: 0,
        total: 0,
        sortKey,
      };
      existing.total += ev.achievements.length;
      if (ev.isExcellence && (ev.status === 'PUBLISHED' || ev.status === 'APPROVED')) {
        existing.excellence += 1;
      }
      buckets.set(sortKey, existing);
    }
    return Array.from(buckets.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-6);
  }, [evaluations]);

  const deptExcellenceData = useMemo(() => {
    return departments.map((dept) => {
      const deptPersonnelCount = personnel.filter((p) => p.departmentId === dept.id).length;
      const exCount = evaluations.filter(
        (ev) =>
          ev.departmentId === dept.id &&
          ev.month === curMonth &&
          ev.year === curYear &&
          ev.isExcellence &&
          (ev.status === 'PUBLISHED' || ev.status === 'APPROVED'),
      ).length;
      const ratio = deptPersonnelCount > 0 ? Math.round((exCount / deptPersonnelCount) * 100) : 0;
      return {
        name: dept.name.replace(/^Đội\s+/i, '').replace(/^Tổ\s+/i, ''),
        ratio,
        count: exCount,
      };
    });
  }, [departments, personnel, evaluations, curMonth, curYear]);

  const recentEvaluations = useMemo(() => {
    return [...evaluations]
      .sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0))
      .slice(0, 6);
  }, [evaluations]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialUnitData(actor);
      showToast('Đã khởi tạo dữ liệu danh mục và đợt đánh giá mẫu vào Firestore.', 'success');
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const showEmptySeedBanner = isAdmin && departments.length === 0 && personnel.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Tổng quan hệ thống
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Xin chào, <strong>{actor.displayName}</strong> · Kỳ công bố hiện tại:{' '}
            {formatMonthYear(curMonth, curYear)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab(isAdmin && pendingCount > 0 ? 'review' : 'evaluations')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg transition-colors self-start whitespace-nowrap shrink-0"
        >
          <span>
            {isAdmin && pendingCount > 0
              ? `Duyệt ${pendingCount} hồ sơ chờ`
              : 'Nhập thành tích tháng'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {showEmptySeedBanner && (
        <div className="bg-[#7A1216] text-white rounded-xl p-6 border border-[#C99A2E]/40 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-[#C99A2E]/20 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5 text-[#E5C158]" />
            </div>
            <div>
              <h2 className="font-semibold text-base text-white">
                Cơ sở dữ liệu hiện đang trống
              </h2>
              <p className="text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
                Bạn có thể tự nhập từng đơn vị, tiêu chí KPI và cán bộ — hoặc khởi tạo nhanh bộ dữ liệu mẫu ban đầu (4 đội/tổ, 5 tiêu chí KPI chuẩn, 6 hồ sơ cán bộ và kết quả công bố mẫu) trực tiếp vào Firestore.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-5 py-2.5 bg-[#E5C158] hover:bg-[#C99A2E] text-[#7A1216] text-sm font-semibold rounded-lg transition-colors shrink-0 disabled:opacity-60 whitespace-nowrap"
          >
            {seeding ? 'Đang khởi tạo...' : 'Khởi tạo dữ liệu mẫu'}
          </button>
        </div>
      )}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Tổng số cán bộ</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
            {personnel.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Quy mô đơn vị cấu hình: {settings.totalUnitHeadcount}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">
              {isAdmin ? 'Tài khoản hệ thống' : 'Hồ sơ do bạn phụ trách'}
            </span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
            {isAdmin ? usersCount : evaluations.filter((e) => e.submittedBy === actor.uid).length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {isAdmin ? 'Bao gồm tài khoản & email ủy quyền' : 'Hồ sơ đánh giá đã tạo'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Xuất sắc tháng hiện tại</span>
            <Star className="w-4 h-4 text-[#C99A2E]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#9A6B16] tabular-nums">
            {currentMonthExcellence}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {formatMonthYear(curMonth, curYear)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Hồ sơ đang chờ duyệt</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
            {pendingCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Trạng thái: Đã gửi duyệt</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-[#7A1216] mb-1">
            Thành tích ghi nhận theo tháng
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Số lượng thành tích chi tiết và cá nhân xuất sắc qua các kỳ
          </p>
          <div className="h-64">
            {monthlyTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="total"
                    name="Tổng thành tích"
                    fill="#7A1216"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="excellence"
                    name="Cá nhân xuất sắc"
                    fill="#C99A2E"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Chưa có dữ liệu thống kê theo tháng.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-[#7A1216] mb-1">
            Tỷ lệ xuất sắc theo đơn vị (%)
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Tính trên số hồ sơ cán bộ thuộc từng đội/tổ trong {formatMonthYear(curMonth, curYear)}
          </p>
          <div className="h-64">
            {deptExcellenceData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptExcellenceData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={140}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Tỷ lệ xuất sắc']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="ratio" fill="#C99A2E" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Chưa có đơn vị công tác nào được cấu hình.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Updates Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#7A1216]">Hồ sơ cập nhật gần đây</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('evaluations')}
            className="text-xs font-medium text-[#9A6B16] hover:underline"
          >
            Xem tất cả
          </button>
        </div>

        {recentEvaluations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có hồ sơ đánh giá nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2.5 px-6 font-medium">Cán bộ</th>
                  <th className="py-2.5 px-4 font-medium">Đơn vị</th>
                  <th className="py-2.5 px-4 font-medium">Kỳ</th>
                  <th className="py-2.5 px-4 font-medium text-right">Điểm KPI</th>
                  <th className="py-2.5 px-4 font-medium">Trạng thái</th>
                  <th className="py-2.5 px-6 font-medium text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEvaluations.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-medium text-[#7A1216]">
                      {personMap.get(ev.personnelId)?.fullName || ev.personnelId}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {deptMap.get(ev.departmentId)?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                      T{String(ev.month).padStart(2, '0')}/{ev.year}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#7A1216] tabular-nums">
                      {formatScore(ev.totalScore)}/{formatScore(ev.maxTotalScore)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${
                          STATUS_STYLES[ev.status]
                        }`}
                      >
                        {STATUS_LABELS[ev.status]}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-right text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatTimestampVi(ev.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
