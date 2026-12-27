import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { HelpModal } from './HelpModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function AppShell({
  navSections = [],
  roleLabel,
  basePath,
  routeLabels = {},
  topbarExtra,
  profileMenuExtras = [],
}) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        setCollapsed(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const breadcrumbs = useMemo(() => {
    const root = { label: roleLabel, to: basePath };
    const currentLabel = routeLabels[location.pathname];
    if (currentLabel) {
      if (location.pathname === basePath) {
        return [{ label: roleLabel, to: basePath }, { label: 'Dashboard' }];
      }
      return [root, { label: currentLabel }];
    }
    if (location.pathname.startsWith('/reception/patients/')) {
      return [
        root,
        { label: 'Patient List', to: '/reception/patients' },
        { label: 'Patient Profile' },
      ];
    }
    if (location.pathname.startsWith('/doctor/patients/')) {
      return [
        root,
        { label: 'Patient History', to: '/doctor/patients' },
        { label: 'Medical Record' },
      ];
    }
    if (location.pathname.startsWith('/doctor/consultation/')) {
      return [
        root,
        { label: "Today's Patients", to: '/doctor/queue' },
        { label: 'Consultation' },
      ];
    }
    if (location.pathname.startsWith('/doctor/prescriptions/')) {
      return [
        root,
        { label: 'Patient History', to: '/doctor/patients' },
        { label: 'Prescription' },
      ];
    }
    return [root, { label: 'Dashboard' }];
  }, [location.pathname, basePath, roleLabel, routeLabels]);

  const handleLogout = () => {
    logout();
    showToast('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-page">
      <Sidebar
        navSections={navSections}
        user={user}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />

      <div
        className={`flex flex-col min-h-screen transition-all duration-200 print:pl-0 ${
          collapsed ? 'md:pl-[68px]' : 'md:pl-60'
        }`}
      >
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          breadcrumbs={breadcrumbs}
          user={user}
          extraRight={topbarExtra}
          profileMenuExtras={profileMenuExtras}
          onOpenHelp={() => setHelpOpen(true)}
          onLogout={handleLogout}
          onNavigateDesignSystem={() => navigate('/design-system')}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
