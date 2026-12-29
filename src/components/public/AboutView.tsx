import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { formatPercent } from '../../lib/format';
import type { KpiCriterion, SystemSettings } from '../../types/models';

interface AboutViewProps {
  settings: SystemSettings;
  kpiCriteria: KpiCriterion[];
}

export function AboutView({ settings, kpiCriteria }: AboutViewProps) {
  const totalWeightedMax = kpiCriteria.reduce(
    (sum, c) => sum + c.maxScore * c.weight,
    0,
  );

  return (
    <div className="min-h-screen bg-[#FAF7F5] py-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <section className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10">
          <p className="text-xs font-medium text-[#9A6B16] tracking-wide mb-2">
            {settings.organizationName}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#7A1216] mb-4">
            Giới thiệu hệ thống {settings.applicationName}
          </h1>
          <p className="text-base italic font-serif text-[#9A6B16] mb-6">
            “{settings.slogan}”
          </p>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
            {settings.aboutSummary}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8 pt-8 border-t border-slate-200 text-sm">
            <div>
              <p className="text-xs text-slate-400 mb-1">Quy mô đơn vị</p>
              <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
                {settings.totalUnitHeadcount} cán bộ
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Ngưỡng điểm tham chiếu Xuất sắc</p>
              <p className="font-mono text-2xl font-semibold text-[#9A6B16] tabular-nums">
                {formatPercent(settings.excellenceThreshold)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Tỷ lệ dự kiến / tháng (thống kê)</p>
              <p className="font-mono text-2xl font-semibold text-[#7A1216] tabular-nums">
                ~{formatPercent(settings.monthlyExcellenceRatio)}
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Principles */}
        <section className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10">
          <div className="flex items-center gap-2.5 mb-6">
            <ShieldCheck className="w-5 h-5 text-[#9A6B16]" />
            <h2 className="font-serif text-2xl font-semibold text-[#7A1216]">
              Quy trình bình xét và công bố minh bạch
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            {[
              {
                step: '01',
                title: 'Cập nhật hồ sơ & KPI',
                desc: 'Cán bộ được phân công nhập liệu cập nhật điểm từng tiêu chí, thành tích nổi bật và ảnh minh chứng theo từng tháng.',
              },
              {
                step: '02',
                title: 'Thẩm định & Phê duyệt',
                desc: 'Quản trị viên kiểm tra thực chất từng hồ sơ, đối chiếu kết quả và phê duyệt danh hiệu xuất sắc. Không tự động áp đặt chỉ tiêu phần trăm.',
              },
              {
                step: '03',
                title: 'Công bố chính thức',
                desc: 'Chỉ những hồ sơ đã được phê duyệt và chuyển trạng thái Công bố mới hiển thị trên trang chủ cho toàn thể đơn vị theo dõi.',
              },
            ].map((item) => (
              <div key={item.step} className="pt-4 border-t border-slate-200">
                <p className="font-mono text-xs text-[#9A6B16] font-semibold mb-2">
                  Bước {item.step}
                </p>
                <h3 className="font-semibold text-[#7A1216] mb-1.5">{item.title}</h3>
                <p className="text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Active KPI Criteria Table */}
        <section className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10">
          <h2 className="font-serif text-2xl font-semibold text-[#7A1216] mb-2">
            Bộ tiêu chí đánh giá KPI hiện hành
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            Cấu hình trực tiếp bởi Quản trị viên đơn vị · Tổng điểm quy đổi tối đa:{' '}
            <strong className="font-mono text-[#7A1216] tabular-nums">
              {totalWeightedMax || 100} điểm
            </strong>
          </p>

          {kpiCriteria.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Bộ tiêu chí KPI sẽ hiển thị sau khi Quản trị viên cấu hình trên hệ thống.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Thứ tự</th>
                    <th className="py-2.5 pr-4 font-medium">Tiêu chí</th>
                    <th className="py-2.5 px-3 font-medium text-right">Điểm tối đa</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Trọng số</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kpiCriteria.map((c, idx) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-4 font-mono text-slate-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#7A1216]">{c.name}</p>
                        {c.description && (
                          <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#7A1216] tabular-nums">
                        {c.maxScore}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-slate-600 tabular-nums">
                        ×{c.weight}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Classification Bands */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-[#7A1216] mb-3">
              Khung xếp loại tham khảo theo tỷ lệ hoàn thành KPI
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              {settings.classificationBands.map((band) => (
                <div
                  key={band.label}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#7A1216]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#9A6B16]" />
                    {band.label}
                  </span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {band.minPercent}–{band.maxPercent}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
