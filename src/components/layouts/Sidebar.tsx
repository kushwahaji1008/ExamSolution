import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  Database,
  Eye,
  Flame,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  PlaySquare,
  Radio,
  Settings,
  Shield,
  ShieldAlert,
  Trophy,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types/auth.types';
import { cn, getRoleLabel } from '@/lib/utils';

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
  const role = Number(user?.role ?? UserRole.Student);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const sections: Array<{ heading: string; items: NavItem[] }> =
    role === UserRole.SuperAdmin
      ? [
          {
            heading: 'Super Admin Control',
            items: [
              { label: 'System Dashboard', to: '/super-admin/dashboard', icon: LayoutDashboard, visible: true },
              { label: 'Admins & Users', to: '/super-admin/admins', icon: Users, visible: true },
              { label: 'Connections Audit', to: '/super-admin/connections', icon: Link2, visible: true },
              { label: 'Database Health', to: '/super-admin/database', icon: Database, visible: true },
              { label: 'Security Center', to: '/super-admin/security', icon: Shield, visible: true },
              { label: 'Platform Rules', to: '/super-admin/settings', icon: Settings, visible: true },
            ],
          },
          {
            heading: 'Platform Catalog & Insights',
            items: [
              { label: 'Live Monitoring', to: '/admin/live-monitoring', icon: Activity, visible: true },
              { label: 'Courses & Series', to: '/courses', icon: BookOpen, visible: true },
              { label: 'Exams & Question Bank', to: '/question-bank', icon: ClipboardCheck, visible: true },
              { label: 'Analytics', to: '/analytics', icon: BarChart3, visible: true },
              { label: 'Notifications', to: '/notifications', icon: Bell, visible: true },
              { label: 'Profile', to: '/profile', icon: UserCog, visible: true },
            ],
          },
        ]
      : role === UserRole.Admin
        ? [
            {
              heading: 'Admin Workspace',
              items: [
                { label: 'Admin Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, visible: true },
                { label: 'Live Monitoring', to: '/admin/live-monitoring', icon: Activity, visible: true },
                { label: 'Connected Teachers', to: '/admin/teachers', icon: UserCheck, visible: true },
                { label: 'Teacher Connections', to: '/admin/connections', icon: Link2, visible: true },
                { label: 'Students Tracking', to: '/admin/students', icon: GraduationCap, visible: true },
              ],
            },
            {
              heading: 'Content & Operations',
              items: [
                { label: 'User Directory', to: '/admin/users', icon: Users, visible: true },
                { label: 'Courses', to: '/courses', icon: BookOpen, visible: true },
                { label: 'Exam Series', to: '/exams', icon: Layers, visible: true },
                { label: 'Question Bank', to: '/question-bank', icon: Database, visible: true },
                { label: 'Results & Certs', to: '/results', icon: Award, visible: true },
                { label: 'Analytics', to: '/analytics', icon: BarChart3, visible: true },
              ],
            },
            {
              heading: 'Account',
              items: [
                { label: 'Notifications', to: '/notifications', icon: Bell, visible: true },
                { label: 'Profile & Security', to: '/profile', icon: UserCog, visible: true },
              ],
            },
          ]
        : role === UserRole.Teacher
          ? [
              {
                heading: 'Teacher Studio',
                items: [
                  { label: 'Teacher Dashboard', to: '/teacher/dashboard', icon: LayoutDashboard, visible: true },
                  { label: 'My Courses', to: '/teacher/courses', icon: BookOpen, visible: true },
                  { label: 'Exam Series', to: '/teacher/exams', icon: Layers, visible: true },
                  { label: 'Question Bank', to: '/teacher/question-bank', icon: Database, visible: true },
                  { label: 'My Students', to: '/teacher/students', icon: Users, visible: true },
                  { label: 'Admin Connections', to: '/teacher/connections', icon: Link2, visible: true },
                ],
              },
              {
                heading: 'Delivery & Evaluation',
                items: [
                  { label: 'Live Classes', to: '/live-classes', icon: Radio, visible: true },
                  { label: 'Results & Grading', to: '/teacher/results', icon: Award, visible: true },
                  { label: 'Proctoring', to: '/teacher/proctoring', icon: Eye, visible: true },
                  { label: 'Analytics', to: '/teacher/analytics', icon: BarChart3, visible: true },
                ],
              },
              {
                heading: 'Account',
                items: [
                  { label: 'Notifications', to: '/notifications', icon: Bell, visible: true },
                  { label: 'Profile & Security', to: '/profile', icon: UserCog, visible: true },
                ],
              },
            ]
          : [
              {
                heading: 'Learning',
                items: [
                  { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard, visible: true },
                  { label: 'Study Tracker', to: '/student/study', icon: Flame, visible: true },
                  { label: 'Leaderboard', to: '/student/leaderboard', icon: Trophy, visible: true },
                  { label: 'Courses', to: '/student/courses', icon: BookOpen, visible: true },
                  { label: 'Exam Series', to: '/student/exam-series', icon: Layers, visible: true },
                  { label: 'Video & Live Classes', to: '/video-classes', icon: PlaySquare, visible: true },
                ],
              },
              {
                heading: 'Assessments & Progress',
                items: [
                  { label: 'Results & Certs', to: '/student/results', icon: Award, visible: true },
                  { label: 'Exam Ranks & Top 15', to: '/ranks', icon: ClipboardCheck, visible: true },
                  { label: 'Wallet & Coins', to: '/wallet', icon: Wallet, visible: true },
                ],
              },
              {
                heading: 'Account & Support',
                items: [
                  { label: 'Notifications', to: '/notifications', icon: Bell, visible: true },
                  { label: 'Profile & Security', to: '/profile', icon: UserCog, visible: true },
                  { label: 'Verify Certificate', to: '/verify-certificate', icon: ShieldAlert, visible: true },
                  { label: 'Contact & Requests', to: '/contact', icon: HelpCircle, visible: true },
                ],
              },
            ];

  const renderLinks = (isMobile: boolean) => (
    <nav aria-label={isMobile ? 'Mobile Navigation' : 'Sidebar Navigation'} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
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
          'hidden h-dvh shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:flex dark:border-slate-800 dark:bg-slate-900',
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
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">ExamSolution</p>
                  <p className="truncate text-[11px] text-slate-400">
                    {user ? getRoleLabel(user.role) : 'Portal'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
