import { useMemo, useState } from 'react';
import { Check, EyeOff, Globe, RotateCcw, Star } from 'lucide-react';
import {
  formatMonthYear,
  formatScore,
  STATUS_LABELS,
  STATUS_STYLES,
} from '../../lib/format';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  saveSystemSettings,
  transitionEvaluationStatus,
} from '../../lib/firestoreService';
import { useToast } from '../../context/ToastContext';
import type {
  Department,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
  UserProfile,
} from '../../types/models';

// -----------------------------------------------------------------------------
// Review Queue Tab (Admin only)
// -----------------------------------------------------------------------------
export function ReviewTab({
  actor,
  departments,
  personnel,
  evaluations,
  onRefresh,
}: {
  actor: UserProfile;
  departments: Department[];
  personnel: Personnel[];
  evaluations: MonthlyEvaluation[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [excellenceChoice, setExcellenceChoice] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const personMap = useMemo(() => new Map(personnel.map((p) => [p.id, p])), [personnel]);
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);

  const queue = useMemo(
    () => evaluations.filter((ev) => ev.status === 'SUBMITTED'),
    [evaluations],
  );

  const handleDecision = async (ev: MonthlyEvaluation, next: 'APPROVED' | 'REJECTED') => {
    const note = (notes[ev.id] || '').trim();
    if (next === 'REJECTED' && !note) {
      showToast('Vui lòng nhập lý do/yêu cầu chỉnh sửa khi từ chối hồ sơ.', 'error');
      return;
    }
    setBusyId(ev.id);
    try {
      const personName = personMap.get(ev.personnelId)?.fullName || ev.personnelId;
      const isEx =
        ev.id in excellenceChoice ? excellenceChoice[ev.id] : ev.isExcellence;
      await transitionEvaluationStatus(actor, ev, next, personName, {
        reviewNote: note,
        isExcellence: isEx,
      });
      showToast(
        next === 'APPROVED'
          ? `Đã phê duyệt hồ sơ của ${personName}.`
          : `Đã trả hồ sơ của ${personName} về để chỉnh sửa.`,
        'success',
      );
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
          Duyệt thành tích
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kiểm tra điểm KPI, thành tích và xác nhận danh hiệu trước khi chuyển sang bước công bố.
        </p>
      </div>

      {queue.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Check className="w-9 h-9 text-emerald-600 mx-auto mb-3" />
          <p className="font-medium text-[#7A1216]">Không có hồ sơ đang chờ duyệt</p>
          <p className="text-sm text-slate-500 mt-1">
            Toàn bộ hồ sơ gửi lên đã được thẩm định.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((ev) => {
            const person = personMap.get(ev.personnelId);
            const dept = deptMap.get(ev.departmentId);
            const checked =
              ev.id in excellenceChoice ? excellenceChoice[ev.id] : ev.isExcellence;
            return (
              <div
                key={ev.id}
                className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">
                      {formatMonthYear(ev.month, ev.year)} · {dept?.name || '—'}
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-[#7A1216] mt-0.5">
                      {person?.fullName || ev.personnelId}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {[person?.rank, person?.position].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
                      {formatScore(ev.totalScore)}/{formatScore(ev.maxTotalScore)}
                    </p>
                    <p className="text-xs text-[#9A6B16] font-medium">{ev.classification}</p>
                  </div>
                </div>

                {/* KPI summary row */}
                {ev.kpiScores.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {ev.kpiScores.map((s) => (
                      <div
                        key={s.criterionId}
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 rounded border border-slate-100"
                      >
                        <span className="text-slate-700 truncate">{s.criterionName}</span>
                        <span className="font-mono font-semibold text-[#7A1216] tabular-nums shrink-0">
                          {formatScore(s.score)}/{s.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Achievements preview */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500">
                    Thành tích đính kèm ({ev.achievements.length}):
                  </p>
                  {ev.achievements.map((a, i) => (
                    <div key={a.id || i} className="text-sm text-slate-700 bg-slate-50/80 border border-slate-100 rounded-lg p-3">
                      <p className="font-medium text-[#7A1216]">{a.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{a.description}</p>
                      {a.result && (
                        <p className="text-xs text-[#9A6B16] mt-0.5">Kết quả: {a.result}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-sm text-[#7A1216] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setExcellenceChoice((prev) => ({
                          ...prev,
                          [ev.id]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-300"
                    />
                    <Star className="w-4 h-4 text-[#E5C158] fill-[#E5C158]" />
                    <span>Công nhận Cá nhân xuất sắc</span>
                  </label>

                  <input
                    type="text"
                    maxLength={600}
                    value={notes[ev.id] || ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [ev.id]: e.target.value }))
                    }
                    placeholder="Ghi chú thẩm định / lý do yêu cầu chỉnh sửa..."
                    className="flex-1 px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() => handleDecision(ev, 'REJECTED')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg disabled:opacity-60"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Trả về sửa
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() => handleDecision(ev, 'APPROVED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#7A1216] hover:bg-[#93171C] rounded-lg disabled:opacity-60"
                    >
                      <Check className="w-4 h-4 text-[#E5C158]" />
                      Phê duyệt
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Publish Manager Tab (Admin only)
// -----------------------------------------------------------------------------
export function PublishTab({
  actor,
  settings,
  departments,
  personnel,
  evaluations,
  onRefresh,
}: {
  actor: UserProfile;
  settings: SystemSettings;
  departments: Department[];
  personnel: Personnel[];
  evaluations: MonthlyEvaluation[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [month, setMonth] = useState(settings.currentPublishedMonth);
  const [year, setYear] = useState(settings.currentPublishedYear);
  const [busy, setBusy] = useState(false);

  const personMap = useMemo(() => new Map(personnel.map((p) => [p.id, p])), [personnel]);
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);

  const rows = useMemo(
    () =>
      evaluations.filter(
        (ev) =>
          ev.month === month &&
          ev.year === year &&
          (ev.status === 'APPROVED' || ev.status === 'PUBLISHED'),
      ),
    [evaluations, month, year],
  );

  const approvedCount = rows.filter((r) => r.status === 'APPROVED').length;
  const publishedCount = rows.filter((r) => r.status === 'PUBLISHED').length;

  const isFeaturedPeriod =
    settings.currentPublishedMonth === month && settings.currentPublishedYear === year;

  const handleToggle = async (ev: MonthlyEvaluation, next: 'PUBLISHED' | 'APPROVED') => {
    setBusy(true);
    try {
      const name = personMap.get(ev.personnelId)?.fullName || ev.personnelId;
      await transitionEvaluationStatus(actor, ev, next, name);
      showToast(
        next === 'PUBLISHED'
          ? `Đã công bố hồ sơ của ${name}.`
          : `Đã ẩn/thu hồi công bố hồ sơ của ${name}.`,
        'success',
      );
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishAll = async () => {
    const toPublish = rows.filter((r) => r.status === 'APPROVED');
    if (toPublish.length === 0) return;
    setBusy(true);
    try {
      for (const ev of toPublish) {
        const name = personMap.get(ev.personnelId)?.fullName || ev.personnelId;
        await transitionEvaluationStatus(actor, ev, 'PUBLISHED', name);
      }
      showToast(
        `Đã công bố ${toPublish.length} hồ sơ cho ${formatMonthYear(month, year)}.`,
        'success',
      );
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSetFeaturedPeriod = async () => {
    setBusy(true);
    try {
      await saveSystemSettings(actor, {
        organizationName: settings.organizationName,
        applicationName: settings.applicationName,
        slogan: settings.slogan,
        aboutSummary: settings.aboutSummary,
        excellenceThreshold: settings.excellenceThreshold,
        monthlyExcellenceRatio: settings.monthlyExcellenceRatio,
        totalUnitHeadcount: settings.totalUnitHeadcount,
        classificationBands: settings.classificationBands,
        currentPublishedMonth: month,
        currentPublishedYear: year,
      });
      showToast(
        `Đã đặt ${formatMonthYear(month, year)} làm kỳ hiển thị mặc định trên trang chủ.`,
        'success',
      );
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Công bố kết quả
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chỉ hồ sơ có trạng thái <strong>Đã công bố</strong> mới hiển thị trên trang chủ công khai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isFeaturedPeriod && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSetFeaturedPeriod}
              className="px-3.5 py-2 text-xs font-medium border border-[#C99A2E] text-[#9A6B16] hover:bg-[#FBF5E4] rounded-lg"
            >
              Đặt làm kỳ hiển thị trang chủ
            </button>
          )}
          {approvedCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handlePublishAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#7A1216] hover:bg-[#93171C] text-white rounded-lg disabled:opacity-60"
            >
              <Globe className="w-4 h-4 text-[#E5C158]" />
              Công bố tất cả ({approvedCount})
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <select
          value={month}
          onChange={(e) => setMonth(Number(e.target.value))}
          className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>
              Tháng {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
        >
          {[2024, 2025, 2026, 2027, 2028].map((y) => (
            <option key={y} value={y}>
              Năm {y}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 ml-auto tabular-nums">
          {publishedCount} đã công bố · {approvedCount} sẵn sàng công bố
          {isFeaturedPeriod ? ' · Đang hiển thị mặc định trên trang chủ' : ''}
        </span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Cán bộ</th>
                <th className="py-3 px-4 font-medium">Đơn vị</th>
                <th className="py-3 px-4 font-medium text-right">Điểm KPI</th>
                <th className="py-3 px-4 font-medium">Danh hiệu</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Chưa có hồ sơ đã duyệt hoặc đã công bố trong {formatMonthYear(month, year)}.
                  </td>
                </tr>
              ) : (
                rows.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-medium text-[#7A1216]">
                      {personMap.get(ev.personnelId)?.fullName || ev.personnelId}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {deptMap.get(ev.departmentId)?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#7A1216] tabular-nums">
                      {formatScore(ev.totalScore)}/{formatScore(ev.maxTotalScore)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {ev.isExcellence ? 'Cá nhân xuất sắc' : ev.classification}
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
                    <td className="py-3 px-6 text-right">
                      {ev.status === 'APPROVED' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggle(ev, 'PUBLISHED')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#7A1216] text-white rounded-lg hover:bg-[#93171C] disabled:opacity-60"
                        >
                          <Globe className="w-3.5 h-3.5 text-[#E5C158]" />
                          Công bố
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggle(ev, 'APPROVED')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-lg disabled:opacity-60"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          Thu hồi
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
    </div>
  );
}
