import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'data_entry';
export type AccountStatus = 'active' | 'disabled';
export type EntityStatus = 'active' | 'inactive';
export type EvaluationStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED' | 'REJECTED';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  departmentId?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  departmentId?: string;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  status: EntityStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Personnel {
  id: string;
  fullName: string;
  rank: string;
  position: string;
  departmentId: string;
  avatarUrl: string;
  status: EntityStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface KpiCriterion {
  id: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  order: number;
  status: EntityStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface KpiScoreItem {
  criterionId: string;
  criterionName: string;
  score: number;
  maxScore: number;
  weight: number;
  note?: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  result: string;
  role: string;
  evidenceUrl?: string;
}

export interface MonthlyEvaluation {
  id: string;
  personnelId: string;
  departmentId: string;
  month: number;
  year: number;
  kpiScores: KpiScoreItem[];
  totalScore: number;
  maxTotalScore: number;
  classification: string;
  isExcellence: boolean;
  achievements: AchievementItem[];
  status: EvaluationStatus;
  reviewNote: string;
  submittedBy: string;
  approvedBy: string;
  publishedAt?: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClassificationBand {
  label: string;
  minPercent: number;
  maxPercent: number;
}

export interface SystemSettings {
  organizationName: string;
  applicationName: string;
  slogan: string;
  aboutSummary: string;
  excellenceThreshold: number;
  monthlyExcellenceRatio: number;
  currentPublishedMonth: number;
  currentPublishedYear: number;
  totalUnitHeadcount: number;
  classificationBands: ClassificationBand[];
  updatedAt: Timestamp | null;
}

export interface AuditLog {
  id: string;
  userId: string;
  userDisplayName: string;
  action: string;
  collectionName: string;
  documentId: string;
  description: string;
  timestamp: Timestamp | null;
}

export interface EnrichedEvaluation {
  evaluation: MonthlyEvaluation;
  person: Personnel | undefined;
  department: Department | undefined;
}

export type CommendationTargetType = 'collective' | 'individual';
export type CommendationAwardType = 'bang_khen' | 'giay_khen' | 'quyet_dinh' | 'khac';
export type CommendationDisplayMode = 'both' | 'text' | 'image';
export type CommendationStatus = 'DRAFT' | 'PUBLISHED';

export interface Commendation {
  id: string;
  targetType: CommendationTargetType;
  recipientName: string;
  recipientUnit: string;
  awardType: CommendationAwardType;
  title: string;
  content: string;
  decisionNumber: string;
  issuedBy: string;
  issuedDate: string;
  imageUrl: string;
  displayMode: CommendationDisplayMode;
  status: CommendationStatus;
  order: number;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

