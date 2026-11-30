import { useCallback, useEffect, useState } from 'react';
import PortalShell from './PortalShell';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';
import {
  BellAlertIcon,
  BriefcaseIcon,
  CpuIcon,
  DashboardIcon,
  UserIcon,
} from './PortalIcons';

const ELECTRICIAN_SECTIONS = [
  {
    label: 'MAIN NAVIGATION',
    items: [
      {
        label: 'Dashboard',
        to: '/electrician/dashboard',
        matchPaths: ['/electrician/availability', '/electrician/wallet', '/electrician/portfolio'],
        icon: DashboardIcon,
      },
      {
        label: 'Job Alerts',
        to: '/electrician/alerts',
        matchPaths: ['/electrician/jobs'],
        icon: BellAlertIcon,
      },
      {
        label: 'Active Job',
        to: '/electrician/active-job',
        matchPaths: ['/electrician/active-jobs', '/electrician/otp-verification', '/electrician/equipment'],
        icon: BriefcaseIcon,
      },
      {
        label: 'Skill Simulator',
        to: '/electrician/simulator',
        icon: CpuIcon,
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

const ELECTRICIAN_BREADCRUMBS = {
  '/electrician/dashboard': 'Technician Dashboard',
  '/electrician/alerts': 'Incoming Job Alerts',
  '/electrician/jobs': 'Incoming Job Alerts',
  '/electrician/active-job': 'Active Job Execution',
  '/electrician/active-jobs': 'Active Job Execution',
  '/electrician/otp-verification': 'Arrival & PIN Verification',
  '/electrician/equipment': 'Equipment & Materials Log',
  '/electrician/simulator': 'Technical Skill Simulator',
  '/electrician/availability': 'Availability & Dispatch Range',
  '/electrician/wallet': 'Wallet & Settlement',
  '/electrician/portfolio': 'Digital Credentials Portfolio',
  '/profile': 'My Profile',
};

function getTechnicianRoleTag(status) {
  if (!status) return 'PENDING REVIEW';
  if (status.accountStatus === 'Suspended' || status.isActive === false) return 'SUSPENDED ACCOUNT';
  if (status.verificationStatus === 'Approved' && status.isApproved) return 'CERTIFIED ELECTRICIAN';
  if (status.verificationStatus === 'Rejected') return 'APPLICATION REJECTED';
  if (status.verificationStatus === 'Revoked') return 'APPROVAL REVOKED';
  return 'PENDING REVIEW';
}

export default function ElectricianLayout({ children }) {
  const session = getAuthSession();
  const userId = session?.user?.userId;
  const [techStatus, setTechStatus] = useState(null);

  const loadStatus = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await fetchWithAuth(`/Electrician/${userId}/status`);
      setTechStatus(data);
    } catch {
      // Keep fallback session labels cleanly
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    const handleRefresh = () => {
      if (active) loadStatus();
    };
    Promise.resolve().then(() => {
      if (active) loadStatus();
    });
    window.addEventListener('electrosl-electrician-status-change', handleRefresh);
    window.addEventListener('electrosl-auth-change', handleRefresh);
    return () => {
      active = false;
      window.removeEventListener('electrosl-electrician-status-change', handleRefresh);
      window.removeEventListener('electrosl-auth-change', handleRefresh);
    };
  }, [loadStatus]);

  const userName = techStatus?.name || session?.user?.name || 'Technician';
  const roleTag = getTechnicianRoleTag(techStatus);
  const isApproved = techStatus?.verificationStatus === 'Approved' && techStatus?.isApproved;
  const isOnline = Boolean(techStatus?.isOnline);
  const footerText = isApproved
    ? (isOnline ? 'Status: Online & Ready' : 'Status: Offline')
    : `Verification: ${techStatus?.verificationStatus || 'Pending'}`;

  return (
    <PortalShell
      portalName="Technician Portal"
      rolePill="ELECTRICIAN"
      sections={ELECTRICIAN_SECTIONS}
      userId={userId}
      userName={userName}
      roleTag={roleTag}
      footerText={footerText}
      footerMuted={!isApproved || !isOnline}
      breadcrumbMap={ELECTRICIAN_BREADCRUMBS}
      defaultBreadcrumb="Technician Dashboard"
    >
      {children}
    </PortalShell>
  );
}
