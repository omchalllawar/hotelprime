import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  Bell,
  Boxes,
  CalendarCheck2,
  ClipboardCheck,
  ConciergeBell,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import {
  ADMIN_SECTION_PATHS,
  CUSTOMER_TAB_PATHS,
  buildPath,
  type AdminSection,
  type CustomerTab,
} from '../lib/router.ts';
import { getAllowedSections, type PortalSection } from '../shared/domain.ts';
import type { Notification, PublicUser } from '../shared/types.ts';
import { BillingView } from './BillingView.tsx';
import { BookingsView } from './BookingsView.tsx';
import { CustomerPortal } from './CustomerPortal.tsx';
import { CustomersView } from './CustomersView.tsx';
import { DashboardView } from './DashboardView.tsx';
import { FrontDeskView } from './FrontDeskView.tsx';
import { HousekeepingView } from './HousekeepingView.tsx';
import { InventoryView } from './InventoryView.tsx';
import { AuditView, ReportsView } from './ReportsAndAuditViews.tsx';
import { RestaurantView } from './RestaurantView.tsx';
import { RoomsView } from './RoomsView.tsx';
import { StaffView } from './StaffView.tsx';

const NAV_META: Record<PortalSection, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard },
  frontdesk: { label: 'Check-in / Out', icon: ConciergeBell },
  bookings: { label: 'Reservations', icon: CalendarCheck2 },
  rooms: { label: 'Rooms', icon: BedDouble },
  customers: { label: 'Customers', icon: Users },
  billing: { label: 'Billing & GST', icon: Receipt },
  restaurant: { label: 'Restaurant', icon: UtensilsCrossed },
  housekeeping: { label: 'Housekeeping', icon: ClipboardCheck },
  staff: { label: 'Staff & HR', icon: UserCheck },
  inventory: { label: 'Inventory', icon: Boxes },
  reports: { label: 'Reports', icon: BarChart3 },
  audit: { label: 'Audit & Roles', icon: ShieldCheck },
  customer_portal: { label: 'My Stays', icon: CalendarCheck2 },
};

const CUSTOMER_NAV: Array<{
  tab: CustomerTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { tab: 'bookings', label: 'My Reservations', icon: CalendarCheck2 },
  { tab: 'invoices', label: 'Invoices & Payments', icon: FileText },
  { tab: 'profile', label: 'Profile & ID', icon: UserCircle2 },
];

export function PortalShell({
  user,
  activeSection,
  activeCustomerTab = 'bookings',
  onNavigatePath,
  onLogout,
  onGoPublic,
  onNotify,
}: {
  user: PublicUser;
  activeSection: PortalSection;
  activeCustomerTab?: CustomerTab;
  onNavigatePath: (path: string) => void;
  onLogout: () => void;
  onGoPublic: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const allowed = getAllowedSections(user.role);
  const isCustomer = user.role === 'CUSTOMER';
  const section: PortalSection = allowed.includes(activeSection)
    ? activeSection
    : (allowed[0] ?? 'dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get<{ notifications: Notification[] }>('/api/notifications');
      setNotifications(res.notifications || []);
    } catch {
      // silent background check
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [user.id, user.role, loadNotifications]);

  const markRead = async (id: number) => {
    await api.post(`/api/notifications/${id}/read`).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navigateSection = (next: PortalSection) => {
    if (allowed.includes(next)) {
      onNavigatePath(buildPath(next));
      setSidebarOpen(false);
    }
  };

  const navigateCustomerTab = (tab: CustomerTab) => {
    onNavigatePath(CUSTOMER_TAB_PATHS[tab]);
    setSidebarOpen(false);
  };

  const currentBreadcrumbLabel = isCustomer
    ? CUSTOMER_NAV.find((c) => c.tab === activeCustomerTab)?.label ?? 'My Reservations'
    : NAV_META[section].label;

  const renderSection = () => {
    switch (section) {
      case 'dashboard':
        return <DashboardView onNavigate={navigateSection} onNotify={onNotify} />;
      case 'rooms':
        return <RoomsView user={user} onNotify={onNotify} />;
      case 'bookings':
        return <BookingsView onNotify={onNotify} />;
      case 'customers':
        return <CustomersView onNotify={onNotify} />;
      case 'frontdesk':
        return <FrontDeskView onNotify={onNotify} />;
      case 'billing':
        return <BillingView onNotify={onNotify} />;
      case 'restaurant':
        return <RestaurantView onNotify={onNotify} />;
      case 'housekeeping':
        return <HousekeepingView onNotify={onNotify} />;
      case 'staff':
        return <StaffView onNotify={onNotify} />;
      case 'inventory':
        return <InventoryView onNotify={onNotify} />;
      case 'reports':
        return <ReportsView onNotify={onNotify} />;
      case 'audit':
        return <AuditView onNotify={onNotify} />;
      case 'customer_portal':
        return (
          <CustomerPortal
            user={user}
            activeTab={activeCustomerTab}
            onGoPublic={onGoPublic}
            onNotify={onNotify}
          />
        );
    }
  };

  const SidebarBody = (
    <div className="flex flex-col h-full bg-[#0A101F] border-r border-slate-800/90">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onGoPublic}
          className="font-display text-lg font-bold tracking-tight text-white cursor-pointer"
        >
          HotelPrime
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Portal Navigation">
        {isCustomer
          ? CUSTOMER_NAV.map((item) => {
              const Icon = item.icon;
              const href = CUSTOMER_TAB_PATHS[item.tab];
              const active = activeCustomerTab === item.tab;
              return (
                <a
                  key={item.tab}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateCustomerTab(item.tab);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-violet-600/20 text-violet-200 border border-violet-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </a>
              );
            })
          : allowed.map((key) => {
              const meta = NAV_META[key];
              const Icon = meta.icon;
              const active = section === key;
              const href =
                key === 'customer_portal'
                  ? CUSTOMER_TAB_PATHS.bookings
                  : ADMIN_SECTION_PATHS[key as AdminSection];
              return (
                <a
                  key={key}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateSection(key);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-violet-600/20 text-violet-200 border border-violet-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{meta.label}</span>
                </a>
              );
            })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-2 shrink-0">
        <button
          type="button"
          onClick={onGoPublic}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <Globe className="w-4 h-4 shrink-0" />
          Public Website
        </button>
        <div className="px-3 py-2 border-t border-slate-800/60">
          <p className="text-xs font-medium text-white truncate">{user.fullName}</p>
          <p className="text-[11px] text-slate-400 truncate">{user.roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {SidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{SidebarBody}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-400 truncate">
              <span>{user.roleLabel}</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-white font-medium">{currentBreadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              aria-label="Toggle notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-violet-500" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] rounded-2xl border border-slate-800 bg-[#0F1629] shadow-2xl p-4 z-50">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-white">Notifications</p>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">No notifications right now.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markRead(n.id);
                          setNotifOpen(false);
                          if (allowed.includes(n.linkSection as PortalSection)) {
                            navigateSection(n.linkSection as PortalSection);
                          }
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          n.isRead
                            ? 'border-slate-800/60 bg-transparent text-slate-400'
                            : 'border-violet-500/30 bg-violet-500/5 text-slate-200'
                        }`}
                      >
                        <p className="font-medium text-white">{n.title}</p>
                        <p className="text-slate-400 mt-0.5 leading-snug">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="hidden sm:block text-right">
              <p className="text-xs font-medium text-white leading-tight">{user.fullName}</p>
              <p className="text-[11px] text-slate-400 leading-tight">{user.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
