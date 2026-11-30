import { useCallback, useEffect, useState } from 'react';
import PortalShell from './PortalShell';
import { getAuthSession, getMyProfile } from '../../services/authService';
import { CompassIcon, DashboardIcon, PlusCircleIcon, UserIcon } from './PortalIcons';

const CUSTOMER_SECTIONS = [
  {
    label: 'MAIN NAVIGATION',
    items: [
      {
        label: 'Dashboard',
        to: '/customer/dashboard',
        matchPaths: ['/customer/home'],
        icon: DashboardIcon,
      },
      {
        label: 'Request Electrician',
        to: '/customer/dispatch',
        matchPaths: ['/customer/request-service', '/customer/post-job', '/customer/emergency'],
        icon: PlusCircleIcon,
      },
      {
        label: 'My Jobs & Tracking',
        to: '/customer/jobs',
        matchPaths: ['/customer/tracking', '/customer/equipment-bill', '/customer/payment', '/customer/checkout', '/customer/review'],
        icon: CompassIcon,
      },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      {
        label: 'My Profile',
        to: '/profile',
        icon: UserIcon,
      },
    ],
  },
];

const CUSTOMER_BREADCRUMBS = {
  '/customer/dashboard': 'Service Dashboard',
  '/customer/home': 'Service Dashboard',
  '/customer/dispatch': 'Request Electrician',
  '/customer/request-service': 'Request Electrician',
  '/customer/post-job': 'Request Electrician',
  '/customer/emergency': 'Emergency SOS Dispatch',
  '/customer/jobs': 'My Jobs & Tracking',
  '/customer/tracking': 'Live Job Tracking',
  '/customer/equipment-bill': 'Equipment Bill Review',
  '/customer/payment': 'Payment Checkout',
  '/customer/checkout': 'Payment Checkout',
  '/customer/review': 'Rate Service',
  '/profile': 'My Profile',
};

export default function CustomerLayout({ children }) {
  const session = getAuthSession();
  const [liveProfile, setLiveProfile] = useState(null);

  const syncProfile = useCallback(async () => {
    if (!session?.token) return;
    try {
      const profile = await getMyProfile();
      setLiveProfile(profile);
    } catch {
      // Fall back silently to stored auth session metadata
    }
  }, [session?.token]);

  useEffect(() => {
    let active = true;
    const handleAuthRefresh = () => {
      if (active) syncProfile();
    };
    Promise.resolve().then(() => {
      if (active) syncProfile();
    });
    window.addEventListener('electrosl-auth-change', handleAuthRefresh);
    return () => {
      active = false;
      window.removeEventListener('electrosl-auth-change', handleAuthRefresh);
    };
  }, [syncProfile]);

  const userName = liveProfile?.name || session?.user?.name || 'Customer';
  const accountStatus = liveProfile?.accountStatus || 'Active';
  const isSuspended = accountStatus === 'Suspended' || liveProfile?.isActive === false;
  const roleTag = isSuspended ? 'SUSPENDED ACCOUNT' : 'VERIFIED CUSTOMER';

  return (
    <PortalShell
      portalName="Customer Portal"
      rolePill="CUSTOMER"
      sections={CUSTOMER_SECTIONS}
      userId={liveProfile?.userId || session?.user?.userId}
      userName={userName}
      roleTag={roleTag}
      footerText={isSuspended ? 'Account Suspended' : 'Dispatch Live'}
      footerMuted={isSuspended}
      breadcrumbMap={CUSTOMER_BREADCRUMBS}
      defaultBreadcrumb="Service Dashboard"
    >
      {children}
    </PortalShell>
  );
}
