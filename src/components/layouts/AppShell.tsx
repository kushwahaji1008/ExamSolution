import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useNotificationHub } from '@/hooks/useNotificationHub';
import { usePresenceHeartbeat } from '@/hooks/usePresenceHeartbeat';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  // Connect real-time NotificationHub and PresenceHub heartbeats inside authenticated workspace
  useNotificationHub();
  usePresenceHeartbeat();

  // Ensure private workspace routes default to noindex when not handled by public catalog pages
  useEffect(() => {
    const isPublicCatalog =
      pathname.startsWith('/courses') ||
      pathname.startsWith('/exams/series') ||
      pathname === '/exams' ||
      pathname === '/contact';
    if (!isPublicCatalog && typeof document !== 'undefined') {
      const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (robots) robots.setAttribute('content', 'noindex, nofollow');
    }
  }, [pathname]);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
