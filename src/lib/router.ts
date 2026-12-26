import { useCallback, useEffect, useState } from 'react';
import type { PortalSection } from '../shared/domain.ts';

export type PublicPage = 'home' | 'suites' | 'dining' | 'experiences' | 'reviews' | 'contact';
export type CustomerTab = 'bookings' | 'invoices' | 'profile';
export type AdminSection = Exclude<PortalSection, 'customer_portal'>;

export type AppRoute =
  | { kind: 'public'; page: PublicPage }
  | { kind: 'customer_login' }
  | { kind: 'customer_register' }
  | { kind: 'admin_login' }
  | { kind: 'customer_portal'; tab: CustomerTab }
  | { kind: 'admin_portal'; section: AdminSection };

export const PUBLIC_PAGE_PATHS: Record<PublicPage, string> = {
  home: '/',
  suites: '/suites',
  dining: '/dining',
  experiences: '/experiences',
  reviews: '/reviews',
  contact: '/contact',
};

export const CUSTOMER_TAB_PATHS: Record<CustomerTab, string> = {
  bookings: '/customer/bookings',
  invoices: '/customer/invoices',
  profile: '/customer/profile',
};

export const ADMIN_SECTION_PATHS: Record<AdminSection, string> = {
  dashboard: '/admin/dashboard',
  frontdesk: '/admin/frontdesk',
  bookings: '/admin/bookings',
  rooms: '/admin/rooms',
  customers: '/admin/customers',
  billing: '/admin/billing',
  restaurant: '/admin/restaurant',
  housekeeping: '/admin/housekeeping',
  staff: '/admin/staff',
  inventory: '/admin/inventory',
  reports: '/admin/reports',
  audit: '/admin/audit',
};

const ADMIN_SECTION_SET = new Set<string>(Object.keys(ADMIN_SECTION_PATHS));

export function normalizePathname(raw: string): string {
  const clean = raw.split('?')[0].split('#')[0].trim();
  if (!clean || clean === '/') return '/';
  const withSlash = clean.startsWith('/') ? clean : `/${clean}`;
  return withSlash.length > 1 && withSlash.endsWith('/') ? withSlash.slice(0, -1) : withSlash;
}

export function parseRoute(pathname: string): AppRoute {
  const path = normalizePathname(pathname).toLowerCase();

  // Public pages
  if (path === '/' || path === '/home') return { kind: 'public', page: 'home' };
  if (path === '/suites' || path === '/rooms') return { kind: 'public', page: 'suites' };
  if (path === '/dining' || path === '/restaurant') return { kind: 'public', page: 'dining' };
  if (path === '/experiences' || path === '/spa') return { kind: 'public', page: 'experiences' };
  if (path === '/reviews') return { kind: 'public', page: 'reviews' };
  if (path === '/contact') return { kind: 'public', page: 'contact' };

  // Separate authentication pages
  if (path === '/login' || path === '/customer/login' || path === '/guest/login') {
    return { kind: 'customer_login' };
  }
  if (path === '/register' || path === '/customer/register' || path === '/guest/register') {
    return { kind: 'customer_register' };
  }
  if (path === '/admin/login' || path === '/staff/login') {
    return { kind: 'admin_login' };
  }

  // Customer portal pages
  if (path === '/customer' || path === '/customer/bookings') {
    return { kind: 'customer_portal', tab: 'bookings' };
  }
  if (path === '/customer/invoices') {
    return { kind: 'customer_portal', tab: 'invoices' };
  }
  if (path === '/customer/profile') {
    return { kind: 'customer_portal', tab: 'profile' };
  }

  // Admin / Staff portal pages
  if (path === '/admin' || path === '/staff') {
    return { kind: 'admin_portal', section: 'dashboard' };
  }
  if (path.startsWith('/admin/')) {
    const seg = path.slice('/admin/'.length).split('/')[0];
    if (ADMIN_SECTION_SET.has(seg)) {
      return { kind: 'admin_portal', section: seg as AdminSection };
    }
    return { kind: 'admin_portal', section: 'dashboard' };
  }
  if (path.startsWith('/staff/')) {
    const seg = path.slice('/staff/'.length).split('/')[0];
    if (ADMIN_SECTION_SET.has(seg)) {
      return { kind: 'admin_portal', section: seg as AdminSection };
    }
    return { kind: 'admin_portal', section: 'dashboard' };
  }

  return { kind: 'public', page: 'home' };
}

export function buildPath(section: PortalSection): string {
  if (section === 'customer_portal') return CUSTOMER_TAB_PATHS.bookings;
  return ADMIN_SECTION_PATHS[section] ?? '/admin/dashboard';
}

export function useAppRouter() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const target = normalizePathname(to);
    if (typeof window !== 'undefined') {
      if (opts?.replace) {
        window.history.replaceState({}, '', target);
      } else if (normalizePathname(window.location.pathname) !== target) {
        window.history.pushState({}, '', target);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setPathname(target);
  }, []);

  return {
    pathname,
    route: parseRoute(pathname),
    navigate,
  };
}
