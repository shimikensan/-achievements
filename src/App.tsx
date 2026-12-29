import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EmblemIcon } from './components/EmblemLogo';
import { PublicHeader, type PublicRoute } from './components/public/PublicHeader';
import { PublicHomePage } from './components/public/PublicHomePage';
import { PersonDetailView } from './components/public/PersonDetailView';
import { MonthLookupView } from './components/public/MonthLookupView';
import { AboutView } from './components/public/AboutView';
import { AdminShell } from './components/admin/AdminShell';
import { testConnection } from './lib/firebase';
import { formatFriendlyFirebaseError } from './lib/firestoreErrors';
import { fetchPublicData, type PublicDashboardBundle } from './lib/firestoreService';
import { DEFAULT_SETTINGS_VALUES } from './lib/kpi';

const INITIAL_BUNDLE: PublicDashboardBundle = {
  settings: { ...DEFAULT_SETTINGS_VALUES, updatedAt: null },
  departments: [],
  personnel: [],
  kpiCriteria: [],
  publishedEvaluations: [],
  publishedCommendations: [],
};

function AppRouter() {
  const { isAuthorized } = useAuth();
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => window.location.pathname === '/admin' || window.location.hash === '#/admin',
  );
  const [publicRoute, setPublicRoute] = useState<PublicRoute>('home');
  const [selectedEvalId, setSelectedEvalId] = useState<string | null>(null);

  const [bundle, setBundle] = useState<PublicDashboardBundle>(INITIAL_BUNDLE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPublicData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicData();
      setBundle(data);
    } catch (err) {
      setError(formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void testConnection().then((res) => {
      if (res.offline) {
        setError('Thiết bị đang ngoại tuyến hoặc chưa thể kết nối tới cơ sở dữ liệu Firebase.');
      }
    });
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(
        window.location.pathname === '/admin' || window.location.hash === '#/admin',
      );
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const openAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToPublic = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    setSelectedEvalId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePublicNavigate = (route: PublicRoute) => {
    setSelectedEvalId(null);
    setPublicRoute(route);
    if (route === 'honorees') {
      window.setTimeout(() => {
        document.getElementById('danh-sach-vinh-danh')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const selectedEvaluation = useMemo(
    () => bundle.publishedEvaluations.find((e) => e.id === selectedEvalId) || null,
    [bundle.publishedEvaluations, selectedEvalId],
  );

  const selectedPerson = useMemo(
    () =>
      selectedEvaluation
        ? bundle.personnel.find((p) => p.id === selectedEvaluation.personnelId)
        : undefined,
    [bundle.personnel, selectedEvaluation],
  );

  const selectedDept = useMemo(
    () =>
      selectedEvaluation
        ? bundle.departments.find((d) => d.id === selectedEvaluation.departmentId)
        : undefined,
    [bundle.departments, selectedEvaluation],
  );

  const historyForPerson = useMemo(
    () =>
      selectedEvaluation
        ? bundle.publishedEvaluations.filter(
            (e) => e.personnelId === selectedEvaluation.personnelId,
          )
        : [],
    [bundle.publishedEvaluations, selectedEvaluation],
  );

  if (isAdminRoute) {
    return (
      <AdminShell
        onBackToPublic={backToPublic}
        onPublicDataChanged={loadPublicData}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F5]">
      <PublicHeader
        activeRoute={selectedEvaluation ? 'honorees' : publicRoute}
        onNavigate={handlePublicNavigate}
        onOpenAdmin={openAdmin}
        isSignedIn={isAuthorized}
      />

      <main className="flex-1">
        {selectedEvaluation ? (
          <PersonDetailView
            evaluation={selectedEvaluation}
            person={selectedPerson}
            department={selectedDept}
            allPublishedForPerson={historyForPerson}
            onBack={() => {
              setSelectedEvalId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectEvaluation={(id) => {
              setSelectedEvalId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : publicRoute === 'archive' ? (
          <MonthLookupView
            departments={bundle.departments}
            personnel={bundle.personnel}
            publishedEvaluations={bundle.publishedEvaluations}
            onSelectEvaluation={(id) => {
              setSelectedEvalId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : publicRoute === 'about' ? (
          <AboutView settings={bundle.settings} kpiCriteria={bundle.kpiCriteria} />
        ) : (
          <PublicHomePage
            settings={bundle.settings}
            departments={bundle.departments}
            personnel={bundle.personnel}
            publishedEvaluations={bundle.publishedEvaluations}
            publishedCommendations={bundle.publishedCommendations}
            loading={loading}
            error={error}
            onRetry={loadPublicData}
            onSelectEvaluation={(id) => {
              setSelectedEvalId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAdmin={openAdmin}
          />
        )}
      </main>

      <footer className="bg-[#7A1216] text-slate-200 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <EmblemIcon className="h-11 w-auto shrink-0" />
            <div>
              <p className="font-serif text-base font-semibold text-white">
                {bundle.settings.applicationName}
              </p>
              <p className="text-xs text-amber-100/80 mt-0.5">
                {bundle.settings.organizationName} · {bundle.settings.slogan}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-amber-100/80">
            <button
              type="button"
              onClick={() => handlePublicNavigate('home')}
              className="hover:text-[#E5C158] transition-colors"
            >
              Trang chủ
            </button>
            <button
              type="button"
              onClick={() => handlePublicNavigate('archive')}
              className="hover:text-[#E5C158] transition-colors"
            >
              Tra cứu theo tháng
            </button>
            <button
              type="button"
              onClick={() => handlePublicNavigate('about')}
              className="hover:text-[#E5C158] transition-colors"
            >
              Giới thiệu
            </button>
            <button
              type="button"
              onClick={openAdmin}
              className="hover:text-[#E5C158] transition-colors"
            >
              Quản trị nội bộ
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 border-t border-white/10 text-center">
          <p className="text-xs font-medium tracking-wide text-[#E5C158]">
            VanBien@Copyright
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
