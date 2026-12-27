import { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Users, History } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { doctorService } from '../services';

const ROUTE_LABELS = {
  '/doctor': 'Dashboard',
  '/doctor/dashboard': 'Dashboard',
  '/doctor/queue': "Today's Patients",
  '/doctor/patients': 'Patient History',
};

export function DoctorLayout() {
  const { user } = useAuth();
  const [ongoingCount, setOngoingCount] = useState(0);

  useEffect(() => {
    if (!user?.doctor_id) return undefined;
    let active = true;
    const loadBadge = async () => {
      try {
        const dash = await doctorService.getDashboard(user.doctor_id);
        if (active) setOngoingCount(dash.today_ongoing_appointments || 0);
      } catch {
        // Silent badge refresh failure
      }
    };
    loadBadge();
    const timer = setInterval(loadBadge, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.doctor_id]);

  const navSections = useMemo(
    () => [
      {
        title: 'Doctor',
        items: [
          { to: '/doctor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          {
            to: '/doctor/queue',
            label: "Today's Patients",
            icon: Users,
            badge: ongoingCount,
          },
          { to: '/doctor/patients', label: 'Patient History', icon: History },
        ],
      },
    ],
    [ongoingCount]
  );

  return (
    <AppShell
      navSections={navSections}
      roleLabel="Doctor"
      basePath="/doctor/dashboard"
      routeLabels={ROUTE_LABELS}
    />
  );
}
