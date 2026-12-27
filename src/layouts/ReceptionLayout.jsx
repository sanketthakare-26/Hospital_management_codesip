import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  CalendarPlus,
  Users,
  ListOrdered,
  ReceiptText,
  Stethoscope,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { appointmentService, billingService } from '../services';
import { APPOINTMENT_STATUS, INVOICE_STATUS } from '../utils/constants';

const ROUTE_LABELS = {
  '/reception': 'Dashboard',
  '/reception/dashboard': 'Dashboard',
  '/reception/appointments': 'Appointments & Registration',
  '/reception/patients': 'Patient List',
  '/reception/queue': 'Live Queue',
  '/reception/billing': 'Billing',
  '/reception/doctors': 'Manage Doctors',
};

export function ReceptionLayout() {
  const [ongoingCount, setOngoingCount] = useState(0);
  const [unpaidCount, setUnpaidCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadBadges = async () => {
      try {
        const [todayRes, pendingRes] = await Promise.all([
          appointmentService.getToday({ status: APPOINTMENT_STATUS.ONGOING }),
          billingService.listInvoices({
            payment_status: INVOICE_STATUS.PENDING,
            page: 1,
            page_size: 1,
          }),
        ]);
        if (active) {
          setOngoingCount(todayRes.total || 0);
          setUnpaidCount(pendingRes.total || 0);
        }
      } catch {
        // Silent badge refresh failure
      }
    };
    loadBadges();
    const timer = setInterval(loadBadges, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const navSections = useMemo(
    () => [
      {
        title: 'Reception',
        items: [
          { to: '/reception/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          {
            to: '/reception/appointments',
            label: 'Appointments & Registration',
            icon: CalendarPlus,
          },
          { to: '/reception/patients', label: 'Patient List', icon: Users },
          {
            to: '/reception/queue',
            label: 'Live Queue',
            icon: ListOrdered,
            badge: ongoingCount,
          },
          {
            to: '/reception/billing',
            label: 'Billing',
            icon: ReceiptText,
            badge: unpaidCount,
          },
          { to: '/reception/doctors', label: 'Manage Doctors', icon: Stethoscope },
        ],
      },
    ],
    [ongoingCount, unpaidCount]
  );

  return (
    <AppShell
      navSections={navSections}
      roleLabel="Reception"
      basePath="/reception/dashboard"
      routeLabels={ROUTE_LABELS}
    />
  );
}
