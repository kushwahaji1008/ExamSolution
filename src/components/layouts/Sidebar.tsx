import { NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  Database,
  Eye,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  PlaySquare,
  Radio,
  ShieldAlert,
  Trophy,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn, getRoleLabel, isAdminRole, isStaffRole } from '@/lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  visible: boolean;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}) {
  const { user } = useAuth();
  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const sections: Array<{ heading: string; items: NavItem[] }> = [
    {
      heading: 'Overview',
      items: [
        { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, visible: true },
        { label: 'Courses', to: '/courses', icon: BookOpen, visible: true },
        { label: 'Video Classes', to: '/video-classes', icon: PlaySquare, visible: true },
        { label: 'Live Classes', to: '/live-classes', icon: Radio, visible: true },
      ],
    },
    {
      heading: 'Assessments',
      items: [
        { label: staff ? 'Exams & Series' : 'Exam Series', to: '/exams', icon: staff ? ClipboardCheck : Layers, visible: true },
        { label: 'Question Bank', to: '/question-bank', icon: Database, visible: staff },
        { label: 'Results & Certs', to: '/results', icon: Award, visible: true },
        { label: 'Ranks & Top 15', to: '/ranks', icon: Trophy, visible: true },
        { label: 'Proctoring', to: '/proctoring', icon: Eye, visible: staff },
      ],
    },
    {
      heading: 'Account & Insights',
      items: [
        { label: 'Analytics & Reports', to: '/analytics', icon: BarChart3, visible: true },
        { label: 'Wallet & Access', to: '/wallet', icon: Wallet, visible: true },
        { label: 'Notifications', to: '/notifications', icon: Bell, visible: true },
        { label: 'Profile & Security', to: '/profile', icon: UserCog, visible: true },
      ],
    },
    {
      heading: 'Administration & Help',
      items: [
        { label: 'User Management', to: '/admin/users', icon: Users, visible: admin },
        { label: 'Verify Certificate', to: '/verify-certificate', icon: ShieldAlert, visible: true },
        { label: 'Contact & Requests', to: '/contact', icon: HelpCircle, visible: true },
      ],
    },
  ];

  const renderLinks = (isMobile: boolean) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {sections.map((section) => {
        const visibleItems = section.items.filter((i) => i.visible);
        if (visibleItems.length === 0) return null;

        return (
          <div key={section.heading}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.heading}
              </p>
            )}
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={isMobile ? onCloseMobile : undefined}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                        collapsed && !isMobile && 'justify-center px-2',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:flex dark:border-slate-800 dark:bg-slate-900',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">ExamSolution</p>
                <p className="truncate text-[11px] font-medium text-slate-400">
                  {user ? getRoleLabel(user.role) : 'Portal'}
                </p>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        {renderLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">ExamSolution</p>
                  <p className="text-[11px] text-slate-400">
                    {user ? getRoleLabel(user.role) : 'Portal'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks(true)}
          </aside>
        </div>
      )}
    </>
  );
}
