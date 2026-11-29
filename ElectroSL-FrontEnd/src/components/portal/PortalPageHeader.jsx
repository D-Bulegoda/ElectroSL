import { useNavigate } from 'react-router-dom';
import { ArrowLeftIcon, StarIcon } from './PortalIcons';

const STATUS_BADGE_CLASS = {
  approved: 'portal-badge-navy',
  assigned: 'portal-badge-navy',
  accepted: 'portal-badge-navy',
  inprogress: 'portal-badge-navy',
  'in progress': 'portal-badge-navy',
  online: 'portal-badge-navy',
  verified: 'portal-badge-navy',
  active: 'portal-badge-navy',
  completed: 'portal-badge-black',
  paid: 'portal-badge-black',
  emergency: 'portal-badge-black',
  pending: 'portal-badge-silver',
  'pending review': 'portal-badge-silver',
  open: 'portal-badge-silver',
  offline: 'portal-badge-silver',
  rejected: 'portal-badge-outlined',
  revoked: 'portal-badge-outlined',
  suspended: 'portal-badge-outlined',
  cancelled: 'portal-badge-outlined',
  disputed: 'portal-badge-outlined',
};

const formatStatusText = (status) => {
  if (!status) return 'PENDING';
  if (status === 'InProgress') return 'IN PROGRESS';
  return String(status).toUpperCase();
};

export function PortalStatusPill({ status, label }) {
  const key = String(label || status || 'pending').trim().toLowerCase();
  const variant = STATUS_BADGE_CLASS[key] || 'portal-badge-silver';
  return <span className={`portal-badge ${variant}`}>{label || formatStatusText(status)}</span>;
}

export function PortalStarRating({ rating = 0, max = 5 }) {
  const numeric = Number(rating) || 0;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }} title={`${numeric} / ${max}`}>
      {Array.from({ length: max }).map((_, idx) => (
        <StarIcon key={idx} size={13} filled={idx < Math.round(numeric)} color="#0A192F" />
      ))}
    </span>
  );
}

export default function PortalPageHeader({
  backTo,
  backLabel = 'Back',
  title,
  status,
  statusLabel,
  subtitle,
  actions,
  showBack = true,
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="portal-page-header">
      <div>
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            className="portal-btn portal-btn-secondary portal-btn-sm"
            style={{ marginBottom: '0.55rem' }}
          >
            <ArrowLeftIcon size={13} /> {backLabel}
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <h1 className="portal-page-title">{title}</h1>
          {(status || statusLabel) && <PortalStatusPill status={status} label={statusLabel} />}
        </div>
        {subtitle && <p className="portal-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="portal-header-actions">{actions}</div>}
    </div>
  );
}
