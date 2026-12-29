import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { PORTRAIT_PRESETS } from './assets';
import { db, storage } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { DEFAULT_CLASSIFICATION_BANDS, DEFAULT_SETTINGS_VALUES } from './kpi';
import { emailToInviteId, generateSafeId } from './validation';
import type {
  AccountStatus,
  AuditLog,
  Commendation,
  CommendationAwardType,
  CommendationDisplayMode,
  CommendationStatus,
  CommendationTargetType,
  Department,
  EntityStatus,
  EvaluationStatus,
  KpiCriterion,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
  UserInvite,
  UserProfile,
  UserRole,
} from '../types/models';

export interface PublicDashboardBundle {
  settings: SystemSettings;
  departments: Department[];
  personnel: Personnel[];
  kpiCriteria: KpiCriterion[];
  publishedEvaluations: MonthlyEvaluation[];
  publishedCommendations: Commendation[];
}

export interface BackupPayload {
  exportedAt: string;
  version: number;
  systemSettings: SystemSettings | null;
  departments: Department[];
  personnel: Personnel[];
  kpiCriteria: KpiCriterion[];
  monthlyEvaluations: MonthlyEvaluation[];
}

function getFallbackSettings(): SystemSettings {
  return {
    ...DEFAULT_SETTINGS_VALUES,
    updatedAt: null,
  };
}

// -----------------------------------------------------------------------------
// Audit Log Helper (append-only)
// -----------------------------------------------------------------------------
export async function logAudit(params: {
  userId: string;
  userDisplayName: string;
  action: string;
  collectionName: string;
  documentId: string;
  description: string;
}): Promise<void> {
  const id = generateSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      userId: params.userId.slice(0, 128),
      userDisplayName: params.userDisplayName.slice(0, 120),
      action: params.action.slice(0, 60),
      collectionName: params.collectionName.slice(0, 80),
      documentId: params.documentId.slice(0, 128),
      description: params.description.slice(0, 600),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking audit logging should still record error context safely
    console.error('Audit log error:', error);
  }
}

// -----------------------------------------------------------------------------
// Public Read Queries (Unauthenticated allowed strictly for active / PUBLISHED)
// -----------------------------------------------------------------------------
export async function fetchPublicSettings(): Promise<SystemSettings> {
  const path = 'systemSettings/global';
  try {
    const snap = await getDoc(doc(db, 'systemSettings', 'global'));
    if (!snap.exists()) return getFallbackSettings();
    const data = snap.data() as SystemSettings;
    return {
      ...DEFAULT_SETTINGS_VALUES,
      ...data,
      classificationBands:
        Array.isArray(data.classificationBands) && data.classificationBands.length > 0
          ? data.classificationBands
          : DEFAULT_CLASSIFICATION_BANDS,
    };
  } catch (error) {
    console.warn('Could not load systemSettings/global, using defaults:', error);
    return getFallbackSettings();
  }
}

export async function fetchPublicData(): Promise<PublicDashboardBundle> {
  try {
    const [settings, deptSnap, personnelSnap, criteriaSnap, evalSnap, commendationSnap] =
      await Promise.all([
        fetchPublicSettings(),
        getDocs(query(collection(db, 'departments'), where('status', '==', 'active'), limit(100))),
        getDocs(query(collection(db, 'personnel'), where('status', '==', 'active'), limit(300))),
        getDocs(query(collection(db, 'kpiCriteria'), where('status', '==', 'active'), limit(50))),
        getDocs(
          query(
            collection(db, 'monthlyEvaluations'),
            where('status', '==', 'PUBLISHED'),
            limit(500),
          ),
        ),
        getDocs(
          query(
            collection(db, 'commendations'),
            where('status', '==', 'PUBLISHED'),
            limit(100),
          ),
        ).catch((err) => {
          console.warn('Could not load public commendations:', err);
          return null;
        }),
      ]);

    const departments = deptSnap.docs
      .map((d) => d.data() as Department)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));

    const personnel = personnelSnap.docs
      .map((d) => d.data() as Personnel)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));

    const kpiCriteria = criteriaSnap.docs
      .map((d) => d.data() as KpiCriterion)
      .sort((a, b) => a.order - b.order);

    const publishedEvaluations = evalSnap.docs
      .map((d) => d.data() as MonthlyEvaluation)
      .sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        if (b.month !== a.month) return b.month - a.month;
        return b.totalScore - a.totalScore;
      });

    const publishedCommendations = commendationSnap
      ? commendationSnap.docs
          .map((d) => d.data() as Commendation)
          .sort((a, b) => {
            if (a.order !== b.order) return a.order - b.order;
            return (b.issuedDate || '').localeCompare(a.issuedDate || '');
          })
      : [];

    return {
      settings,
      departments,
      personnel,
      kpiCriteria,
      publishedEvaluations,
      publishedCommendations,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'public_dashboard');
  }
}

// -----------------------------------------------------------------------------
// Admin & Staff Read Queries
// -----------------------------------------------------------------------------
export async function fetchAllDepartments(): Promise<Department[]> {
  try {
    const snap = await getDocs(query(collection(db, 'departments'), limit(100)));
    return snap.docs
      .map((d) => d.data() as Department)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'departments');
  }
}

export async function fetchAllPersonnel(): Promise<Personnel[]> {
  try {
    const snap = await getDocs(query(collection(db, 'personnel'), limit(400)));
    return snap.docs
      .map((d) => d.data() as Personnel)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'personnel');
  }
}

