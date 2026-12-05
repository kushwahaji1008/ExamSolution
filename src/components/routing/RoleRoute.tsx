import { Navigate, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/auth.types';
import { getRolePortalHome } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useNavigate } from 'react-router-dom';

export function RoleRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/login" replace />;

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="py-12">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-rose-500" />}
          title="Access Restricted"
          description="Your current role does not have permission to view this section."
          action={
            <Button onClick={() => navigate(getRolePortalHome(user.role))} variant="primary">
              Return to My Portal
            </Button>
          }
        />
      </div>
    );
  }

  return <Outlet />;
}
