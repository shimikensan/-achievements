import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Search, Star } from 'lucide-react';
import { formatMonthYear, formatScore } from '../../lib/format';
import { OfficerPortrait } from '../OfficerPortrait';
import type { Department, MonthlyEvaluation, Personnel } from '../../types/models';

interface MonthLookupViewProps {
  departments: Department[];
  personnel: Personnel[];
  publishedEvaluations: MonthlyEvaluation[];
  onSelectEvaluation: (evaluationId: string) => void;
}

export function MonthLookupView({
  departments,
  personnel,
  publishedEvaluations,
  onSelectEvaluation,
}: MonthLookupViewProps) {
  const periods = useMemo(() => {
    const seen = new Map<string, { month: number; year: number; count: number }>();
    for (const ev of publishedEvaluations) {
      const key = `${ev.year}-${String(ev.month).padStart(2, '0')}`;
      const existing = seen.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        seen.set(key, { month: ev.month, year: ev.year, count: 1 });
      }
    }
    return Array.from(seen.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, val]) => ({ key, ...val }));
  }, [publishedEvaluations]);

  const [selectedKey, setSelectedKey] = useState<string>('all');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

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

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return publishedEvaluations.filter((ev) => {
      const key = `${ev.year}-${String(ev.month).padStart(2, '0')}`;
      if (selectedKey !== 'all' && key !== selectedKey) return false;
      if (selectedDeptId !== 'all' && ev.departmentId !== selectedDeptId) return false;
      if (!q) return true;
      const p = personMap.get(ev.personnelId);
      return (p?.fullName || '').toLowerCase().includes(q);
    });
  }, [publishedEvaluations, selectedKey, selectedDeptId, searchTerm, personMap]);

  return (
    <div className="min-h-screen bg-[#FAF7F5] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-6 border-b border-slate-200 mb-8">
          <p className="text-xs font-medium text-[#9A6B16] tracking-wide mb-1.5">
            Kho lưu trữ tuyên dương chính thức
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#7A1216]">
            Tra cứu theo tháng
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl">
            Tổng hợp toàn bộ các đợt công bố cá nhân xuất sắc đã được phê duyệt. Chọn kỳ tháng/năm hoặc lọc theo đơn vị công tác.
          </p>
        </div>

        {/* Period chips + filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedKey('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                selectedKey === 'all'
                  ? 'bg-[#7A1216] text-white border-[#7A1216]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#7A1216]'
              }`}
            >
              Tất cả các kỳ ({publishedEvaluations.length})
            </button>
            {periods.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setSelectedKey(p.key)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  selectedKey === p.key
                    ? 'bg-[#7A1216] text-white border-[#7A1216]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#7A1216]'
                }`}
              >
                {formatMonthYear(p.month, p.year)} ({p.count})
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-100">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo họ và tên cán bộ..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#7A1216] focus:bg-white"
              />
            </div>
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              aria-label="Lọc theo đơn vị"
              className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#7A1216] focus:bg-white"
            >
              <option value="all">Tất cả đơn vị / tổ công tác</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Results Table */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Calendar className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <p className="text-base font-medium text-[#7A1216]">Không có hồ sơ phù hợp</p>
            <p className="text-sm text-slate-500 mt-1">
              Chưa có dữ liệu công bố nào khớp với điều kiện tra cứu hiện tại.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Cán bộ</th>
                    <th className="py-3 px-4 font-medium">Đơn vị / Tổ công tác</th>
                    <th className="py-3 px-4 font-medium">Kỳ tuyên dương</th>
                    <th className="py-3 px-4 font-medium text-right">Điểm KPI</th>
                    <th className="py-3 px-4 font-medium text-right">Thành tích</th>
                    <th className="py-3 px-5 font-medium text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((ev) => {
                    const person = personMap.get(ev.personnelId);
                    const dept = deptMap.get(ev.departmentId);
                    return (
                      <tr
                        key={ev.id}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        onClick={() => onSelectEvaluation(ev.id)}
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-12 rounded overflow-hidden shrink-0">
                              <OfficerPortrait
                                src={person?.avatarUrl}
                                fullName={person?.fullName || 'CB'}
                                aspectClass="w-full h-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#7A1216] truncate flex items-center gap-1.5">
                                {person?.fullName || 'Cán bộ'}
                                {ev.isExcellence && (
                                  <Star className="w-3.5 h-3.5 text-[#E5C158] fill-[#E5C158] shrink-0" />
                                )}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {[person?.rank, person?.position].filter(Boolean).join(' · ') || '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">{dept?.name || '—'}</td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap tabular-nums">
                          {formatMonthYear(ev.month, ev.year)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#7A1216] tabular-nums whitespace-nowrap">
                          {formatScore(ev.totalScore)}/{formatScore(ev.maxTotalScore)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                          {ev.achievements.length}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6B16]">
                            Xem
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
