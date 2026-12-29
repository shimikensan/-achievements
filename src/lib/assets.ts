export const HERO_BANNER_URL = '/src/assets/images/hero_crimson_gold_1798512564940.jpg';

export interface PortraitPreset {
  label: string;
  url: string;
}

export const PORTRAIT_PRESETS: PortraitPreset[] = [
  {
    label: 'Chân dung nam 1',
    url: '/src/assets/images/officer_portrait_1_1798511612826.jpg',
  },
  {
    label: 'Chân dung nữ 1',
    url: '/src/assets/images/officer_portrait_2_1798511613263.jpg',
  },
  {
    label: 'Chân dung nam 2',
    url: '/src/assets/images/officer_portrait_3_1798511613474.jpg',
  },
  {
    label: 'Chân dung nam 3',
    url: '/src/assets/images/officer_portrait_4_1798511613897.jpg',
  },
  {
    label: 'Chân dung nữ 2',
    url: '/src/assets/images/officer_portrait_5_1798511614143.jpg',
  },
];

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
