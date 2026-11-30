import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import NotificationBell from '../NotificationBell';
import { logoutUser } from '../../services/authService';
import { LogOutIcon, MenuIcon, XIcon, ZapIcon } from './PortalIcons';
import './portal.css';

function getInitials(name) {
  if (!name) return 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export default function PortalShell({
  portalName,
  rolePill,
  sections,
  userId,
  userName,
  roleTag,
  footerText,
  footerMuted = false,
  breadcrumbMap,
  defaultBreadcrumb,
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentCrumb =
    breadcrumbMap?.[location.pathname] ||
    (location.pathname.startsWith('/customer/checkout') ? 'Payment Checkout' : null) ||
    defaultBreadcrumb ||
    'Workspace';

  const handleSignOut = () => {
    logoutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div className="portal-workspace-root">
      <div className="portal-shell">
        {sidebarOpen && (
          <div
            className="portal-mobile-backdrop"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="portal-sidebar-brand">
            <NavLink
              to="/"
              className="portal-brand-logo"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="portal-brand-icon">
                <ZapIcon size={15} color="#0A192F" />
              </span>
              <span>ElectroSL</span>
            </NavLink>
            <span className="portal-role-pill">{rolePill}</span>
          </div>

          <nav className="portal-sidebar-nav" aria-label={`${portalName} Navigation`}>
            {sections.map((section) => (
              <div key={section.label} className="portal-sidebar-section">
                <div className="portal-sidebar-section-label">{section.label}</div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isAliasActive =
                    Array.isArray(item.matchPaths) &&
                    item.matchPaths.some(
                      (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
                    );

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `portal-nav-link ${isActive || isAliasActive ? 'active' : ''}`
                      }
                    >
                      {Icon && <Icon size={17} />}
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="portal-sidebar-footer">
            <span className={`portal-status-dot ${footerMuted ? 'muted' : ''}`} />
            <span>{footerText}</span>
          </div>
        </aside>

        <div className="portal-main">
          <header className="portal-topbar">
            <div className="portal-topbar-left">
              <button
                type="button"
                className="portal-mobile-toggle"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
              >
                {sidebarOpen ? <XIcon size={17} /> : <MenuIcon size={17} />}
              </button>

              <div className="portal-breadcrumb">
                <span className="portal-breadcrumb-parent">{portalName}</span>
                <span className="portal-breadcrumb-sep">/</span>
                <span className="portal-breadcrumb-current">{currentCrumb}</span>
              </div>
            </div>

            <div className="portal-topbar-right">
              {userId && <NotificationBell userId={userId} />}

              <div className="portal-user-chip">
                <span className="portal-avatar-circle">{getInitials(userName)}</span>
                <div className="portal-user-meta">
                  <span className="portal-user-name">{userName || 'Account'}</span>
                  <span className="portal-user-tag">{roleTag}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="portal-signout-btn"
              >
                <LogOutIcon size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          <main className="portal-content">
            {children || <Outlet />}
          </main>
        </div>
      </div>
    </div>
  );
}
