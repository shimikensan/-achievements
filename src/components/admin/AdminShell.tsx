import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Award,
  Building2,
  CheckSquare,
  FilePlus2,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  UserCog,
  Users,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatFriendlyFirebaseError } from '../../lib/firestoreErrors';
import {
  fetchAllCommendations,
  fetchAllDepartments,
  fetchAllPersonnel,
  fetchAuditLogs,
  fetchEvaluationsForStaff,
  fetchPublicSettings,
  fetchUsersAndInvites,
} from '../../lib/firestoreService';
import { DEFAULT_SETTINGS_VALUES } from '../../lib/kpi';
import { EmblemIcon } from '../EmblemLogo';
import { AdminLoginPage } from './AdminLoginPage';
import { DepartmentsTab, PersonnelTab } from './CatalogTabs';
import { CommendationsTab } from './CommendationsTab';
import { DashboardTab } from './DashboardTab';
import { EvaluationEntryTab } from './EvaluationEntryTab';
import { PublishTab, ReviewTab } from './ReviewAndPublishTabs';
import { AuditLogsTab, SettingsTab, UsersTab } from './SystemAdminTabs';
import type {
  AuditLog,
  Commendation,
  Department,
  MonthlyEvaluation,
  Personnel,
  SystemSettings,
  UserInvite,
  UserProfile,
} from '../../types/models';

type AdminTabKey =
  | 'dashboard'
  | 'evaluations'
  | 'commendations'
  | 'review'
  | 'publish'
  | 'personnel'
  | 'departments'
  | 'users'
  | 'audit'
  | 'settings';

interface AdminShellProps {
  onBackToPublic: () => void;
  onPublicDataChanged: () => void;
}