export async function fetchAllKpiCriteria(): Promise<KpiCriterion[]> {
  try {
    const snap = await getDocs(query(collection(db, 'kpiCriteria'), limit(50)));
    return snap.docs
      .map((d) => d.data() as KpiCriterion)
      .sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'kpiCriteria');
  }
}

export async function fetchEvaluationsForStaff(
  role: UserRole,
  uid: string,
): Promise<MonthlyEvaluation[]> {
  try {
    if (role === 'admin') {
      const snap = await getDocs(query(collection(db, 'monthlyEvaluations'), limit(600)));
      return snap.docs
        .map((d) => d.data() as MonthlyEvaluation)
        .sort((a, b) => {
          if (b.year !== a.year) return b.year - a.year;
          if (b.month !== a.month) return b.month - a.month;
          return b.totalScore - a.totalScore;
        });
    }

    // Data entry queries are strictly scoped by rule predicates (own records + PUBLISHED records)
    const [ownSnap, pubSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'monthlyEvaluations'), where('submittedBy', '==', uid), limit(300)),
      ),
      getDocs(
        query(collection(db, 'monthlyEvaluations'), where('status', '==', 'PUBLISHED'), limit(300)),
      ),
    ]);

    const map = new Map<string, MonthlyEvaluation>();
    ownSnap.docs.forEach((d) => map.set(d.id, d.data() as MonthlyEvaluation));
    pubSnap.docs.forEach((d) => map.set(d.id, d.data() as MonthlyEvaluation));

    return Array.from(map.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      if (b.month !== a.month) return b.month - a.month;
      return b.totalScore - a.totalScore;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'monthlyEvaluations');
  }
}

export async function fetchUsersAndInvites(): Promise<{
  users: UserProfile[];
  invites: UserInvite[];
}> {
  try {
    const [usersSnap, invitesSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'invites'), limit(200))),
    ]);
    return {
      users: usersSnap.docs
        .map((d) => d.data() as UserProfile)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi')),
      invites: invitesSnap.docs
        .map((d) => d.data() as UserInvite)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi')),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(150)),
    );
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

