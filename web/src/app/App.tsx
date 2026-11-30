import { useTranslation } from 'react-i18next';
import {
  Navigate,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  createBrowserRouter,
  useLocation,
} from 'react-router-dom';
import ExamWidget from '../components/ExamWidget';
import Nav from '../components/Nav';
import { Loading } from '../components/Status';
import ui from '../components/ui.module.css';
import { initAuth, useAuth } from '../lib/auth';
import { cx } from '../lib/cx';
import Login from '../pages/Login';
import Account from '../pages/Account';
import Dashboard from '../pages/Dashboard';
import ExamEE from '../pages/ExamEE';
import ExamEO from '../pages/ExamEO';
import ExamMcq from '../pages/ExamMcq';
import History from '../pages/History';
import Result from '../pages/Result';
import SkillListMcq from '../pages/SkillListMcq';
import SkillListWrite from '../pages/SkillListWrite';

function AppLayout() {
  return (
    <>
      <Nav />
      <main>
        <Outlet />
      </main>
      <ExamWidget />
    </>
  );
}

function AuthPending() {
  const { t } = useTranslation();
  const status = useAuth((state) => state.status);
  if (status === 'loading') return <Loading />;
  return (
    <div style={{ textAlign: 'center' }}>
      <Loading failed message={t('err_server_error')} />
      <button type="button" className={cx(ui.btn, ui.solid)} style={{ marginTop: -72 }} onClick={() => void initAuth()}>
        {t('retry')}
      </button>
    </div>
  );
}

function RequireAuth() {
  const status = useAuth((state) => state.status);
  const location = useLocation();
  if (status === 'loading' || status === 'unreachable') return <AuthPending />;
  if (status === 'anon') {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet />;
}

function PublicOnly() {
  const status = useAuth((state) => state.status);
  if (status === 'loading' || status === 'unreachable') return <AuthPending />;
  return <Login />;
}

function Root() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <PublicOnly /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', element: <Dashboard /> },
              { path: '/history', element: <History /> },
              { path: '/ce', element: <SkillListMcq key="CE" skill="CE" /> },
              { path: '/co', element: <SkillListMcq key="CO" skill="CO" /> },
              { path: '/ee', element: <SkillListWrite key="EE" skill="EE" /> },
              { path: '/eo', element: <SkillListWrite key="EO" skill="EO" /> },
              { path: '/account/:tab?', element: <Account /> },
            ],
          },
          { path: '/ce/:serie', element: <ExamMcq key="CE" skill="CE" /> },
          { path: '/co/:serie', element: <ExamMcq key="CO" skill="CO" /> },
          { path: '/ee/:session/:combo', element: <ExamEE /> },
          { path: '/eo/:session/:combo', element: <ExamEO /> },
          { path: '/result/:attemptId', element: <Result /> },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
