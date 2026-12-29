import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Pause,
  Play,
  ScrollText,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { isSafeImageUrl } from '../../lib/assets';
import {
  COMMENDATION_AWARD_LABELS,
  COMMENDATION_TARGET_LABELS,
  formatVietnameseDate,
} from '../../lib/format';
import type { Commendation, CommendationTargetType } from '../../types/models';

interface CommendationStageProps {
  items: Commendation[];
  onOpenAdmin?: () => void;
}

type FilterKey = 'all' | CommendationTargetType;

export function CommendationStage({ items, onOpenAdmin }: CommendationStageProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [lightboxItem, setLightboxItem] = useState<Commendation | null>(null);

  const collectiveCount = useMemo(
    () => items.filter((item) => item.targetType === 'collective').length,
    [items],
  );
  const individualCount = useMemo(
    () => items.filter((item) => item.targetType === 'individual').length,
    [items],
  );

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.targetType === filter);
  }, [items, filter]);

  const safeIndex =
    filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : 0;
  const activeItem = filteredItems[safeIndex] ?? null;

  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  useEffect(() => {
    if (!autoplay || filteredItems.length <= 1 || lightboxItem) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoplay, filteredItems.length, lightboxItem]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxItem]);

  const goPrev = () => {
    if (filteredItems.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
  };

  const goNext = () => {
    if (filteredItems.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % filteredItems.length);
  };

  if (items.length === 0) {
    return (
      <section
        id="san-khau-bang-khen"
        className="relative bg-gradient-to-b from-[#3A070A] via-[#4A090C] to-[#2C0507] border-y border-[#C99A2E]/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-2xl border border-[#C99A2E]/30 bg-[#2C0507]/70 px-6 py-8 sm:px-8">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#C99A2E]/15 border border-[#C99A2E]/40 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6 text-[#E5C158]" />
              </div>
              <div>
                <p className="text-xs font-medium tracking-wider uppercase text-[#E5C158] mb-1">
                  Bảng vàng khen thưởng · Tập thể &amp; Cá nhân
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                  Sân khấu vinh danh Bằng khen, Giấy khen &amp; Quyết định khen thưởng
                </h2>
                <p className="text-sm text-amber-100/75 mt-1.5 max-w-2xl">
                  Chưa có mục khen thưởng nào được công bố. Quản trị viên có thể bổ sung bằng văn bản hoặc hình ảnh bằng khen, giấy khen, ảnh quyết định khen thưởng trong trang quản trị.
                </p>
              </div>
            </div>
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C158] hover:bg-[#C99A2E] text-[#4A090C] text-sm font-semibold transition-colors"
              >
                <Award className="w-4 h-4" />
                <span>Cập nhật khen thưởng</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const activeHasImage = activeItem ? isSafeImageUrl(activeItem.imageUrl) : false;
  const effectiveMode: 'both' | 'text' | 'image' = activeItem
    ? activeItem.displayMode === 'image' && activeHasImage
      ? 'image'
      : activeItem.displayMode === 'both' && activeHasImage
        ? 'both'
        : 'text'
    : 'text';

  return (
    <section
      id="san-khau-bang-khen"
      className="relative bg-gradient-to-b from-[#3A070A] via-[#4A090C] to-[#280406] border-y border-[#C99A2E]/35 overflow-hidden"
    >
      {/* Subtle architectural corner lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5C158]/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#E5C158]/50 to-transparent"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {/* Section Header + Filter Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8 pb-6 border-b border-[#C99A2E]/25">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-[#E5C158] mb-2">
              <Award className="w-4 h-4" />
              <span>Bảng vàng khen thưởng · Tập thể &amp; Cá nhân</span>
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white leading-tight">
              Sân khấu vinh danh Bằng khen, Giấy khen &amp; Quyết định khen thưởng
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Lọc khen thưởng theo đối tượng"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#280406]/80 border border-[#C99A2E]/30 self-start lg:self-auto"
          >
            {(
              [
                { key: 'all', label: `Tất cả (${items.length})` },
                { key: 'collective', label: `Tập thể (${collectiveCount})` },
                { key: 'individual', label: `Cá nhân (${individualCount})` },
              ] as const
            ).map((tab) => {
              const isSelected = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[#E5C158] text-[#4A090C] font-semibold'
                      : 'text-amber-100/80 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtered Empty State */}
        {!activeItem ? (
          <div className="rounded-2xl border border-[#C99A2E]/25 bg-[#280406]/60 p-10 text-center">
            <ScrollText className="w-8 h-8 text-[#E5C158] mx-auto mb-3" />
            <p className="text-sm text-amber-100/85">
              Chưa có mục khen thưởng nào thuộc nhóm{' '}
              <strong className="text-[#E5C158]">
                {filter === 'collective' ? 'Tập thể' : 'Cá nhân'}
              </strong>
              .
            </p>
          </div>
        ) : (
          <>
            {/* Spotlight Stage */}
            <div className="relative rounded-2xl border-2 border-[#C99A2E]/55 bg-[#240406] shadow-2xl overflow-hidden">
              {/* Inner gold hairline frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-xl border border-[#E5C158]/20 z-10"
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeItem.id}-${effectiveMode}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-0 p-5 sm:p-8 lg:p-10"
                >
                  {effectiveMode === 'image' && (
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => setLightboxItem(activeItem)}
                        className="group relative w-full max-w-4xl rounded-xl border-2 border-[#C99A2E]/70 bg-[#FBF5E4] p-2 sm:p-3 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158]"
                        aria-label="Phóng to ảnh bằng khen, giấy khen hoặc quyết định"
                      >
                        <img
                          src={activeItem.imageUrl}
                          alt={`${COMMENDATION_AWARD_LABELS[activeItem.awardType]} - ${activeItem.recipientName}`}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[520px] object-contain mx-auto rounded-lg"
                        />
                        <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4A090C]/90 text-[#FBF5E4] text-xs font-medium border border-[#E5C158]/40 opacity-90 group-hover:opacity-100 transition-opacity">
                          <Maximize2 className="w-3.5 h-3.5 text-[#E5C158]" />
                          Phóng to xem rõ
                        </span>
                      </button>

                      <div className="mt-5 text-center max-w-3xl">
                        <p className="inline-flex items-center gap-2 text-xs font-medium text-[#E5C158] uppercase tracking-wider mb-1.5">
                          {activeItem.targetType === 'collective' ? (
                            <Building2 className="w-3.5 h-3.5" />
                          ) : (
                            <User className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {COMMENDATION_TARGET_LABELS[activeItem.targetType]} ·{' '}
                            {COMMENDATION_AWARD_LABELS[activeItem.awardType]}
                          </span>
                        </p>
                        <h3 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                          {activeItem.recipientName}
                        </h3>
                        <p className="text-sm sm:text-base text-amber-100/90 mt-1">
                          {activeItem.title}
                        </p>
                        {(activeItem.decisionNumber || activeItem.issuedDate) && (
                          <p className="text-xs text-amber-200/70 mt-2">
                            {[
                              activeItem.decisionNumber && `Số: ${activeItem.decisionNumber}`,
                              activeItem.issuedBy,
                              activeItem.issuedDate &&
                                `Ngày ${formatVietnameseDate(activeItem.issuedDate)}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {effectiveMode === 'text' && (
                    <div className="relative max-w-4xl mx-auto rounded-xl bg-[#FBF5E4] border-2 border-[#C99A2E] px-6 py-8 sm:px-12 sm:py-12 text-center shadow-inner">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-2.5 rounded-lg border border-[#7A1216]/25"
                      />
                      <div className="relative">
                        <div className="w-14 h-14 mx-auto rounded-full bg-[#7A1216] border-2 border-[#C99A2E] flex items-center justify-center mb-4">
                          <Award className="w-7 h-7 text-[#E5C158]" />
                        </div>

                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A6B16] mb-2">
                          {COMMENDATION_AWARD_LABELS[activeItem.awardType]} ·{' '}
                          {COMMENDATION_TARGET_LABELS[activeItem.targetType]}
                        </p>

                        <h3 className="font-serif text-2xl sm:text-4xl font-semibold text-[#7A1216] leading-tight">
                          {activeItem.recipientName}
                        </h3>

                        {activeItem.recipientUnit && (
                          <p className="text-sm font-medium text-[#7A1216]/75 mt-1.5">
                            {activeItem.recipientUnit}
                          </p>
                        )}

                        <div className="w-24 h-0.5 bg-[#C99A2E] mx-auto my-5" />

                        <p className="font-serif text-lg sm:text-2xl font-medium text-[#4A090C] mb-3">
                          {activeItem.title}
                        </p>

                        {activeItem.content && (
                          <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-2xl mx-auto whitespace-pre-line">
                            {activeItem.content}
                          </p>
                        )}

                        {(activeItem.decisionNumber ||
                          activeItem.issuedBy ||
                          activeItem.issuedDate) && (
                          <div className="mt-7 pt-5 border-t border-[#C99A2E]/40 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs sm:text-sm text-[#4A090C]/85">
                            {activeItem.decisionNumber && (
                              <span className="inline-flex items-center gap-1.5">
                                <FileText className="w-4 h-4 text-[#9A6B16]" />
                                <strong className="font-medium">Số QĐ:</strong>{' '}
                                {activeItem.decisionNumber}
                              </span>
                            )}
                            {activeItem.issuedBy && (
                              <span className="inline-flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 text-[#9A6B16]" />
                                {activeItem.issuedBy}
                              </span>
                            )}
                            {activeItem.issuedDate && (
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-4 h-4 text-[#9A6B16]" />
                                {formatVietnameseDate(activeItem.issuedDate)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {effectiveMode === 'both' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                      <div className="lg:col-span-7">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(activeItem)}
                          className="group relative w-full rounded-xl border-2 border-[#C99A2E]/70 bg-[#FBF5E4] p-2 sm:p-3 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158]"
                          aria-label="Phóng to ảnh bằng khen, giấy khen hoặc quyết định"
                        >
                          <img
                            src={activeItem.imageUrl}
                            alt={`${COMMENDATION_AWARD_LABELS[activeItem.awardType]} - ${activeItem.recipientName}`}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[440px] object-contain mx-auto rounded-lg"
                          />
                          <span className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4A090C]/90 text-[#FBF5E4] text-xs font-medium border border-[#E5C158]/40 opacity-90 group-hover:opacity-100 transition-opacity">
                            <Maximize2 className="w-3.5 h-3.5 text-[#E5C158]" />
                            Phóng to
                          </span>
                        </button>
                      </div>

                      <div className="lg:col-span-5 text-left flex flex-col justify-center">
                        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E5C158] mb-2">
                          {activeItem.targetType === 'collective' ? (
                            <Building2 className="w-4 h-4" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                          <span>
                            {COMMENDATION_TARGET_LABELS[activeItem.targetType]} ·{' '}
                            {COMMENDATION_AWARD_LABELS[activeItem.awardType]}
                          </span>
                        </p>

                        <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-white leading-snug">
                          {activeItem.recipientName}
                        </h3>

                        {activeItem.recipientUnit && (
                          <p className="text-sm text-amber-200/80 mt-1">
                            {activeItem.recipientUnit}
                          </p>
                        )}

                        <div className="w-16 h-0.5 bg-[#C99A2E] my-4" />

                        <p className="font-serif text-lg sm:text-xl font-medium text-[#FBF5E4] leading-snug mb-3">
                          {activeItem.title}
                        </p>

                        {activeItem.content && (
                          <p className="text-sm text-amber-100/85 leading-relaxed whitespace-pre-line mb-5">
                            {activeItem.content}
                          </p>
                        )}

                        <dl className="space-y-2 pt-4 border-t border-[#C99A2E]/25 text-xs sm:text-sm text-amber-100/85">
                          {activeItem.decisionNumber && (
                            <div className="flex items-start gap-2">
                              <FileText className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                              <div>
                                <dt className="inline text-amber-200/70">Số quyết định: </dt>
                                <dd className="inline font-medium text-white">
                                  {activeItem.decisionNumber}
                                </dd>
                              </div>
                            </div>
                          )}
                          {activeItem.issuedBy && (
                            <div className="flex items-start gap-2">
                              <ShieldCheck className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                              <div>
                                <dt className="inline text-amber-200/70">Cấp khen thưởng: </dt>
                                <dd className="inline font-medium text-white">
                                  {activeItem.issuedBy}
                                </dd>
                              </div>
                            </div>
                          )}
                          {activeItem.issuedDate && (
                            <div className="flex items-start gap-2">
                              <Calendar className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                              <div>
                                <dt className="inline text-amber-200/70">Ngày ký: </dt>
                                <dd className="inline font-medium text-white">
                                  {formatVietnameseDate(activeItem.issuedDate)}
                                </dd>
                              </div>
                            </div>
                          )}
                        </dl>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Compact Single-Row Control Bar */}
            <div className="mt-5 flex items-center justify-center">
              <div className="inline-flex flex-nowrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#240406] border border-[#C99A2E]/40">
                <button
                  type="button"
                  disabled={filteredItems.length <= 1}
                  onClick={goPrev}
                  aria-label="Mục khen thưởng trước"
                  className="w-7 h-7 rounded-lg flex items-center justify-center border border-[#C99A2E]/35 text-amber-100 hover:bg-[#7A1216] disabled:opacity-35 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs text-[#E5C158] tabular-nums px-1.5 whitespace-nowrap">
                  {String(safeIndex + 1).padStart(2, '0')} /{' '}
                  {String(filteredItems.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={filteredItems.length <= 1}
                  onClick={goNext}
                  aria-label="Mục khen thưởng tiếp theo"
                  className="w-7 h-7 rounded-lg flex items-center justify-center border border-[#C99A2E]/35 text-amber-100 hover:bg-[#7A1216] disabled:opacity-35 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                {filteredItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setAutoplay((prev) => !prev)}
                    aria-label={autoplay ? 'Tạm dừng tự chạy' : 'Tiếp tục tự chạy'}
                    className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#E5C158] text-[#4A090C] hover:bg-[#C99A2E] transition-colors"
                  >
                    {autoplay ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                {activeHasImage && effectiveMode !== 'text' && (
                  <button
                    type="button"
                    onClick={() => setLightboxItem(activeItem)}
                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#7A1216] hover:bg-[#93171C] text-white text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    <Maximize2 className="w-3 h-3 text-[#E5C158]" />
                    <span>Phóng to</span>
                  </button>
                )}
              </div>
            </div>

            {/* Thumbnail Selector Strip */}
            {filteredItems.length > 1 && (
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {filteredItems.map((item, idx) => {
                  const selected = idx === safeIndex;
                  const hasThumb = isSafeImageUrl(item.imageUrl) && item.displayMode !== 'text';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`group text-left rounded-xl p-2.5 border transition-colors flex items-center gap-2.5 ${
                        selected
                          ? 'bg-[#7A1216] border-[#E5C158] text-white'
                          : 'bg-[#280406]/80 border-[#C99A2E]/25 text-amber-100/80 hover:border-[#C99A2E]/60 hover:bg-[#4A090C]'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#FBF5E4] border border-[#C99A2E]/50 flex items-center justify-center shrink-0">
                        {hasThumb ? (
                          <img
                            src={item.imageUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Award className="w-5 h-5 text-[#7A1216]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[10px] font-medium uppercase tracking-wide truncate ${
                            selected ? 'text-[#E5C158]' : 'text-amber-200/65'
                          }`}
                        >
                          {COMMENDATION_TARGET_LABELS[item.targetType]} ·{' '}
                          {COMMENDATION_AWARD_LABELS[item.awardType]}
                        </p>
                        <p className="text-xs font-semibold truncate text-white mt-0.5">
                          {item.recipientName}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxItem && isSafeImageUrl(lightboxItem.imageUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem phóng to bằng khen, giấy khen, quyết định khen thưởng"
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-center p-4 sm:p-6"
          onClick={() => setLightboxItem(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label="Đóng xem phóng to"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="max-w-5xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxItem.imageUrl}
              alt={`${COMMENDATION_AWARD_LABELS[lightboxItem.awardType]} - ${lightboxItem.recipientName}`}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto max-w-full object-contain rounded-lg border-2 border-[#C99A2E]/70 bg-[#FBF5E4]"
            />
            <div className="text-center max-w-3xl">
              <p className="text-xs font-medium uppercase tracking-wider text-[#E5C158]">
                {COMMENDATION_TARGET_LABELS[lightboxItem.targetType]} ·{' '}
                {COMMENDATION_AWARD_LABELS[lightboxItem.awardType]}
              </p>
              <p className="font-serif text-lg font-semibold text-white mt-0.5">
                {lightboxItem.recipientName} — {lightboxItem.title}
              </p>
              {(lightboxItem.decisionNumber || lightboxItem.issuedDate) && (
                <p className="text-xs text-slate-300 mt-1">
                  {[
                    lightboxItem.decisionNumber && `Số: ${lightboxItem.decisionNumber}`,
                    lightboxItem.issuedBy,
                    lightboxItem.issuedDate &&
                      `Ngày ${formatVietnameseDate(lightboxItem.issuedDate)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
