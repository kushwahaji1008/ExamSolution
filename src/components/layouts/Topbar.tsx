import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronDown,
  Coins,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCog,
  Wallet,
} from 'lucide-react';
import { notificationsApi } from '@/api/notifications.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { queryKeys } from '@/lib/queryClient';
import { getRoleLabel } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const { data: unread } = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: notificationsApi.getUnreadCount,
    enabled: Boolean(user),
    refetchInterval: 45_000,
  });

  const { data: wallet } = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
    enabled: Boolean(user),
  });

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
            ID: <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{user?.userId}</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <Link
          to="/wallet"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 sm:h-9 sm:px-3 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <Coins className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="max-w-[76px] truncate sm:max-w-none">{wallet ? wallet.balance.toLocaleString() : '—'}</span>
          <span className="hidden sm:inline">Coins</span>
        </Link>

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Bell className="h-4 w-4" />
          {(unread?.count ?? 0) > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
              {unread!.count > 99 ? '99+' : unread!.count}
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="User profile menu"
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1 pr-2 pl-1.5 transition-colors hover:bg-slate-50 sm:h-auto sm:gap-2 sm:pr-2.5 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <Avatar name={user?.fullName ?? 'User'} src={user?.profilePicture} size="sm" />
            <div className="hidden text-left md:block">
              <p className="max-w-[130px] truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                {user?.fullName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {user ? getRoleLabel(user.role) : ''}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div
                role="menu"
                className="absolute right-0 z-20 mt-2 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user?.fullName}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                  {user?.userId && (
                    <p className="mt-1 font-mono text-[11px] text-slate-400 sm:hidden">
                      ID: {user.userId} · {getRoleLabel(user.role)}
                    </p>
                  )}
                </div>
                <Link
                  to="/profile"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <UserCog className="h-4 w-4 text-slate-400" />
                  Profile &amp; Security
                </Link>
                <Link
                  to="/wallet"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Wallet className="h-4 w-4 text-slate-400" />
                  Wallet &amp; Enrollments
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="mt-1 flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
