import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Star,
  Award,
  AlertCircle,
} from 'lucide-react';
import { HERO_BANNER_URL } from '../../lib/assets';
import { formatMonthYear, formatPercent, formatScore } from '../../lib/format';
import { OfficerPortrait } from '../OfficerPortrait';
import { HonorCarousel3D } from './HonorCarousel3D';
import { CommendationStage } from './CommendationStage';
import type {
  Commendation,
  Department,
  EnrichedEvaluation,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
} from '../../types/models';

interface PublicHomePageProps {
  settings: SystemSettings;
  departments: Department[];
  personnel: Personnel[];
  publishedEvaluations: MonthlyEvaluation[];
  publishedCommendations: Commendation[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectEvaluation: (evaluationId: string) => void;
  onOpenAdmin: () => void;
  scrollTarget?: 'honorees' | null;
}

const PAGE_SIZE = 8;

export function PublicHomePage({
  settings,
  departments,
  personnel,
  publishedEvaluations,
  publishedCommendations,
  loading,
  error,
  onRetry,
  onSelectEvaluation,
  onOpenAdmin,
}: PublicHomePageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'score_desc' | 'score_asc' | 'name_asc'>('score_desc');
  const [page, setPage] = useState(1);

  const deptMap = useMemo(() => {
    const map = new Map<string, Department>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const personMap = useMemo(() => {
    const map = new Map<string, Personnel>();
    personnel.forEach((p) => map.set(p.id, p));
    return map;
  }, [personnel]);

  // Determine active published period: configured period if it has records, otherwise most recent published period
  const activePeriod = useMemo(() => {
    const targetM = settings.currentPublishedMonth;
    const targetY = settings.currentPublishedYear;
    const hasTarget = publishedEvaluations.some(
      (ev) => ev.month === targetM && ev.year === targetY,
    );
    if (hasTarget || publishedEvaluations.length === 0) {
      return { month: targetM, year: targetY };
    }
    return {
      month: publishedEvaluations[0].month,
      year: publishedEvaluations[0].year,
    };
  }, [settings.currentPublishedMonth, settings.currentPublishedYear, publishedEvaluations]);

  const periodEvaluations = useMemo<EnrichedEvaluation[]>(() => {
    return publishedEvaluations
      .filter((ev) => ev.month === activePeriod.month && ev.year === activePeriod.year)
      .map((evaluation) => ({
        evaluation,
        person: personMap.get(evaluation.personnelId),
        department: deptMap.get(evaluation.departmentId),
      }));
  }, [publishedEvaluations, activePeriod, personMap, deptMap]);

  const carouselItems = useMemo<EnrichedEvaluation[]>(() => {
    return [...periodEvaluations].sort((a, b) => {
      if (b.evaluation.totalScore !== a.evaluation.totalScore) {
        return b.evaluation.totalScore - a.evaluation.totalScore;
      }
      return (a.person?.fullName || '').localeCompare(b.person?.fullName || '', 'vi');
    });
  }, [periodEvaluations]);

  const excellenceCount = useMemo(
    () => periodEvaluations.filter((e) => e.evaluation.isExcellence).length,
    [periodEvaluations],
  );

  const totalUnitOfficers =
    settings.totalUnitHeadcount > 0 ? settings.totalUnitHeadcount : personnel.length;

  const excellenceRatio =
    totalUnitOfficers > 0 ? (excellenceCount / totalUnitOfficers) * 100 : 0;

  const totalAchievementsCount = useMemo(
    () =>
      periodEvaluations.reduce(
        (sum, item) => sum + (Array.isArray(item.evaluation.achievements) ? item.evaluation.achievements.length : 0),
        0,
      ),
    [periodEvaluations],
  );

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = periodEvaluations.filter((item) => {
      if (selectedDeptId !== 'all' && item.evaluation.departmentId !== selectedDeptId) {
        return false;
      }
      if (!q) return true;
      const name = item.person?.fullName?.toLowerCase() || '';
      const rank = item.person?.rank?.toLowerCase() || '';
      const position = item.person?.position?.toLowerCase() || '';
      return name.includes(q) || rank.includes(q) || position.includes(q);
    });

    list.sort((a, b) => {
      if (sortBy === 'score_desc') {
        if (b.evaluation.totalScore !== a.evaluation.totalScore) {
          return b.evaluation.totalScore - a.evaluation.totalScore;
        }
        return (a.person?.fullName || '').localeCompare(b.person?.fullName || '', 'vi');
      }
      if (sortBy === 'score_asc') {
        if (a.evaluation.totalScore !== b.evaluation.totalScore) {
          return a.evaluation.totalScore - b.evaluation.totalScore;
        }
        return (a.person?.fullName || '').localeCompare(b.person?.fullName || '', 'vi');
      }
      return (a.person?.fullName || '').localeCompare(b.person?.fullName || '', 'vi');
    });

    return list;
  }, [periodEvaluations, searchTerm, selectedDeptId, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedList = filteredList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleFilterChange = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5]">
      {/* Ceremonial Hero Banner */}
      <section className="relative bg-[#4A090C] overflow-hidden border-b border-[#C99A2E]/25">
        <img
          src={HERO_BANNER_URL}
          alt="Không gian vinh danh Phòng Kỹ thuật Bảo vệ"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#4A090C]/95 via-[#7A1216]/82 to-[#4A090C]/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#4A090C] to-transparent"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22 lg:py-26">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl"
          >
            <p className="text-sm font-medium text-[#E5C158] tracking-wide mb-4">
              {settings.organizationName} · Tôn vinh cá nhân xuất sắc hằng tháng
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-semibold text-white leading-[1.12] tracking-tight mb-5">
              Vinh danh cá nhân xuất sắc
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl mb-7">
              {settings.slogan}
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2.5 text-sm font-medium text-white border-b border-[#C99A2E] pb-1.5">
                <Star className="w-4 h-4 text-[#E5C158] fill-[#E5C158]" />
                <span className="tabular-nums">
                  Kỳ công bố: {formatMonthYear(activePeriod.month, activePeriod.year)}
                </span>
              </div>
              <a
                href="#danh-sach-vinh-danh"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E5C158] hover:bg-[#C99A2E] text-[#7A1216] text-sm font-semibold rounded-lg transition-colors"
              >
                <span>Xem danh sách tuyên dương</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Full-width 4-Column Statistics Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-5 sm:p-6">
            <p className="text-xs sm:text-sm text-slate-500 mb-1.5">Tổng số cán bộ đơn vị</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#7A1216] tabular-nums">
              {loading ? '—' : totalUnitOfficers}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {personnel.length} hồ sơ đang lưu trên hệ thống
            </p>
          </div>
          <div className="p-5 sm:p-6 border-l border-slate-200 lg:border-l-0">
            <p className="text-xs sm:text-sm text-slate-500 mb-1.5">Cá nhân xuất sắc tháng</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#9A6B16] tabular-nums">
              {loading ? '—' : excellenceCount}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {formatMonthYear(activePeriod.month, activePeriod.year)}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs sm:text-sm text-slate-500 mb-1.5">Tỷ lệ cán bộ xuất sắc</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#7A1216] tabular-nums">
              {loading ? '—' : formatPercent(excellenceRatio)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Theo số liệu đã thẩm định & công bố
            </p>
          </div>
          <div className="p-5 sm:p-6 border-l border-slate-200 lg:border-l-0">
            <p className="text-xs sm:text-sm text-slate-500 mb-1.5">Tổng thành tích ghi nhận</p>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#7A1216] tabular-nums">
              {loading ? '—' : totalAchievementsCount}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Trong kỳ {formatMonthYear(activePeriod.month, activePeriod.year)}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive 3D Honor Slide Carousel (Three.js + GSAP) */}
      {!error && !loading && carouselItems.length > 0 && (
        <HonorCarousel3D
          items={carouselItems}
          month={activePeriod.month}
          year={activePeriod.year}
          onSelectEvaluation={onSelectEvaluation}
        />
      )}

      {/* Commendation Stage (Bằng khen, Giấy khen, Quyết định khen thưởng) */}
      {!error && !loading && (
        <CommendationStage items={publishedCommendations} onOpenAdmin={onOpenAdmin} />
      )}

      {/* Main Honorees Section */}
      <section
        id="danh-sach-vinh-danh"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
          <div>
            <p className="text-xs font-medium text-[#9A6B16] tracking-wide mb-1.5">
              Bảng vàng tuyên dương · {formatMonthYear(activePeriod.month, activePeriod.year)}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
              Cá nhân xuất sắc trong tháng
            </h2>
          </div>
          <p className="text-sm text-slate-600 tabular-nums">
            Hiển thị <span className="font-semibold text-[#7A1216]">{filteredList.length}</span> cá nhân đã công bố
          </p>
        </div>

        {/* Search, Department Filter & Sort Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleFilterChange(() => setSearchTerm(e.target.value))}
              placeholder="Tìm theo họ tên, cấp bậc, chức vụ..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7A1216] focus:ring-2 focus:ring-[#7A1216]/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedDeptId}
              onChange={(e) => handleFilterChange(() => setSelectedDeptId(e.target.value))}
              aria-label="Lọc theo đơn vị hoặc tổ công tác"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#7A1216] min-w-[210px]"
            >
              <option value="all">Tất cả đơn vị / tổ công tác</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                handleFilterChange(() =>
                  setSortBy(e.target.value as 'score_desc' | 'score_asc' | 'name_asc'),
                )
              }
              aria-label="Sắp xếp danh sách"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#7A1216]"
            >
              <option value="score_desc">Điểm KPI: Cao đến thấp</option>
              <option value="score_asc">Điểm KPI: Thấp đến cao</option>
              <option value="name_asc">Họ và tên: A – Z</option>
            </select>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-white border border-rose-200 rounded-xl p-8 text-center">
            <AlertCircle className="w-8 h-8 text-rose-700 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[#7A1216] mb-1">
              Chưa thể tải dữ liệu tuyên dương
            </h3>
            <p className="text-sm text-slate-600 mb-5 max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 bg-[#7A1216] text-white text-sm font-medium rounded-lg hover:bg-[#93171C]"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Loading State */}
        {!error && loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-[3/4] bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-slate-200 rounded w-2/3" />
                  <div className="h-5 bg-slate-200 rounded w-4/5" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!error && !loading && paginatedList.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Award className="w-10 h-10 text-[#C99A2E] mx-auto mb-4" />
            <h3 className="font-serif text-xl font-semibold text-[#7A1216] mb-2">
              {periodEvaluations.length === 0
                ? `Chưa có danh sách công bố ${formatMonthYear(activePeriod.month, activePeriod.year)}`
                : 'Không tìm thấy cá nhân phù hợp'}
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
              {periodEvaluations.length === 0
                ? 'Danh sách cá nhân xuất sắc sẽ xuất hiện tự động ngay sau khi Quản trị viên thẩm định và công bố kết quả.'
                : 'Vui lòng thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc đơn vị công tác.'}
            </p>
            {periodEvaluations.length === 0 ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#7A1216] text-white text-sm font-medium rounded-lg hover:bg-[#93171C] transition-colors"
              >
                Đăng nhập quản trị để cập nhật dữ liệu
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedDeptId('all');
                  setPage(1);
                }}
                className="px-4 py-2 border border-slate-200 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-50"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        )}

        {/* Card Grid */}
        {!error && !loading && paginatedList.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {paginatedList.map(({ evaluation, person, department }, idx) => (
                <motion.article
                  key={evaluation.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvaluation(evaluation.id)}
                    className="group w-full h-full flex flex-col text-left bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-[#C99A2E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1216]"
                  >
                    <div className="relative overflow-hidden">
                      <OfficerPortrait
                        src={person?.avatarUrl}
                        fullName={person?.fullName || 'Cán bộ'}
                        className="group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#4A090C]/80 to-transparent"
                      />
                      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FBF5E4]">
                          <Star className="w-3.5 h-3.5 text-[#E5C158] fill-[#E5C158] shrink-0" />
                          <span>
                            {evaluation.isExcellence ? 'Cá nhân xuất sắc tháng' : evaluation.classification}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col">
                      <p className="text-xs text-slate-500 mb-1 truncate">
                        {[person?.rank, department?.name].filter(Boolean).join(' · ') ||
                          'Phòng Kỹ thuật Bảo vệ'}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[#7A1216] group-hover:text-[#9A6B16] transition-colors leading-snug">
                        {person?.fullName || 'Cán bộ chưa rõ tên'}
                      </h3>
                      {person?.position && (
                        <p className="text-sm text-slate-600 mt-0.5 truncate">{person.position}</p>
                      )}

                      <div className="mt-auto pt-4 border-t border-slate-100 flex items-end justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-400">Điểm KPI tháng</p>
                          <p className="font-mono text-lg font-semibold text-[#7A1216] tabular-nums">
                            {formatScore(evaluation.totalScore)}
                            <span className="text-xs font-normal text-slate-400">
                              /{formatScore(evaluation.maxTotalScore)}
                            </span>
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6B16] group-hover:translate-x-0.5 transition-transform">
                          Xem hồ sơ
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                </motion.article>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Trước
                </button>
                <span className="px-4 py-2 text-sm text-slate-600 tabular-nums">
                  Trang <strong className="text-[#7A1216]">{safePage}</strong> / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  Sau
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
