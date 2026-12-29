import { useMemo, useState, type ChangeEvent } from 'react';
import { Pencil, Plus, Send, Save, Trash2, Upload, X } from 'lucide-react';
import {
  formatMonthYear,
  formatPercent,
  formatScore,
  STATUS_LABELS,
  STATUS_STYLES,
} from '../../lib/format';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  deleteEvaluation,
  saveMonthlyEvaluation,
  uploadImageAsset,
} from '../../lib/firestoreService';
import {
  buildScoreItemsFromCriteria,
  calculateKpiTotals,
  resolveClassification,
} from '../../lib/kpi';
import { generateSafeId } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ConfirmDialog';
import type {
  AchievementItem,
  Department,
  EvaluationStatus,
  KpiCriterion,
  KpiScoreItem,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
  UserProfile,
} from '../../types/models';

interface EvaluationEntryTabProps {
  actor: UserProfile;
  settings: SystemSettings;
  departments: Department[];
  personnel: Personnel[];
  kpiCriteria: KpiCriterion[];
  evaluations: MonthlyEvaluation[];
  onRefresh: () => Promise<void>;
}

export function EvaluationEntryTab({
  actor,
  settings,
  departments,
  personnel,
  kpiCriteria,
  evaluations,
  onRefresh,
}: EvaluationEntryTabProps) {
  const { showToast } = useToast();
  const isAdmin = actor.role === 'admin';
  const activeCriteria = useMemo(
    () => kpiCriteria.filter((c) => c.status === 'active').sort((a, b) => a.order - b.order),
    [kpiCriteria],
  );
  const activePersonnel = useMemo(
    () => personnel.filter((p) => p.status === 'active'),
    [personnel],
  );

  const [filterMonth, setFilterMonth] = useState(settings.currentPublishedMonth);
  const [filterYear, setFilterYear] = useState(settings.currentPublishedYear);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEval, setEditingEval] = useState<MonthlyEvaluation | null>(null);
  const [month, setMonth] = useState(settings.currentPublishedMonth);
  const [year, setYear] = useState(settings.currentPublishedYear);
  const [personnelId, setPersonnelId] = useState('');
  const [scores, setScores] = useState<KpiScoreItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [isExcellence, setIsExcellence] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MonthlyEvaluation | null>(null);

  const personMap = useMemo(() => new Map(personnel.map((p) => [p.id, p])), [personnel]);
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);

  const totals = calculateKpiTotals(scores);
  const autoClassification = resolveClassification(
    totals.totalScore,
    totals.maxTotalScore,
    settings.classificationBands,
  );

  const openNew = () => {
    setEditingEval(null);
    setMonth(filterMonth);
    setYear(filterYear);
    setPersonnelId(activePersonnel[0]?.id || '');
    setScores(buildScoreItemsFromCriteria(activeCriteria));
    setAchievements([
      {
        id: generateSafeId('ach'),
        title: '',
        description: '',
        date: `${filterYear}-${String(filterMonth).padStart(2, '0')}-15`,
        result: '',
        role: '',
        evidenceUrl: '',
      },
    ]);
    setIsExcellence(false);
    setReviewNote('');
    setEditorOpen(true);
  };

  const openEdit = (ev: MonthlyEvaluation) => {
    setEditingEval(ev);
    setMonth(ev.month);
    setYear(ev.year);
    setPersonnelId(ev.personnelId);
    setScores(
      activeCriteria.length > 0
        ? buildScoreItemsFromCriteria(activeCriteria, ev.kpiScores)
        : ev.kpiScores,
    );
    setAchievements(
      ev.achievements.length > 0
        ? ev.achievements.map((a) => ({ ...a }))
        : [],
    );
    setIsExcellence(ev.isExcellence);
    setReviewNote(ev.reviewNote || '');
    setEditorOpen(true);
  };

  const handleScoreChange = (idx: number, raw: string) => {
    const val = raw === '' ? 0 : Number(raw);
    setScores((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const clamped = Number.isFinite(val) ? Math.max(0, Math.min(val, item.maxScore)) : 0;
        return { ...item, score: clamped };
      }),
    );
  };

  const addAchievement = () => {
    setAchievements((prev) => [
      ...prev,
      {
        id: generateSafeId('ach'),
        title: '',
        description: '',
        date: `${year}-${String(month).padStart(2, '0')}-15`,
        result: '',
        role: '',
        evidenceUrl: '',
      },
    ]);
  };

  const updateAchievement = (idx: number, patch: Partial<AchievementItem>) => {
    setAchievements((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const removeAchievement = (idx: number) => {
    setAchievements((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUploadEvidence = async (idx: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const folderId = editingEval?.id || `temp_${Date.now()}`;
      const url = await uploadImageAsset(file, `evidence/${folderId}`);
      updateAchievement(idx, { evidenceUrl: url });
      showToast('Đã tải ảnh minh chứng lên Storage.', 'success');
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Không thể tải ảnh minh chứng. Vui lòng kiểm tra Firebase Storage hoặc dán URL.',
        'error',
      );
    } finally {
      setUploadingIdx(null);
      e.target.value = '';
    }
  };

  const handleSave = async (targetStatus: EvaluationStatus) => {
    const person = personMap.get(personnelId);
    if (!person) {
      showToast('Vui lòng chọn cán bộ cần đánh giá.', 'error');
      return;
    }
    if (scores.length === 0) {
      showToast('Chưa có bộ tiêu chí KPI đang áp dụng.', 'error');
      return;
    }

    const validAchievements = achievements
      .filter((a) => a.title.trim().length > 0)
      .map((a) => ({
        id: a.id || generateSafeId('ach'),
        title: a.title.trim().slice(0, 180),
        description: a.description.trim().slice(0, 1000),
        date: a.date || `${year}-${String(month).padStart(2, '0')}-01`,
        result: a.result.trim().slice(0, 400),
        role: a.role.trim().slice(0, 200),
        evidenceUrl: a.evidenceUrl?.trim().slice(0, 600) || '',
      }));

    if (targetStatus === 'SUBMITTED' && validAchievements.length === 0) {
      showToast('Vui lòng nhập ít nhất 1 thành tích nổi bật trước khi gửi duyệt.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveMonthlyEvaluation(
        actor,
        {
          id: editingEval?.id,
          personnelId: person.id,
          departmentId: person.departmentId,
          month,
          year,
          kpiScores: scores,
          totalScore: totals.totalScore,
          maxTotalScore: totals.maxTotalScore,
          classification: autoClassification,
          isExcellence,
          achievements: validAchievements,
          status: targetStatus,
          reviewNote,
        },
        person.fullName,
      );
      showToast(
        targetStatus === 'SUBMITTED'
          ? 'Đã gửi hồ sơ cho Quản trị viên duyệt.'
          : 'Đã lưu bản nháp hồ sơ đánh giá.',
        'success',
      );
      setEditorOpen(false);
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
      const name = personMap.get(deleteTarget.personnelId)?.fullName || deleteTarget.personnelId;
      await deleteEvaluation(actor, deleteTarget, name);
      showToast('Đã xóa hồ sơ đánh giá.', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (error) {
      showToast(formatFriendlyFirebaseError(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const visibleEvaluations = useMemo(() => {
    return evaluations.filter((ev) => ev.month === filterMonth && ev.year === filterYear);
  }, [evaluations, filterMonth, filterYear]);

  const canEditEval = (ev: MonthlyEvaluation) => {
    if (isAdmin) return true;
    return (
      ev.submittedBy === actor.uid &&
      (ev.status === 'DRAFT' || ev.status === 'REJECTED')
    );
  };

  const canDeleteEval = (ev: MonthlyEvaluation) => {
    if (isAdmin) return true;
    return ev.submittedBy === actor.uid && ev.status === 'DRAFT';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Nhập thành tích tháng
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cập nhật điểm KPI theo từng tiêu chí, thành tích nổi bật và gửi duyệt theo quy trình
          </p>
        </div>

        <button
          type="button"
          disabled={activePersonnel.length === 0 || activeCriteria.length === 0}
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#7A1216] hover:bg-[#93171C] text-white text-sm font-medium rounded-lg self-start disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Tạo hồ sơ đánh giá
        </button>
      </div>

      {/* Period Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Kỳ đánh giá:</span>
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(Number(e.target.value))}
          className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>
              Tháng {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(Number(e.target.value))}
          className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
        >
          {[2024, 2025, 2026, 2027, 2028].map((y) => (
            <option key={y} value={y}>
              Năm {y}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 ml-auto tabular-nums">
          {visibleEvaluations.length} hồ sơ trong {formatMonthYear(filterMonth, filterYear)}
        </span>
      </div>

      {/* Editor Panel */}
      {editorOpen && (
        <div className="bg-white rounded-xl border border-[#C99A2E] p-6 space-y-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#7A1216]">
                {editingEval ? 'Cập nhật hồ sơ đánh giá' : 'Tạo hồ sơ đánh giá tháng mới'}
              </h2>
              {editingEval?.reviewNote && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-1.5 mt-2">
                  Ghi chú thẩm định: {editingEval.reviewNote}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Cán bộ được đánh giá *
              </label>
              <select
                disabled={Boolean(editingEval)}
                value={personnelId}
                onChange={(e) => setPersonnelId(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50"
              >
                {activePersonnel.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} — {p.rank || 'Cán bộ'} ({deptMap.get(p.departmentId)?.name || '—'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tháng</label>
              <select
                disabled={Boolean(editingEval)}
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Năm</label>
              <input
                type="number"
                disabled={Boolean(editingEval)}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                min={2020}
                max={2100}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* KPI Criteria Inputs */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#7A1216]">Điểm đánh giá KPI</h3>
              <div className="text-sm text-slate-700 tabular-nums">
                Tổng điểm:{' '}
                <strong className="font-mono text-[#7A1216]">
                  {formatScore(totals.totalScore)}/{formatScore(totals.maxTotalScore)}
                </strong>{' '}
                ({formatPercent(totals.completionPercent)}) · Xếp loại gợi ý:{' '}
                <strong className="text-[#9A6B16]">{autoClassification}</strong>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {scores.map((s, idx) => (
                <div
                  key={s.criterionId}
                  className="p-3.5 bg-white grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                >
                  <div className="sm:col-span-6">
                    <p className="text-sm font-medium text-[#7A1216]">{s.criterionName}</p>
                    <p className="text-xs text-slate-500">
                      Tối đa {s.maxScore} điểm · Trọng số ×{s.weight}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max={s.maxScore}
                      value={s.score}
                      onChange={(e) => handleScoreChange(idx, e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono text-right tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      maxLength={300}
                      value={s.note || ''}
                      onChange={(e) =>
                        setScores((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, note: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Ghi chú ngắn (tùy chọn)..."
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2.5 pt-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isExcellence}
                onChange={(e) => setIsExcellence(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-[#7A1216] focus:ring-[#7A1216]"
              />
              <span>
                Đề xuất danh hiệu <strong>Cá nhân xuất sắc tháng</strong>{' '}
                <span className="text-xs text-slate-500">
                  (Kết quả cuối cùng do Quản trị viên thẩm định và phê duyệt, không tự động gán theo tỷ lệ 20%.)
                </span>
              </span>
            </label>
          </div>

          {/* Achievements Section */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#7A1216]">
                Thành tích nổi bật trong tháng ({achievements.length})
              </h3>
              <button
                type="button"
                onClick={addAchievement}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm thành tích
              </button>
            </div>

            {achievements.map((ach, idx) => (
              <div
                key={ach.id}
                className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#9A6B16]">
                    Thành tích #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAchievement(idx)}
                    className="text-xs text-rose-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <input
                      type="text"
                      maxLength={180}
                      value={ach.title}
                      onChange={(e) => updateAchievement(idx, { title: e.target.value })}
                      placeholder="Tên thành tích *"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <input
                    type="date"
                    value={ach.date}
                    onChange={(e) => updateAchievement(idx, { date: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  />
                </div>

                <textarea
                  rows={2}
                  maxLength={1000}
                  value={ach.description}
                  onChange={(e) => updateAchievement(idx, { description: e.target.value })}
                  placeholder="Mô tả chi tiết nội dung thực hiện..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={400}
                    value={ach.result}
                    onChange={(e) => updateAchievement(idx, { result: e.target.value })}
                    placeholder="Kết quả đạt được"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={ach.role}
                    onChange={(e) => updateAchievement(idx, { role: e.target.value })}
                    placeholder="Vai trò cá nhân (VD: Chủ trì, Tham gia chính...)"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:border-slate-400 rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingIdx === idx ? 'Đang tải...' : 'Tải ảnh minh chứng'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingIdx === idx}
                      onChange={(e) => handleUploadEvidence(idx, e)}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    maxLength={600}
                    value={ach.evidenceUrl || ''}
                    onChange={(e) => updateAchievement(idx, { evidenceUrl: e.target.value })}
                    placeholder="Hoặc URL ảnh minh chứng (https://...)"
                    className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditorOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg text-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('DRAFT')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 text-[#7A1216] rounded-lg disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              Lưu bản nháp
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('SUBMITTED')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#7A1216] hover:bg-[#93171C] text-white rounded-lg disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              Gửi duyệt
            </button>
          </div>
        </div>
      )}

      {/* Evaluations Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Cán bộ</th>
                <th className="py-3 px-4 font-medium">Đơn vị</th>
                <th className="py-3 px-4 font-medium text-right">Điểm KPI</th>
                <th className="py-3 px-4 font-medium">Đề xuất</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-6 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleEvaluations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Chưa có hồ sơ đánh giá nào trong {formatMonthYear(filterMonth, filterYear)}.
                  </td>
                </tr>
              ) : (
                visibleEvaluations.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#7A1216]">
                        {personMap.get(ev.personnelId)?.fullName || ev.personnelId}
                      </p>
                      <p className="text-xs text-slate-500">
                        {ev.achievements.length} thành tích
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {deptMap.get(ev.departmentId)?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#7A1216] tabular-nums">
                      {formatScore(ev.totalScore)}/{formatScore(ev.maxTotalScore)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {ev.isExcellence ? 'Xuất sắc' : ev.classification}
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
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      {canEditEval(ev) && (
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          className="p-1.5 text-slate-500 hover:text-[#7A1216]"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteEval(ev) && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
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
        title="Xác nhận xóa hồ sơ đánh giá"
        description="Hồ sơ sau khi xóa không thể khôi phục. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Xóa hồ sơ"
        danger
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
