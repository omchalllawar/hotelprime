import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminAuthPage } from './components/AdminAuthPage.tsx';
import { CustomerAuthPage } from './components/CustomerAuthPage.tsx';
import { PortalShell } from './components/PortalShell.tsx';
import { PublicWebsite } from './components/PublicWebsite.tsx';
import { ToastStack, type ToastKind, type ToastMessage } from './components/Ui.tsx';
import { api, setAuthToken } from './lib/api.ts';
import { buildPath, useAppRouter } from './lib/router.ts';
import { getAllowedSections } from './shared/domain.ts';
import type { PublicUser } from './shared/types.ts';

export default function App() {
  const { route, navigate } = useAppRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeq = useRef(1);

  const notify = useCallback((kind: ToastKind, text: string) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    api
      .get<{ user: PublicUser | null }>('/api/auth/me')
      .then((res) => {
        if (res.user) {
          setUser(res.user);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  // Enforce strict URL-based guards between Public, Customer, and Staff/Admin portals
  useEffect(() => {
    if (!authChecked) return;

    if (route.kind === 'customer_portal') {
      if (!user) {
        navigate('/login', { replace: true });
      } else if (user.role !== 'CUSTOMER') {
        const first = getAllowedSections(user.role)[0] ?? 'dashboard';
        navigate(buildPath(first), { replace: true });
      }
      return;
    }

    if (route.kind === 'admin_portal') {
      if (!user) {
        navigate('/admin/login', { replace: true });
      } else if (user.role === 'CUSTOMER') {
        notify('info', 'Staff Portal requires a staff account.');
        navigate('/customer/bookings', { replace: true });
      } else {
        const allowed = getAllowedSections(user.role);
        if (!allowed.includes(route.section)) {
          navigate(buildPath(allowed[0] ?? 'dashboard'), { replace: true });
        }
      }
      return;
    }

    if ((route.kind === 'customer_login' || route.kind === 'customer_register') && user?.role === 'CUSTOMER') {
      navigate('/customer/bookings', { replace: true });
      return;
    }

    if (route.kind === 'admin_login' && user && user.role !== 'CUSTOMER') {
      const first = getAllowedSections(user.role)[0] ?? 'dashboard';
      navigate(buildPath(first), { replace: true });
    }
  }, [authChecked, route, user, navigate, notify]);

  const handleCustomerAuthSuccess = (signedIn: PublicUser) => {
    setUser(signedIn);
    navigate('/customer/bookings', { replace: true });
    notify('success', `Welcome back, ${signedIn.fullName}.`);
  };

  const handleAdminAuthSuccess = (signedIn: PublicUser) => {
    setUser(signedIn);
    const first = getAllowedSections(signedIn.role)[0] ?? 'dashboard';
    navigate(buildPath(first), { replace: true });
    notify('success', `Signed in as ${signedIn.fullName} (${signedIn.roleLabel}).`);
  };

  const handleLogout = async () => {
    const wasStaff = user && user.role !== 'CUSTOMER';
    await api.post('/api/auth/logout').catch(() => {});
    setAuthToken(null);
    setUser(null);
    navigate(wasStaff ? '/admin/login' : '/login', { replace: true });
    notify('info', 'Signed out safely.');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
        <p className="font-display text-xl font-bold text-white tracking-tight">HotelPrime</p>
      </div>
    );
  }

  let content: React.ReactNode;

  if (route.kind === 'customer_login') {
    content = (
      <CustomerAuthPage
        mode="login"
        onSuccess={handleCustomerAuthSuccess}
        onNavigate={navigate}
      />
    );
  } else if (route.kind === 'customer_register') {
    content = (
      <CustomerAuthPage
        mode="register"
        onSuccess={handleCustomerAuthSuccess}
        onNavigate={navigate}
      />
    );
  } else if (route.kind === 'admin_login') {
    content = (
      <AdminAuthPage
        onSuccess={handleAdminAuthSuccess}
        onNavigate={navigate}
      />
    );
  } else if (route.kind === 'customer_portal' && user && user.role === 'CUSTOMER') {
    content = (
      <PortalShell
        user={user}
        activeSection="customer_portal"
        activeCustomerTab={route.tab}
        onNavigatePath={navigate}
        onLogout={handleLogout}
        onGoPublic={() => navigate('/')}
        onNotify={notify}
      />
    );
  } else if (route.kind === 'admin_portal' && user && user.role !== 'CUSTOMER') {
    content = (
      <PortalShell
        user={user}
        activeSection={route.section}
        onNavigatePath={navigate}
        onLogout={handleLogout}
        onGoPublic={() => navigate('/')}
        onNotify={notify}
      />
    );
  } else if (route.kind === 'public') {
    content = (
      <PublicWebsite
        page={route.page}
        user={user}
        onNavigate={navigate}
        onNotify={notify}
      />
    );
  } else {
    content = (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
        <p className="text-xs text-slate-400">Redirecting…</p>
      </div>
    );
  }

  return (
    <>
      {content}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