// -----------------------------------------------------------------------------
// Department Mutations (Admin only)
// -----------------------------------------------------------------------------
export async function saveDepartment(
  actor: UserProfile,
  payload: { id?: string; name: string; description: string; status: EntityStatus },
): Promise<string> {
  const isNew = !payload.id;
  const id = payload.id || generateSafeId('dept');
  const path = `departments/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'departments', id), {
        id,
        name: payload.name.trim().slice(0, 120),
        description: payload.description.trim().slice(0, 500),
        status: payload.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'departments', id), {
        name: payload.name.trim().slice(0, 120),
        description: payload.description.trim().slice(0, 500),
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: isNew ? 'CREATE_DEPARTMENT' : 'UPDATE_DEPARTMENT',
      collectionName: 'departments',
      documentId: id,
      description: `${isNew ? 'Thêm mới' : 'Cập nhật'} đơn vị: ${payload.name}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeDepartment(actor: UserProfile, dept: Department): Promise<void> {
  const path = `departments/${dept.id}`;
  try {
    await deleteDoc(doc(db, 'departments', dept.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_DEPARTMENT',
      collectionName: 'departments',
      documentId: dept.id,
      description: `Xóa đơn vị: ${dept.name}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const STANDARD_DEPARTMENTS = [
  {
    id: 'dept_doi_1',
    name: 'Đội 1',
    description: 'Đội công tác số 1 thuộc Phòng Kỹ thuật Bảo vệ.',
  },
  {
    id: 'dept_doi_2',
    name: 'Đội 2',
    description: 'Đội công tác số 2 thuộc Phòng Kỹ thuật Bảo vệ.',
  },
  {
    id: 'dept_doi_3',
    name: 'Đội 3',
    description: 'Đội công tác số 3 thuộc Phòng Kỹ thuật Bảo vệ.',
  },
] as const;

export async function applyStandardThreeTeams(actor: UserProfile): Promise<{
  removed: number;
  reassignedPersonnel: number;
  reassignedEvaluations: number;
}> {
  const standardIds = new Set<string>(STANDARD_DEPARTMENTS.map((d) => d.id));
  try {
    const [deptSnap, personnelSnap, evalSnap] = await Promise.all([
      getDocs(query(collection(db, 'departments'), limit(100))),
      getDocs(query(collection(db, 'personnel'), limit(400))),
      getDocs(query(collection(db, 'monthlyEvaluations'), limit(600))),
    ]);

    const existingDepts = deptSnap.docs.map((d) => d.data() as Department);
    const existingById = new Map(existingDepts.map((d) => [d.id, d]));

    // Stage 1: Ensure Đội 1, Đội 2, Đội 3 exist and are active
    const stage1 = writeBatch(db);
    for (const std of STANDARD_DEPARTMENTS) {
      const ref = doc(db, 'departments', std.id);
      if (existingById.has(std.id)) {
        const current = existingById.get(std.id)!;
        stage1.update(ref, {
          name: std.name,
          description: current.description || std.description,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } else {
        stage1.set(ref, {
          id: std.id,
          name: std.name,
          description: std.description,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await stage1.commit();

    // Determine mapping for any legacy/non-standard department IDs
    const legacyIdMap = new Map<string, string>([
      ['dept_giam_sat', 'dept_doi_1'],
      ['dept_ha_tang', 'dept_doi_2'],
      ['dept_kiem_tra', 'dept_doi_3'],
      ['dept_tong_hop', 'dept_doi_1'],
    ]);
    for (const dept of existingDepts) {
      if (standardIds.has(dept.id)) continue;
      const normalized = dept.name.trim().toLowerCase();
      if (normalized === 'đội 2' || normalized === 'doi 2') {
        legacyIdMap.set(dept.id, 'dept_doi_2');
      } else if (normalized === 'đội 3' || normalized === 'doi 3') {
        legacyIdMap.set(dept.id, 'dept_doi_3');
      } else if (normalized === 'đội 1' || normalized === 'doi 1') {
        legacyIdMap.set(dept.id, 'dept_doi_1');
      }
    }
    const mapDeptId = (oldId: string) =>
      standardIds.has(oldId) ? oldId : legacyIdMap.get(oldId) || 'dept_doi_1';

    // Stage 2: Reassign personnel/evaluations and remove obsolete departments (chunked < 450 ops)
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    let reassignedPersonnel = 0;
    let reassignedEvaluations = 0;
    let removed = 0;

    for (const pDoc of personnelSnap.docs) {
      const p = pDoc.data() as Personnel;
      if (!standardIds.has(p.departmentId)) {
        reassignedPersonnel += 1;
        const targetId = mapDeptId(p.departmentId);
        ops.push((b) =>
          b.update(doc(db, 'personnel', p.id), {
            departmentId: targetId,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    for (const eDoc of evalSnap.docs) {
      const ev = eDoc.data() as MonthlyEvaluation;
      if (!standardIds.has(ev.departmentId)) {
        reassignedEvaluations += 1;
        const targetId = mapDeptId(ev.departmentId);
        ops.push((b) =>
          b.update(doc(db, 'monthlyEvaluations', ev.id), {
            departmentId: targetId,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    for (const dept of existingDepts) {
      if (!standardIds.has(dept.id)) {
        removed += 1;
        ops.push((b) => b.delete(doc(db, 'departments', dept.id)));
      }
    }

    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK)) op(batch);
      await batch.commit();
    }

    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'SYNC_STANDARD_DEPARTMENTS',
      collectionName: 'departments',
      documentId: 'dept_doi_1_2_3',
      description: `Chuẩn hóa danh sách 3 đội công tác (Đội 1, Đội 2, Đội 3). Xóa ${removed} đơn vị cũ, cập nhật ${reassignedPersonnel} cán bộ và ${reassignedEvaluations} hồ sơ đánh giá.`,
    });

    return { removed, reassignedPersonnel, reassignedEvaluations };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments');
  }
}

// -----------------------------------------------------------------------------
// Personnel Mutations (Admin full; Data Entry avatarUrl only)
// -----------------------------------------------------------------------------
export async function savePersonnel(
  actor: UserProfile,
  payload: {
    id?: string;
    fullName: string;
    rank: string;
    position: string;
    departmentId: string;
    avatarUrl: string;
    status: EntityStatus;
  },
): Promise<string> {
  const isNew = !payload.id;
  const id = payload.id || generateSafeId('cb');
  const path = `personnel/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'personnel', id), {
        id,
        fullName: payload.fullName.trim().slice(0, 120),
        rank: payload.rank.trim().slice(0, 80),
        position: payload.position.trim().slice(0, 120),
        departmentId: payload.departmentId,
        avatarUrl: payload.avatarUrl.trim().slice(0, 600),
        status: payload.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'personnel', id), {
        fullName: payload.fullName.trim().slice(0, 120),
        rank: payload.rank.trim().slice(0, 80),
        position: payload.position.trim().slice(0, 120),
        departmentId: payload.departmentId,
        avatarUrl: payload.avatarUrl.trim().slice(0, 600),
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: isNew ? 'CREATE_PERSONNEL' : 'UPDATE_PERSONNEL',
      collectionName: 'personnel',
      documentId: id,
      description: `${isNew ? 'Thêm mới' : 'Cập nhật'} hồ sơ cán bộ: ${payload.fullName}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updatePersonnelAvatar(
  actor: UserProfile,
  personId: string,
  personName: string,
  avatarUrl: string,
): Promise<void> {
  const path = `personnel/${personId}`;
  try {
    await updateDoc(doc(db, 'personnel', personId), {
      avatarUrl: avatarUrl.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'UPDATE_AVATAR',
      collectionName: 'personnel',
      documentId: personId,
      description: `Cập nhật ảnh chân dung cán bộ: ${personName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removePersonnel(actor: UserProfile, person: Personnel): Promise<void> {
  const path = `personnel/${person.id}`;
  try {
    await deleteDoc(doc(db, 'personnel', person.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_PERSONNEL',
      collectionName: 'personnel',
      documentId: person.id,
      description: `Xóa hồ sơ cán bộ: ${person.fullName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// KPI Criteria Mutations (Admin only)
// -----------------------------------------------------------------------------
export async function saveKpiCriterion(
  actor: UserProfile,
  payload: {
    id?: string;
    name: string;
    description: string;
    maxScore: number;
    weight: number;
    order: number;
    status: EntityStatus;
  },
): Promise<string> {
  const isNew = !payload.id;
  const id = payload.id || generateSafeId('kpi');
  const path = `kpiCriteria/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'kpiCriteria', id), {
        id,
        name: payload.name.trim().slice(0, 160),
        description: payload.description.trim().slice(0, 500),
        maxScore: Number(payload.maxScore),
        weight: Number(payload.weight),
        order: Number(payload.order),
        status: payload.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'kpiCriteria', id), {
        name: payload.name.trim().slice(0, 160),
        description: payload.description.trim().slice(0, 500),
        maxScore: Number(payload.maxScore),
        weight: Number(payload.weight),
        order: Number(payload.order),
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: isNew ? 'CREATE_KPI' : 'UPDATE_KPI',
      collectionName: 'kpiCriteria',
      documentId: id,
      description: `${isNew ? 'Thêm mới' : 'Cập nhật'} tiêu chí KPI: ${payload.name}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeKpiCriterion(actor: UserProfile, item: KpiCriterion): Promise<void> {
  const path = `kpiCriteria/${item.id}`;
  try {
    await deleteDoc(doc(db, 'kpiCriteria', item.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_KPI',
      collectionName: 'kpiCriteria',
      documentId: item.id,
      description: `Xóa tiêu chí KPI: ${item.name}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Monthly Evaluations Workflow Mutations
// -----------------------------------------------------------------------------
export interface SaveEvaluationInput {
  id?: string;
  personnelId: string;
  departmentId: string;
  month: number;
  year: number;
  kpiScores: MonthlyEvaluation['kpiScores'];
  totalScore: number;
  maxTotalScore: number;
  classification: string;
  isExcellence: boolean;
  achievements: MonthlyEvaluation['achievements'];
  status: EvaluationStatus;
  reviewNote?: string;
}

export async function saveMonthlyEvaluation(
  actor: UserProfile,
  input: SaveEvaluationInput,
  personName: string,
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || generateSafeId(`ev${input.year}${String(input.month).padStart(2, '0')}`);
  const path = `monthlyEvaluations/${id}`;

  const safeStatus: EvaluationStatus =
    actor.role === 'admin'
      ? input.status
      : input.status === 'SUBMITTED'
        ? 'SUBMITTED'
        : 'DRAFT';

  try {
    if (isNew) {
      const payload: Record<string, unknown> = {
        id,
        personnelId: input.personnelId,
        departmentId: input.departmentId,
        month: Number(input.month),
        year: Number(input.year),
        kpiScores: input.kpiScores.slice(0, 40),
        totalScore: Number(input.totalScore),
        maxTotalScore: Number(input.maxTotalScore),
        classification: input.classification.slice(0, 60),
        isExcellence: Boolean(input.isExcellence),
        achievements: input.achievements.slice(0, 30),
        status: safeStatus,
        reviewNote: actor.role === 'admin' ? (input.reviewNote || '').slice(0, 600) : '',
        submittedBy: actor.uid,
        approvedBy: actor.role === 'admin' && (safeStatus === 'APPROVED' || safeStatus === 'PUBLISHED') ? actor.uid : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (actor.role === 'admin' && safeStatus === 'PUBLISHED') {
        payload.publishedAt = serverTimestamp();
      }
      await setDoc(doc(db, 'monthlyEvaluations', id), payload);
    } else if (actor.role === 'admin') {
      const updatePayload: Record<string, unknown> = {
        departmentId: input.departmentId,
        kpiScores: input.kpiScores.slice(0, 40),
        totalScore: Number(input.totalScore),
        maxTotalScore: Number(input.maxTotalScore),
        classification: input.classification.slice(0, 60),
        isExcellence: Boolean(input.isExcellence),
        achievements: input.achievements.slice(0, 30),
        status: safeStatus,
        reviewNote: (input.reviewNote || '').slice(0, 600),
        approvedBy: safeStatus === 'APPROVED' || safeStatus === 'PUBLISHED' ? actor.uid : '',
        updatedAt: serverTimestamp(),
      };
      if (safeStatus === 'PUBLISHED') {
        updatePayload.publishedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'monthlyEvaluations', id), updatePayload);
    } else {
      // Data entry strictly updates only allowed fields on own DRAFT/REJECTED doc
      await updateDoc(doc(db, 'monthlyEvaluations', id), {
        kpiScores: input.kpiScores.slice(0, 40),
        totalScore: Number(input.totalScore),
        maxTotalScore: Number(input.maxTotalScore),
        classification: input.classification.slice(0, 60),
        isExcellence: Boolean(input.isExcellence),
        achievements: input.achievements.slice(0, 30),
        status: safeStatus,
        updatedAt: serverTimestamp(),
      });
    }

    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: safeStatus === 'SUBMITTED' ? 'SUBMIT_EVALUATION' : isNew ? 'CREATE_EVALUATION' : 'UPDATE_EVALUATION',
      collectionName: 'monthlyEvaluations',
      documentId: id,
      description: `${safeStatus === 'SUBMITTED' ? 'Gửi duyệt' : 'Lưu'} đánh giá tháng ${input.month}/${input.year} của ${personName} (${input.totalScore} điểm)`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function transitionEvaluationStatus(
  actor: UserProfile,
  evaluation: MonthlyEvaluation,
  nextStatus: EvaluationStatus,
  personName: string,
  options?: { reviewNote?: string; isExcellence?: boolean },
): Promise<void> {
  const path = `monthlyEvaluations/${evaluation.id}`;
  try {
    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      reviewNote: (options?.reviewNote ?? evaluation.reviewNote ?? '').slice(0, 600),
      updatedAt: serverTimestamp(),
    };
    if (typeof options?.isExcellence === 'boolean') {
      updatePayload.isExcellence = options.isExcellence;
    }
    if (nextStatus === 'APPROVED' || nextStatus === 'PUBLISHED') {
      updatePayload.approvedBy = actor.uid;
    }
    if (nextStatus === 'PUBLISHED') {
      updatePayload.publishedAt = serverTimestamp();
    } else if (nextStatus === 'APPROVED' || nextStatus === 'REJECTED' || nextStatus === 'DRAFT') {
      updatePayload.publishedAt = null;
    }

    await updateDoc(doc(db, 'monthlyEvaluations', evaluation.id), updatePayload);
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: `STATUS_${nextStatus}`,
      collectionName: 'monthlyEvaluations',
      documentId: evaluation.id,
      description: `Chuyển trạng thái đánh giá tháng ${evaluation.month}/${evaluation.year} (${personName}) → ${nextStatus}${options?.reviewNote ? ` | Ghi chú: ${options.reviewNote}` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEvaluation(
  actor: UserProfile,
  evaluation: MonthlyEvaluation,
  personName: string,
): Promise<void> {
  const path = `monthlyEvaluations/${evaluation.id}`;
  try {
    await deleteDoc(doc(db, 'monthlyEvaluations', evaluation.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_EVALUATION',
      collectionName: 'monthlyEvaluations',
      documentId: evaluation.id,
      description: `Xóa hồ sơ đánh giá tháng ${evaluation.month}/${evaluation.year} của ${personName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// User Invites & Account Management (Admin only)
// -----------------------------------------------------------------------------
export async function saveInvite(
  actor: UserProfile,
  payload: {
    displayName: string;
    email: string;
    role: UserRole;
    status: AccountStatus;
    departmentId?: string;
    isEdit?: boolean;
  },
): Promise<string> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const id = emailToInviteId(normalizedEmail);
  const path = `invites/${id}`;
  try {
    const existingSnap = await getDoc(doc(db, 'invites', id));
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'invites', id), {
        id,
        email: normalizedEmail,
        displayName: payload.displayName.trim().slice(0, 120),
        role: payload.role,
        status: payload.status,
        departmentId: payload.departmentId || '',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'invites', id), {
        displayName: payload.displayName.trim().slice(0, 120),
        role: payload.role,
        status: payload.status,
        departmentId: payload.departmentId || '',
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: existingSnap.exists() ? 'UPDATE_INVITE' : 'CREATE_INVITE',
      collectionName: 'invites',
      documentId: id,
      description: `${existingSnap.exists() ? 'Cập nhật' : 'Ủy quyền'} tài khoản ${normalizedEmail} (${payload.role})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeInvite(actor: UserProfile, invite: UserInvite): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invites', invite.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_INVITE',
      collectionName: 'invites',
      documentId: invite.id,
      description: `Thu hồi ủy quyền email: ${invite.email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invites/${invite.id}`);
  }
}

export async function updateUserAccount(
  actor: UserProfile,
  target: UserProfile,
  patch: { displayName: string; role: UserRole; status: AccountStatus; departmentId?: string },
): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, 'users', target.uid), {
      displayName: patch.displayName.trim().slice(0, 120),
      role: patch.role,
      status: patch.status,
      departmentId: patch.departmentId || '',
      updatedAt: serverTimestamp(),
    });
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'UPDATE_USER',
      collectionName: 'users',
      documentId: target.uid,
      description: `Cập nhật tài khoản ${target.email}: vai trò=${patch.role}, trạng thái=${patch.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// System Settings (Admin only)
// -----------------------------------------------------------------------------
export async function saveSystemSettings(
  actor: UserProfile,
  settings: Omit<SystemSettings, 'updatedAt'>,
): Promise<void> {
  const path = 'systemSettings/global';
  try {
    await setDoc(doc(db, 'systemSettings', 'global'), {
      organizationName: settings.organizationName.trim().slice(0, 160),
      applicationName: settings.applicationName.trim().slice(0, 160),
      slogan: settings.slogan.trim().slice(0, 300),
      aboutSummary: settings.aboutSummary.trim().slice(0, 2000),
      excellenceThreshold: Number(settings.excellenceThreshold),
      monthlyExcellenceRatio: Number(settings.monthlyExcellenceRatio),
      currentPublishedMonth: Number(settings.currentPublishedMonth),
      currentPublishedYear: Number(settings.currentPublishedYear),
      totalUnitHeadcount: Number(settings.totalUnitHeadcount),
      classificationBands: settings.classificationBands.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'UPDATE_SETTINGS',
      collectionName: 'systemSettings',
      documentId: 'global',
      description: `Cập nhật cấu hình hệ thống (Kỳ công bố: T${settings.currentPublishedMonth}/${settings.currentPublishedYear})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Firebase Storage Upload Helper
// -----------------------------------------------------------------------------
const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export async function uploadImageAsset(
  file: File,
  folder: 'portraits' | 'commendations' | `evidence/${string}`,
): Promise<string> {
  if (!ALLOWED_MIME.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP.');
  }
  const maxBytes = folder === 'portraits' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      folder === 'portraits'
        ? 'Dung lượng ảnh chân dung tối đa là 2MB.'
        : 'Dung lượng ảnh tối đa là 5MB.',
    );
  }
  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
  const fileName = `${generateSafeId('img')}.${ext}`;
  const storageRef = ref(storage, `${folder}/${fileName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// -----------------------------------------------------------------------------
// Commendations (Bằng khen, Giấy khen, Quyết định khen thưởng)
// -----------------------------------------------------------------------------
export async function fetchAllCommendations(
  role: UserRole,
  uid: string,
): Promise<Commendation[]> {
  try {
    if (role === 'admin') {
      const snap = await getDocs(query(collection(db, 'commendations'), limit(150)));
      return snap.docs
        .map((d) => d.data() as Commendation)
        .sort((a, b) => {
          if (a.order !== b.order) return a.order - b.order;
          return (b.issuedDate || '').localeCompare(a.issuedDate || '');
        });
    }

    const [ownSnap, pubSnap] = await Promise.all([
      getDocs(query(collection(db, 'commendations'), where('createdBy', '==', uid), limit(100))),
      getDocs(query(collection(db, 'commendations'), where('status', '==', 'PUBLISHED'), limit(100))),
    ]);

    const map = new Map<string, Commendation>();
    ownSnap.docs.forEach((d) => map.set(d.id, d.data() as Commendation));
    pubSnap.docs.forEach((d) => map.set(d.id, d.data() as Commendation));

    return Array.from(map.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return (b.issuedDate || '').localeCompare(a.issuedDate || '');
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commendations');
  }
}

export async function saveCommendation(
  actor: UserProfile,
  payload: {
    id?: string;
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
  },
): Promise<string> {
  const isNew = !payload.id;
  const id = payload.id || generateSafeId('kt');
  const path = `commendations/${id}`;
  const isAdminActor = actor.role === 'admin';
  const safeStatus: CommendationStatus = isAdminActor ? payload.status : 'DRAFT';

  const baseFields = {
    targetType: payload.targetType,
    recipientName: payload.recipientName.trim().slice(0, 160),
    recipientUnit: payload.recipientUnit.trim().slice(0, 120),
    awardType: payload.awardType,
    title: payload.title.trim().slice(0, 200),
    content: payload.content.trim().slice(0, 1200),
    decisionNumber: payload.decisionNumber.trim().slice(0, 80),
    issuedBy: payload.issuedBy.trim().slice(0, 160),
    issuedDate: payload.issuedDate.trim().slice(0, 20),
    imageUrl: payload.imageUrl.trim().slice(0, 600),
    displayMode: payload.displayMode,
    order: Math.max(0, Math.min(1000, Math.round(Number(payload.order) || 0))),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'commendations', id), {
        id,
        ...baseFields,
        status: safeStatus,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (isAdminActor) {
      await updateDoc(doc(db, 'commendations', id), {
        ...baseFields,
        status: safeStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'commendations', id), {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    }

    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: isNew ? 'CREATE_COMMENDATION' : 'UPDATE_COMMENDATION',
      collectionName: 'commendations',
      documentId: id,
      description: `${isNew ? 'Thêm mới' : 'Cập nhật'} khen thưởng: ${baseFields.title} — ${baseFields.recipientName}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleCommendationStatus(
  actor: UserProfile,
  item: Commendation,
  status: CommendationStatus,
): Promise<void> {
  const path = `commendations/${item.id}`;
  try {
    await updateDoc(doc(db, 'commendations', item.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: status === 'PUBLISHED' ? 'PUBLISH_COMMENDATION' : 'UNPUBLISH_COMMENDATION',
      collectionName: 'commendations',
      documentId: item.id,
      description: `${status === 'PUBLISHED' ? 'Công bố' : 'Ẩn về bản nháp'} khen thưởng: ${item.title} — ${item.recipientName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCommendation(
  actor: UserProfile,
  item: Commendation,
): Promise<void> {
  const path = `commendations/${item.id}`;
  try {
    await deleteDoc(doc(db, 'commendations', item.id));
    await logAudit({
      userId: actor.uid,
      userDisplayName: actor.displayName,
      action: 'DELETE_COMMENDATION',
      collectionName: 'commendations',
      documentId: item.id,
      description: `Xóa mục khen thưởng: ${item.title} — ${item.recipientName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Backup & Restore JSON (Admin only)
// -----------------------------------------------------------------------------
export async function exportDatabaseBackup(): Promise<BackupPayload> {
  const [settings, departments, personnel, kpiCriteria, monthlyEvaluations] = await Promise.all([
    fetchPublicSettings(),
    fetchAllDepartments(),
    fetchAllPersonnel(),
    fetchAllKpiCriteria(),
    getDocs(query(collection(db, 'monthlyEvaluations'), limit(600))).then((s) =>
      s.docs.map((d) => d.data() as MonthlyEvaluation),
    ),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    systemSettings: settings,
    departments,
    personnel,
    kpiCriteria,
    monthlyEvaluations,
  };
}

// -----------------------------------------------------------------------------
// Explicit Admin-triggered Initial Catalog & Demo Data Setup
// Runs in sequential batches so Firestore exists() checks pass strictly.
// -----------------------------------------------------------------------------
export async function seedInitialUnitData(actor: UserProfile): Promise<void> {
  const nowMonth = new Date().getMonth() + 1;
  const nowYear = new Date().getFullYear();
  const prevDate = new Date(nowYear, nowMonth - 2, 1);
  const prevMonth = prevDate.getMonth() + 1;
  const prevYear = prevDate.getFullYear();

  // Stage 1: Settings + Departments + KPI Criteria
  const batch1 = writeBatch(db);
  batch1.set(doc(db, 'systemSettings', 'global'), {
    ...DEFAULT_SETTINGS_VALUES,
    currentPublishedMonth: nowMonth,
    currentPublishedYear: nowYear,
    updatedAt: serverTimestamp(),
  });

  for (const d of STANDARD_DEPARTMENTS) {
    batch1.set(doc(db, 'departments', d.id), {
      ...d,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const criteria = [
    {
      id: 'kpi_dieu_lenh',
      name: 'Chấp hành điều lệnh, kỷ luật',
      description: 'Tuân thủ nghiêm điều lệnh CAND, tác phong công tác, quy định trực ban và bảo mật.',
      maxScore: 20,
      weight: 1,
      order: 1,
    },
    {
      id: 'kpi_chuyen_mon',
      name: 'Kết quả thực hiện nhiệm vụ chuyên môn',
      description: 'Chất lượng, tiến độ, độ chính xác khi triển khai các nhiệm vụ kỹ thuật bảo vệ.',
      maxScore: 30,
      weight: 1,
      order: 2,
    },
    {
      id: 'kpi_trach_nhiem',
      name: 'Tinh thần trách nhiệm',
      description: 'Chủ động, tận tụy, sẵn sàng nhận và hoàn thành nhiệm vụ đột xuất trong mọi tình huống.',
      maxScore: 20,
      weight: 1,
      order: 3,
    },
    {
      id: 'kpi_sang_kien',
      name: 'Sáng kiến, cải tiến kỹ thuật',
      description: 'Đề xuất giải pháp nâng cao hiệu suất vận hành, tối ưu hóa quy trình và thiết bị.',
      maxScore: 15,
      weight: 1,
      order: 4,
    },
    {
      id: 'kpi_phoi_hop',
      name: 'Tinh thần phối hợp, đoàn kết',
      description: 'Hợp tác hiệu quả giữa các tổ, đội; hỗ trợ đồng chí đồng đội trong công tác.',
      maxScore: 15,
      weight: 1,
      order: 5,
    },
  ];
  for (const c of criteria) {
    batch1.set(doc(db, 'kpiCriteria', c.id), {
      ...c,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch1.commit();

  // Stage 2: Personnel (referencing existing departments)
  const batch2 = writeBatch(db);
  const officers = [
    {
      id: 'cb_nguyen_minh_quan',
      fullName: 'Nguyễn Minh Quân',
      rank: 'Thiếu tá',
      position: 'Đội trưởng',
      departmentId: 'dept_doi_1',
      avatarUrl: PORTRAIT_PRESETS[0].url,
    },
    {
      id: 'cb_le_thu_huong',
      fullName: 'Lê Thu Hương',
      rank: 'Đại úy',
      position: 'Phó Đội trưởng',
      departmentId: 'dept_doi_2',
      avatarUrl: PORTRAIT_PRESETS[1].url,
    },
    {
      id: 'cb_pham_van_hiep',
      fullName: 'Phạm Văn Hiệp',
      rank: 'Trung tá',
      position: 'Đội trưởng',
      departmentId: 'dept_doi_3',
      avatarUrl: PORTRAIT_PRESETS[2].url,
    },
    {
      id: 'cb_tran_duc_an',
      fullName: 'Trần Đức An',
      rank: 'Thượng úy',
      position: 'Cán bộ kỹ thuật',
      departmentId: 'dept_doi_2',
      avatarUrl: PORTRAIT_PRESETS[3].url,
    },
    {
      id: 'cb_vu_thi_mai_lan',
      fullName: 'Vũ Thị Mai Lan',
      rank: 'Đại úy',
      position: 'Cán bộ kỹ thuật',
      departmentId: 'dept_doi_1',
      avatarUrl: PORTRAIT_PRESETS[4].url,
    },
    {
      id: 'cb_hoang_gia_bao',
      fullName: 'Hoàng Gia Bảo',
      rank: 'Trung úy',
      position: 'Kỹ thuật viên',
      departmentId: 'dept_doi_3',
      avatarUrl: '',
    },
  ];
  for (const o of officers) {
    batch2.set(doc(db, 'personnel', o.id), {
      ...o,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch2.commit();

  // Stage 3: Published Evaluations + 1 Submitted sample for review queue
  const batch3 = writeBatch(db);
  const makeScores = (vals: [number, number, number, number, number]) =>
    criteria.map((c, idx) => ({
      criterionId: c.id,
      criterionName: c.name,
      score: vals[idx],
      maxScore: c.maxScore,
      weight: c.weight,
      note: '',
    }));

  const evalSeed = [
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_quan`,
      personnelId: 'cb_nguyen_minh_quan',
      departmentId: 'dept_doi_1',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([20, 29, 20, 14, 15]),
      totalScore: 98,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_1',
          title: 'Hoàn thành triển khai giám sát an ninh đợt cao điểm',
          description: 'Chỉ huy lắp đặt, kiểm thử và đưa vào vận hành ổn định toàn bộ cụm thiết bị giám sát tại các khu vực trọng yếu, bảo đảm thông suốt 24/7.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-12`,
          result: 'Vượt tiến độ 3 ngày, tỷ lệ sẵn sàng hệ thống đạt 99,98%.',
          role: 'Chủ trì chỉ huy triển khai',
        },
        {
          id: 'ach_2',
          title: 'Sáng kiến tự động cảnh báo suy giảm tín hiệu',
          description: 'Xây dựng bộ quy tắc giám sát sớm giúp đội trực kỹ thuật phát hiện và xử lý kịp thời trước khi xảy ra gián đoạn.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-20`,
          result: 'Giảm 40% thời gian phản ứng khi có sự cố đường truyền.',
          role: 'Tác giả giải pháp',
        },
      ],
    },
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_huong`,
      personnelId: 'cb_le_thu_huong',
      departmentId: 'dept_doi_2',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([19.5, 29, 19.5, 14.5, 14]),
      totalScore: 96.5,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_3',
          title: 'Gia cố an toàn thông tin cho mạng truyền dẫn nội bộ',
          description: 'Rà soát, vá lỗ hổng bảo mật và chuẩn hóa phân vùng truy cập trên toàn bộ hệ thống máy chủ điều hành.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-15`,
          result: 'Đạt chuẩn kiểm tra an ninh mạng cấp đơn vị, không ghi nhận sự cố.',
          role: 'Phụ trách kỹ thuật chính',
        },
      ],
    },
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_hiep`,
      personnelId: 'cb_pham_van_hiep',
      departmentId: 'dept_doi_3',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([20, 28, 19, 13, 15]),
      totalScore: 95,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_4',
          title: 'Bảo đảm an toàn tuyệt đối 14 đợt kiểm tra kỹ thuật',
          description: 'Trực tiếp điều phối tổ công tác kiểm tra hiện trường với tinh thần trách nhiệm cao, phối hợp chặt chẽ với các đơn vị nghiệp vụ.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-18`,
          result: '100% mục tiêu đạt yêu cầu an toàn tuyệt đối.',
          role: 'Tổ trưởng trực tiếp chỉ đạo',
        },
      ],
    },
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_an`,
      personnelId: 'cb_tran_duc_an',
      departmentId: 'dept_doi_2',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([19, 28.5, 19, 13.5, 14]),
      totalScore: 94,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_5',
          title: 'Cải tiến quy trình sao lưu dữ liệu kỹ thuật',
          description: 'Thiết lập lịch sao lưu tự động và quy trình diễn tập khôi phục định kỳ giúp rút ngắn thời gian xử lý sự cố.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-14`,
          result: 'Rút ngắn thời gian khôi phục hệ thống từ 2 giờ xuống còn 20 phút.',
          role: 'Thực hiện chính',
        },
      ],
    },
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_lan`,
      personnelId: 'cb_vu_thi_mai_lan',
      departmentId: 'dept_doi_1',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([19.5, 27.5, 19, 12.5, 14.5]),
      totalScore: 93,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_6',
          title: 'Chuẩn hóa hồ sơ điều phối và báo cáo thi đua tháng',
          description: 'Xây dựng biểu mẫu tổng hợp thống nhất, rút ngắn thời gian duyệt hồ sơ và nâng cao tính minh bạch của công tác bình xét.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-22`,
          result: 'Giảm 50% thời gian tổng hợp số liệu định kỳ hằng tháng.',
          role: 'Chủ trì biên soạn',
        },
      ],
    },
    {
      id: `ev_${prevYear}_${String(prevMonth).padStart(2, '0')}_quan`,
      personnelId: 'cb_nguyen_minh_quan',
      departmentId: 'dept_doi_1',
      month: prevMonth,
      year: prevYear,
      kpiScores: makeScores([19, 28, 19, 13, 14]),
      totalScore: 93,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'PUBLISHED',
      achievements: [
        {
          id: 'ach_prev_1',
          title: 'Bảo dưỡng tổng thể hệ thống cảm biến quý trước',
          description: 'Tổ chức rà soát, hiệu chuẩn và thay thế linh kiện hao mòn đúng kế hoạch bảo trì định kỳ.',
          date: `${prevYear}-${String(prevMonth).padStart(2, '0')}-16`,
          result: 'Toàn bộ thiết bị vận hành ổn định, đạt tiêu chuẩn kỹ thuật.',
          role: 'Phụ trách chung',
        },
      ],
    },
    {
      id: `ev_${nowYear}_${String(nowMonth).padStart(2, '0')}_bao`,
      personnelId: 'cb_hoang_gia_bao',
      departmentId: 'dept_doi_3',
      month: nowMonth,
      year: nowYear,
      kpiScores: makeScores([19, 27, 19, 13, 14]),
      totalScore: 92,
      maxTotalScore: 100,
      classification: 'Xuất sắc',
      isExcellence: true,
      status: 'SUBMITTED',
      achievements: [
        {
          id: 'ach_sub_1',
          title: 'Hỗ trợ kỹ thuật cơ động bảo vệ hội nghị',
          description: 'Hoàn thành trực kỹ thuật 100% ca trực, kịp thời xử lý kết nối thiết bị tại hiện trường.',
          date: `${nowYear}-${String(nowMonth).padStart(2, '0')}-23`,
          result: 'Đơn vị chủ trì đánh giá hoàn thành tốt nhiệm vụ.',
          role: 'Kỹ thuật viên trực tiếp',
        },
      ],
    },
  ];

  for (const ev of evalSeed) {
    const docPayload: Record<string, unknown> = {
      ...ev,
      reviewNote: ev.status === 'PUBLISHED' ? 'Đã thẩm định và công bố theo quyết định đơn vị.' : '',
      submittedBy: actor.uid,
      approvedBy: ev.status === 'PUBLISHED' ? actor.uid : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (ev.status === 'PUBLISHED') {
      docPayload.publishedAt = serverTimestamp();
    }
    batch3.set(doc(db, 'monthlyEvaluations', ev.id), docPayload);
  }
  await batch3.commit();

  await logAudit({
    userId: actor.uid,
    userDisplayName: actor.displayName,
    action: 'SEED_INITIAL_DATA',
    collectionName: 'systemSettings',
    documentId: 'global',
    description: 'Khởi tạo danh mục đơn vị, tiêu chí KPI, hồ sơ cán bộ và đợt đánh giá mẫu ban đầu.',
  });
}
