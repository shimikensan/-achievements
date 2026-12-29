import type { ClassificationBand, KpiCriterion, KpiScoreItem, SystemSettings } from '../types/models';

export const DEFAULT_CLASSIFICATION_BANDS: ClassificationBand[] = [
  { label: 'Xuất sắc', minPercent: 90, maxPercent: 100 },
  { label: 'Tốt', minPercent: 80, maxPercent: 89.99 },
  { label: 'Khá', minPercent: 65, maxPercent: 79.99 },
  { label: 'Cần cố gắng', minPercent: 0, maxPercent: 64.99 },
];

export const DEFAULT_SETTINGS_VALUES: Omit<SystemSettings, 'updatedAt'> = {
  organizationName: 'Phòng Kỹ thuật Bảo vệ',
  applicationName: 'Gương sáng Kỹ thuật Bảo vệ',
  slogan: 'Ghi nhận thành tích – Lan tỏa gương sáng – Thi đua hoàn thành xuất sắc nhiệm vụ',
  aboutSummary:
    'Hệ thống Gương sáng Kỹ thuật Bảo vệ được xây dựng nhằm ghi nhận, tôn vinh kịp thời các cán bộ, chiến sĩ hoàn thành xuất sắc nhiệm vụ chuyên môn, có sáng kiến cải tiến kỹ thuật và chấp hành nghiêm điều lệnh, kỷ luật trong từng tháng. Mọi số liệu được thẩm định, phê duyệt chặt chẽ trước khi công bố chính thức.',
  excellenceThreshold: 90,
  monthlyExcellenceRatio: 20,
  currentPublishedMonth: new Date().getMonth() + 1,
  currentPublishedYear: new Date().getFullYear(),
  totalUnitHeadcount: 112,
  classificationBands: DEFAULT_CLASSIFICATION_BANDS,
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function buildScoreItemsFromCriteria(
  criteria: KpiCriterion[],
  existingScores?: KpiScoreItem[],
): KpiScoreItem[] {
  const existingMap = new Map<string, KpiScoreItem>();
  (existingScores || []).forEach((s) => existingMap.set(s.criterionId, s));

  return [...criteria]
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const prev = existingMap.get(c.id);
      const rawScore = prev ? Number(prev.score) : 0;
      const clamped = Number.isFinite(rawScore) ? Math.min(Math.max(rawScore, 0), c.maxScore) : 0;
      return {
        criterionId: c.id,
        criterionName: c.name,
        score: round2(clamped),
        maxScore: Number(c.maxScore),
        weight: Number(c.weight),
        note: prev?.note ? prev.note.slice(0, 300) : '',
      };
    });
}

export function calculateKpiTotals(items: KpiScoreItem[]): {
  totalScore: number;
  maxTotalScore: number;
  completionPercent: number;
} {
  let total = 0;
  let maxTotal = 0;

  for (const item of items) {
    const score = Number.isFinite(item.score) ? Math.max(0, Math.min(item.score, item.maxScore)) : 0;
    const maxScore = Number.isFinite(item.maxScore) && item.maxScore > 0 ? item.maxScore : 0;
    const weight = Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 1;
    total += score * weight;
    maxTotal += maxScore * weight;
  }

  const totalScore = round2(total);
  const maxTotalScore = round2(maxTotal > 0 ? maxTotal : 100);
  const completionPercent = maxTotalScore > 0 ? round2((totalScore / maxTotalScore) * 100) : 0;

  return { totalScore, maxTotalScore, completionPercent };
}

export function resolveClassification(
  totalScore: number,
  maxTotalScore: number,
  bands: ClassificationBand[] = DEFAULT_CLASSIFICATION_BANDS,
): string {
  if (!maxTotalScore || maxTotalScore <= 0) return 'Chưa xếp loại';
  const pct = (totalScore / maxTotalScore) * 100;
  const sorted = [...(bands.length > 0 ? bands : DEFAULT_CLASSIFICATION_BANDS)].sort(
    (a, b) => b.minPercent - a.minPercent,
  );
  for (const band of sorted) {
    if (pct >= band.minPercent) {
      return band.label;
    }
  }
  return sorted[sorted.length - 1]?.label || 'Cần cố gắng';
}