export function AdminShell({ onBackToPublic, onPublicDataChanged }: AdminShellProps) {
  const { profile, authReady, isAuthorized, isAdmin, signOut } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [settings, setSettings] = useState<SystemSettings>({
    ...DEFAULT_SETTINGS_VALUES,
    updatedAt: null,
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [evaluations, setEvaluations] = useState<MonthlyEvaluation[]>([]);
  const [commendations, setCommendations] = useState<Commendation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<UserInvite[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);

  const showToastRef = useRef(showToast);
  const onPublicChangedRef = useRef(onPublicDataChanged);
  const inFlightRef = useRef(false);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    onPublicChangedRef.current = onPublicDataChanged;
  }, [onPublicDataChanged]);

  const profileUid = profile?.uid ?? '';
  const profileRole = profile?.role ?? '';
  const profileStatus = profile?.status ?? '';

  const loadData = useCallback(
    async (notifyPublic = false) => {
      if (!profileUid || profileStatus !== 'active' || inFlightRef.current) return;
      if (profileRole !== 'admin' && profileRole !== 'data_entry') return;

      inFlightRef.current = true;
      setLoading(true);
      setLoadError(null);

      try {
        const coreResults = await Promise.allSettled([
          fetchPublicSettings(),
          fetchAllDepartments(),
          fetchAllPersonnel(),
          fetchEvaluationsForStaff(profileRole, profileUid),
          fetchAllCommendations(profileRole, profileUid),
        ]);

        const errors: string[] = [];

        if (coreResults[0].status === 'fulfilled') setSettings(coreResults[0].value);
        else errors.push(formatFriendlyFirebaseError(coreResults[0].reason));

        if (coreResults[1].status === 'fulfilled') setDepartments(coreResults[1].value);
        else errors.push(formatFriendlyFirebaseError(coreResults[1].reason));

        if (coreResults[2].status === 'fulfilled') setPersonnel(coreResults[2].value);
        else errors.push(formatFriendlyFirebaseError(coreResults[2].reason));

        if (coreResults[3].status === 'fulfilled') setEvaluations(coreResults[3].value);
        else errors.push(formatFriendlyFirebaseError(coreResults[3].reason));

        if (coreResults[4].status === 'fulfilled') setCommendations(coreResults[4].value);
        else console.warn('Could not load commendations:', coreResults[4].reason);

        if (profileRole === 'admin') {
          const adminResults = await Promise.allSettled([
            fetchUsersAndInvites(),
            fetchAuditLogs(),
          ]);
          if (adminResults[0].status === 'fulfilled') {
            setUsers(adminResults[0].value.users);
            setInvites(adminResults[0].value.invites);
          } else {
            errors.push(formatFriendlyFirebaseError(adminResults[0].reason));
          }
          if (adminResults[1].status === 'fulfilled') {
            setLogs(adminResults[1].value);
          } else {
            console.warn('Could not load auditLogs:', adminResults[1].reason);
          }
        }

        if (errors.length > 0) {
          const uniqueFirst = errors[0];
          setLoadError(uniqueFirst);
          showToastRef.current(uniqueFirst, 'error');
        }

        if (notifyPublic) {
          onPublicChangedRef.current();
        }
      } catch (error) {
        const msg = formatFriendlyFirebaseError(error);
        setLoadError(msg);
        showToastRef.current(msg, 'error');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setInitialized(true);
      }
    },
    [profileUid, profileRole, profileStatus],
  );

  const refreshAfterMutation = useCallback(async () => {
    await loadData(true);
  }, [loadData]);

  useEffect(() => {
    if (isAuthorized && profileUid) {
      void loadData(false);
    }
  }, [isAuthorized, profileUid, loadData]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#4A090C] flex items-center justify-center text-white text-sm">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!isAuthorized || !profile) {
    return <AdminLoginPage onBackToPublic={onBackToPublic} />;
  }

  const pendingCount = evaluations.filter((e) => e.status === 'SUBMITTED').length;

  const menuItems: { key: AdminTabKey; label: string; icon: ReactNode; adminOnly?: boolean; badge?: number }[] = [
    { key: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'evaluations', label: 'Nhập thành tích tháng', icon: <FilePlus2 className="w-4 h-4" /> },
    { key: 'commendations', label: 'Bằng khen / Giấy khen', icon: <Award className="w-4 h-4" /> },
    {
      key: 'review',
      label: 'Duyệt thành tích',
      icon: <CheckSquare className="w-4 h-4" />,
      adminOnly: true,
      badge: pendingCount,
    },
    { key: 'publish', label: 'Công bố kết quả', icon: <Globe className="w-4 h-4" />, adminOnly: true },
    { key: 'personnel', label: 'Quản lý cán bộ', icon: <Users className="w-4 h-4" /> },
    { key: 'departments', label: 'Quản lý đơn vị', icon: <Building2 className="w-4 h-4" />, adminOnly: true },
    { key: 'users', label: 'Quản lý tài khoản', icon: <UserCog className="w-4 h-4" />, adminOnly: true },
    { key: 'audit', label: 'Nhật ký hoạt động', icon: <History className="w-4 h-4" />, adminOnly: true },
    { key: 'settings', label: 'Cấu hình hệ thống', icon: <Settings className="w-4 h-4" />, adminOnly: true },
  ];

  const visibleMenu = menuItems.filter((item) => !item.adminOnly || isAdmin);

  const handleSelectTab = (key: AdminTabKey) => {
    setActiveTab(key);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#7A1216] text-slate-200">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={onBackToPublic}
          className="flex items-center gap-2.5 text-left"
        >
          <EmblemIcon className="h-9 w-auto shrink-0" />
          <div className="leading-tight">
            <p className="font-serif text-sm font-semibold text-white">Quản trị viên</p>
            <p className="text-[11px] text-[#E5C158]">Kỹ thuật Bảo vệ</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleMenu.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectTab(item.key)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-white/12 text-[#E5C158]'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#E5C158] text-[#7A1216] font-semibold tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2">
        <div className="px-2 pb-2">
          <p className="text-sm font-medium text-white truncate">{profile.displayName}</p>
          <p className="text-xs text-slate-400 truncate">
            {isAdmin ? 'Quản trị viên (ADMIN)' : 'Người nhập liệu (DATA_ENTRY)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToPublic}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          Trang vinh danh công khai
        </button>
        <button
          type="button"
          onClick={signOut}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 rounded-lg"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Đóng thanh điều hướng"
            className="flex-1 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Mở menu quản trị"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#7A1216]"
          >
            <Menu className="w-5 h-5" />
            <span>Quản trị hệ thống</span>
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadData(false)}
              aria-label="Tải lại dữ liệu"
              className="p-1.5 text-slate-600 hover:text-[#7A1216] disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <span className="text-xs text-slate-500">
              {isAdmin ? 'ADMIN' : 'DATA_ENTRY'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <div className="hidden lg:flex items-center justify-between mb-6 pb-3 border-b border-slate-200/80 text-xs text-slate-500">
            <span>
              Khu vực quản trị · {isAdmin ? 'Quản trị viên (ADMIN)' : 'Người nhập liệu (DATA_ENTRY)'}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadData(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-[#7A1216] text-slate-700 hover:text-[#7A1216] rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
            </button>
          </div>

          {loadError && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadData(false)}
                className="font-semibold underline shrink-0"
              >
                Thử lại
              </button>
            </div>
          )}

          {!initialized && loading ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Đang tải dữ liệu quản trị...
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  actor={profile}
                  settings={settings}
                  departments={departments}
                  personnel={personnel}
                  evaluations={evaluations}
                  usersCount={users.length + invites.length}
                  onRefresh={refreshAfterMutation}
                  onNavigateTab={(t) => setActiveTab(t)}
                />
              )}
              {activeTab === 'evaluations' && (
                <EvaluationEntryTab
                  actor={profile}
                  settings={settings}
                  departments={departments}
                  personnel={personnel}
                  evaluations={evaluations}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'commendations' && (
                <CommendationsTab
                  actor={profile}
                  departments={departments}
                  commendations={commendations}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'review' && isAdmin && (
                <ReviewTab
                  actor={profile}
                  departments={departments}
                  personnel={personnel}
                  evaluations={evaluations}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'publish' && isAdmin && (
                <PublishTab
                  actor={profile}
                  settings={settings}
                  departments={departments}
                  personnel={personnel}
                  evaluations={evaluations}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'personnel' && (
                <PersonnelTab
                  actor={profile}
                  departments={departments}
                  personnel={personnel}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'departments' && isAdmin && (
                <DepartmentsTab
                  actor={profile}
                  departments={departments}
                  personnel={personnel}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'users' && isAdmin && (
                <UsersTab
                  actor={profile}
                  departments={departments}
                  users={users}
                  invites={invites}
                  onRefresh={refreshAfterMutation}
                />
              )}
              {activeTab === 'audit' && isAdmin && <AuditLogsTab logs={logs} />}
              {activeTab === 'settings' && isAdmin && (
                <SettingsTab
                  actor={profile}
                  settings={settings}
                  onRefresh={refreshAfterMutation}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
