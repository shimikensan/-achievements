import { z } from 'zod';

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function emailToInviteId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'rec';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`.slice(0, 120);
}

export const departmentSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên đơn vị/tổ công tác.').max(120, 'Tên tối đa 120 ký tự.'),
  description: z.string().trim().max(500, 'Mô tả tối đa 500 ký tự.'),
  status: z.enum(['active', 'inactive']),
});

export const personnelSchema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên cán bộ.').max(120, 'Họ tên tối đa 120 ký tự.'),
  rank: z.string().trim().max(80, 'Cấp bậc tối đa 80 ký tự.'),
  position: z.string().trim().max(120, 'Chức vụ tối đa 120 ký tự.'),
  departmentId: z.string().trim().min(1, 'Vui lòng chọn đơn vị công tác.').max(128).regex(ID_REGEX),
  avatarUrl: z.string().trim().max(600, 'Đường dẫn ảnh tối đa 600 ký tự.'),
  status: z.enum(['active', 'inactive']),
});

export const kpiCriterionSchema = z.object({
  name: z.string().trim().min(2, 'Vui lòng nhập tên tiêu chí.').max(160, 'Tên tối đa 160 ký tự.'),
  description: z.string().trim().max(500, 'Mô tả tối đa 500 ký tự.'),
  maxScore: z.coerce.number().positive('Điểm tối đa phải lớn hơn 0.').max(1000, 'Điểm tối đa không vượt quá 1000.'),
  weight: z.coerce.number().positive('Trọng số phải lớn hơn 0.').max(10, 'Trọng số không vượt quá 10.'),
  order: z.coerce.number().int().min(0).max(1000),
  status: z.enum(['active', 'inactive']),
});

export const inviteSchema = z.object({
  displayName: z.string().trim().min(2, 'Vui lòng nhập họ tên.').max(120),
  email: z.string().trim().email('Email không đúng định dạng.').max(180),
  role: z.enum(['admin', 'data_entry']),
  status: z.enum(['active', 'disabled']),
  departmentId: z.string().trim().max(128).optional(),
});

export const achievementSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().trim().min(2, 'Vui lòng nhập tên thành tích.').max(180),
  description: z.string().trim().min(2, 'Vui lòng nhập mô tả thành tích.').max(1000),
  date: z.string().trim().max(20),
  result: z.string().trim().max(400),
  role: z.string().trim().max(200),
  evidenceUrl: z.string().trim().max(600).optional(),
});

export const settingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  applicationName: z.string().trim().min(2).max(160),
  slogan: z.string().trim().max(300),
  aboutSummary: z.string().trim().max(2000),
  excellenceThreshold: z.coerce.number().min(0).max(1000),
  monthlyExcellenceRatio: z.coerce.number().min(0).max(100),
  currentPublishedMonth: z.coerce.number().int().min(1).max(12),
  currentPublishedYear: z.coerce.number().int().min(2020).max(2100),
  totalUnitHeadcount: z.coerce.number().int().min(0).max(100000),
});

export const commendationSchema = z
  .object({
    targetType: z.enum(['collective', 'individual']),
    recipientName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tên tập thể hoặc cá nhân được khen thưởng.')
      .max(160, 'Tên tối đa 160 ký tự.'),
    recipientUnit: z.string().trim().max(120, 'Đơn vị tối đa 120 ký tự.'),
    awardType: z.enum(['bang_khen', 'giay_khen', 'quyet_dinh', 'khac']),
    title: z
      .string()
      .trim()
      .min(2, 'Vui lòng nhập tiêu đề / hình thức khen thưởng.')
      .max(200, 'Tiêu đề tối đa 200 ký tự.'),
    content: z.string().trim().max(1200, 'Nội dung tối đa 1200 ký tự.'),
    decisionNumber: z.string().trim().max(80, 'Số quyết định tối đa 80 ký tự.'),
    issuedBy: z.string().trim().max(160, 'Cấp khen thưởng tối đa 160 ký tự.'),
    issuedDate: z.string().trim().max(20, 'Ngày ký không hợp lệ.'),
    imageUrl: z.string().trim().max(600, 'Đường dẫn ảnh tối đa 600 ký tự.'),
    displayMode: z.enum(['both', 'text', 'image']),
    status: z.enum(['DRAFT', 'PUBLISHED']),
    order: z.coerce.number().int().min(0, 'Thứ tự phải từ 0 trở lên.').max(1000, 'Thứ tự tối đa 1000.'),
  })
  .superRefine((data, ctx) => {
    if (data.displayMode === 'image' && !data.imageUrl.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['imageUrl'],
        message: 'Vui lòng tải ảnh hoặc dán đường dẫn ảnh khi chọn chế độ chỉ hiển thị hình ảnh.',
      });
    }
    if (data.displayMode === 'text' && !data.content.trim() && !data.title.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['content'],
        message: 'Vui lòng nhập nội dung khen thưởng.',
      });
    }
  });

