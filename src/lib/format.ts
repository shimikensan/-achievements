import type { Timestamp } from 'firebase/firestore';
import type { EvaluationStatus } from '../types/models';

export function formatMonthYear(month: number, year: number): string {
  const mm = String(month).padStart(2, '0');
  return `Tháng ${mm}/${year}`;
}

export function formatVietnameseDate(dateStr?: string | null): string {
  if (!dateStr) return 'Chưa cập nhật';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('vi-VN');
}

export function formatTimestampVi(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const d = ts.toDate();
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

export function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CB';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export const STATUS_LABELS: Record<EvaluationStatus, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã phê duyệt',
  PUBLISHED: 'Đã công bố',
  REJECTED: 'Cần chỉnh sửa',
};

export const STATUS_STYLES: Record<EvaluationStatus, string> = {
  DRAFT: 'text-slate-600 bg-slate-100 border-slate-200',
  SUBMITTED: 'text-amber-800 bg-amber-50 border-amber-200',
  APPROVED: 'text-sky-800 bg-sky-50 border-sky-200',
  PUBLISHED: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  REJECTED: 'text-rose-800 bg-rose-50 border-rose-200',
};

export const COMMENDATION_TARGET_LABELS = {
  collective: 'Tập thể',
  individual: 'Cá nhân',
} as const;

export const COMMENDATION_AWARD_LABELS = {
  bang_khen: 'Bằng khen',
  giay_khen: 'Giấy khen',
  quyet_dinh: 'Quyết định khen thưởng',
  khac: 'Hình thức khen thưởng khác',
} as const;

export const COMMENDATION_DISPLAY_MODE_LABELS = {
  both: 'Cả chữ và hình ảnh',
  text: 'Chỉ hiển thị chữ',
  image: 'Chỉ hiển thị hình ảnh',
} as const;

