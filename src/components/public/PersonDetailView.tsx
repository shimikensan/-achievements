import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Calendar,
  FileText,
  Radar as RadarIcon,
  Star,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { isSafeImageUrl } from '../../lib/assets';
import {
  formatMonthYear,
  formatPercent,
  formatScore,
  formatVietnameseDate,
} from '../../lib/format';
import { OfficerPortrait } from '../OfficerPortrait';
import type { Department, MonthlyEvaluation, Personnel } from '../../types/models';

interface PersonDetailViewProps {
  evaluation: MonthlyEvaluation;
  person: Personnel | undefined;
  department: Department | undefined;
  allPublishedForPerson: MonthlyEvaluation[];
  onBack: () => void;
  onSelectEvaluation: (evaluationId: string) => void;
}

export function PersonDetailView({
  evaluation,
  person,
  department,
  allPublishedForPerson,
  onBack,
  onSelectEvaluation,
}: PersonDetailViewProps) {
  const [chartType, setChartType] = useState<'radar' | 'bar'>('radar');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const completionPct =
    evaluation.maxTotalScore > 0
      ? (evaluation.totalScore / evaluation.maxTotalScore) * 100
      : 0;

  const chartData = useMemo(() => {
    return evaluation.kpiScores.map((item) => {
      const shortName =
        item.criterionName.length > 26
          ? `${item.criterionName.slice(0, 24)}…`
          : item.criterionName;
      const pct = item.maxScore > 0 ? Math.round((item.score / item.maxScore) * 100) : 0;
      return {
        name: shortName,
        fullName: item.criterionName,
        score: item.score,
        maxScore: item.maxScore,
        weight: item.weight,
        percent: pct,
      };
    });
  }, [evaluation.kpiScores]);

  const sortedHistory = useMemo(
    () =>
      [...allPublishedForPerson].sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        return b.month - a.month;
      }),
    [allPublishedForPerson],
  );

  return (
    <div className="min-h-screen bg-[#FAF7F5] py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back button */}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#7A1216] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại danh sách tuyên dương</span>
        </button>

        {/* A. Profile Header */}
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-8">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-4 lg:col-span-4">
              <OfficerPortrait
                src={person?.avatarUrl}
                fullName={person?.fullName || 'Cán bộ'}
                aspectClass="aspect-[3/4] md:aspect-auto md:h-full md:min-h-[380px]"
              />
            </div>

            <div className="md:col-span-8 lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#9A6B16] mb-3">
                <Star className="w-4 h-4 fill-[#E5C158] text-[#E5C158]" />
                <span>
                  {evaluation.isExcellence
                    ? 'Cá nhân xuất sắc tháng'
                    : `Xếp loại: ${evaluation.classification}`}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-slate-600">
                  {formatMonthYear(evaluation.month, evaluation.year)}
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#7A1216] leading-tight mb-2">
                {person?.fullName || 'Cán bộ'}
              </h1>
              <p className="text-base text-slate-600 mb-6">
                {[person?.rank, person?.position].filter(Boolean).join(' · ') ||
                  'Cán bộ Phòng Kỹ thuật Bảo vệ'}
              </p>

              {/* Hairline definition list */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 py-5 border-y border-slate-200 text-sm mb-8">
                <div>
                  <dt className="text-xs text-slate-400 mb-1">Đơn vị / Tổ công tác</dt>
                  <dd className="font-medium text-[#7A1216]">
                    {department?.name || 'Phòng Kỹ thuật Bảo vệ'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400 mb-1">Kỳ tuyên dương</dt>
                  <dd className="font-medium text-[#7A1216]">
                    {formatMonthYear(evaluation.month, evaluation.year)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400 mb-1">Cấp bậc</dt>
                  <dd className="font-medium text-[#7A1216]">{person?.rank || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400 mb-1">Chức vụ</dt>
                  <dd className="font-medium text-[#7A1216]">{person?.position || '—'}</dd>
                </div>
              </dl>

              {/* KPI Headline Metrics */}
              <div className="mt-auto grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Điểm KPI đạt</p>
                  <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
                    {formatScore(evaluation.totalScore)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Điểm tối đa</p>
                  <p className="font-mono text-2xl font-semibold text-slate-500 tabular-nums">
                    {formatScore(evaluation.maxTotalScore)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Tỷ lệ hoàn thành</p>
                  <p className="font-mono text-2xl font-semibold text-[#9A6B16] tabular-nums">
                    {formatPercent(completionPct)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Xếp loại tháng</p>
                  <p className="text-base font-semibold text-[#7A1216] pt-1">
                    {evaluation.classification}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* B. KPI Breakdown & Chart */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 mb-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#7A1216]">
                Kết quả đánh giá KPI
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Điểm đánh giá theo bộ tiêu chí và trọng số cấu hình của đơn vị
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setChartType('radar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartType === 'radar'
                    ? 'bg-white text-[#7A1216] shadow-sm'
                    : 'text-slate-600 hover:text-[#7A1216]'
                }`}
              >
                <RadarIcon className="w-3.5 h-3.5" />
                Biểu đồ Radar
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartType === 'bar'
                    ? 'bg-white text-[#7A1216] shadow-sm'
                    : 'text-slate-600 hover:text-[#7A1216]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Biểu đồ cột
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 h-[320px]">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'radar' ? (
                    <RadarChart data={chartData} outerRadius="70%">
                      <PolarGrid stroke="#CBD5E1" />
                      <PolarAngleAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 100]}
                        tick={{ fontSize: 10, fill: '#64748B' }}
                      />
                      <Radar
                        name="Tỷ lệ đạt (%)"
                        dataKey="percent"
                        stroke="#7A1216"
                        fill="#C99A2E"
                        fillOpacity={0.38}
                        strokeWidth={2}
                      />
                      <Tooltip
                        formatter={(value) => [`${value}%`, 'Tỷ lệ hoàn thành']}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                    </RadarChart>
                  ) : (
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={130}
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <Tooltip
                        formatter={(value) => [`${value}%`, 'Tỷ lệ hoàn thành']}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="percent" fill="#7A1216" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  Chưa có dữ liệu chi tiết tiêu chí KPI.
                </div>
              )}
            </div>

            <div className="lg:col-span-7 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Tiêu chí đánh giá</th>
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Trọng số</th>
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Điểm đạt</th>
                    <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Tỷ lệ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evaluation.kpiScores.map((item) => {
                    const pct = item.maxScore > 0 ? (item.score / item.maxScore) * 100 : 0;
                    return (
                      <tr key={item.criterionId} className="hover:bg-slate-50/60">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#7A1216]">{item.criterionName}</p>
                          {item.note && (
                            <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums">
                          ×{item.weight}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#7A1216] tabular-nums whitespace-nowrap">
                          {formatScore(item.score)}
                          <span className="text-slate-400">/{formatScore(item.maxScore)}</span>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-[#9A6B16] font-medium tabular-nums">
                          {formatPercent(pct)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* C. Achievements */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 mb-8">
          <div className="flex items-center justify-between pb-5 border-b border-slate-200 mb-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#7A1216]">
                Thành tích nổi bật trong tháng
              </h2>
              <p className="text-sm text-slate-500 mt-1 tabular-nums">
                {evaluation.achievements.length} thành tích được ghi nhận
              </p>
            </div>
            <Award className="w-6 h-6 text-[#C99A2E] shrink-0" />
          </div>

          {evaluation.achievements.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Chưa có thành tích chi tiết nào được đính kèm trong kỳ này.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {evaluation.achievements.map((ach, idx) => (
                <article key={ach.id || idx} className="py-6 first:pt-0 last:pb-0">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                        <span className="font-mono font-medium text-[#9A6B16]">
                          0{idx + 1}.
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatVietnameseDate(ach.date)}
                        </span>
                        {ach.role && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Vai trò: {ach.role}</span>
                          </>
                        )}
                      </div>

                      <h3 className="text-lg font-semibold text-[#7A1216] mb-2">
                        {ach.title}
                      </h3>
                      <p className="text-sm text-slate-700 leading-relaxed max-w-3xl mb-3">
                        {ach.description}
                      </p>
                      {ach.result && (
                        <p className="text-sm text-[#7A1216]">
                          <span className="font-semibold text-[#9A6B16]">Kết quả đạt được: </span>
                          {ach.result}
                        </p>
                      )}
                    </div>

                    {ach.evidenceUrl && isSafeImageUrl(ach.evidenceUrl) && (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(ach.evidenceUrl!)}
                        className="w-full sm:w-52 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1216]"
                      >
                        <img
                          src={ach.evidenceUrl}
                          alt={`Minh chứng: ${ach.title}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* D. Commendation History */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center justify-between pb-5 border-b border-slate-200 mb-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#7A1216]">
                Lịch sử tuyên dương
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Chọn một tháng khác để xem lại điểm KPI và thành tích tương ứng
              </p>
            </div>
            <FileText className="w-5 h-5 text-slate-400 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedHistory.map((item) => {
              const isCurrent = item.id === evaluation.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectEvaluation(item.id)}
                  className={`p-4 rounded-lg border text-left transition-colors ${
                    isCurrent
                      ? 'bg-[#7A1216] border-[#7A1216] text-white'
                      : 'bg-slate-50/70 border-slate-200 hover:border-[#C99A2E] text-[#7A1216]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm">
                      {formatMonthYear(item.month, item.year)}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        isCurrent ? 'text-[#E5C158]' : 'text-[#9A6B16]'
                      }`}
                    >
                      {formatScore(item.totalScore)}/{formatScore(item.maxTotalScore)}
                    </span>
                  </div>
                  <p className={`text-xs ${isCurrent ? 'text-slate-300' : 'text-slate-500'}`}>
                    {item.classification} · {item.achievements.length} thành tích
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Lightbox for evidence image */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#4A090C]/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Đóng ảnh minh chứng"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Ảnh minh chứng phóng to"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-lg border border-white/15 object-contain"
          />
        </div>
      )}
    </div>
  );
}
