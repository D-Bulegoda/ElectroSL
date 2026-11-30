import { useEffect, useState } from 'react';
import {
  CheckIcon,
  CopyIcon,
  KeyIcon,
  LockIcon,
  PhoneIcon,
  ShieldCheckIcon,
  WrenchIcon,
} from './PortalIcons';
import { PortalStarRating, PortalStatusPill } from './PortalPageHeader';
import { formatDateTime } from '../../utils/formattingHelpers';

export default function StartPinCard({ job, onTrackClick }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!job) return null;

  const statusLower = String(job.status || '').toLowerCase();
  const isVerifiedWorkActive = statusLower === 'inprogress' || statusLower === 'in progress' || statusLower === 'completed';
  const pinString = String(job.startOTP || '').trim();
  const digits = pinString ? pinString.split('') : ['-', '-', '-', '-', '-', '-'];
  const hasAssignedElectrician = Boolean(job.electricianId || job.electricianName);

  const handleCopyPin = async () => {
    if (!pinString) return;
    try {
      await navigator.clipboard.writeText(pinString);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="portal-pin-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
          paddingBottom: '1rem',
          borderBottom: '1px solid #CBD5E1',
          marginBottom: '1rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.72rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: '#0A192F',
              }}
            >
              <KeyIcon size={14} color="#0A192F" />
              Job #{job.jobId} • {job.isEmergency ? 'Emergency SOS Dispatch' : job.jobType}
            </span>
            <PortalStatusPill status={job.status} />
          </div>
          <h2 style={{ margin: '0.35rem 0 0 0', fontSize: '1.02rem', fontWeight: 700, color: '#000000' }}>
            {job.description || `${job.jobType} Service Request`}
          </h2>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
            Created: {job.createdAt ? formatDateTime(job.createdAt) : 'Just now'}
            {job.startedAt ? ` • PIN Verified: ${formatDateTime(job.startedAt)}` : ''}
          </p>
        </div>

        {onTrackClick && (
          <button
            type="button"
            onClick={() => onTrackClick(job.jobId)}
            className="portal-btn portal-btn-secondary portal-btn-sm"
          >
            Track Job
          </button>
        )}
      </div>

      <div className="portal-grid-2" style={{ alignItems: 'stretch' }}>
        {/* Left: Start Job Verification PIN Box */}
        <div
          style={{
            background: '#F8FAFC',
            border: '1px solid #CBD5E1',
            borderRadius: '6px',
            padding: '1rem 1.1rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0A192F' }}>
              Start Job Verification PIN
            </span>

            {!isVerifiedWorkActive && pinString && (
              <button
                type="button"
                onClick={handleCopyPin}
                className="portal-btn portal-btn-primary portal-btn-sm"
              >
                {copied ? <CheckIcon size={13} color="#FFFFFF" /> : <CopyIcon size={13} color="#FFFFFF" />}
                <span>{copied ? 'PIN Copied' : 'Copy PIN'}</span>
              </button>
            )}
          </div>

          {isVerifiedWorkActive ? (
            <div className="portal-pin-locked">
              <LockIcon size={16} color="#FFFFFF" />
              <span>
                {statusLower === 'completed'
                  ? 'PIN Verified — Service Completed'
                  : 'PIN Verified — Work In Progress'}
              </span>
            </div>
          ) : (
            <div className="portal-pin-digits" aria-label={`Start verification PIN ${pinString}`}>
              {digits.map((digit, index) => (
                <span key={index} className="portal-pin-tile">
                  {digit}
                </span>
              ))}
            </div>
          )}

          <p style={{ margin: 0, fontSize: '0.78rem', color: '#0b2545', lineHeight: 1.45 }}>
            {isVerifiedWorkActive
              ? 'Customer arrival authentication succeeded. Time and progress tracking are now active.'
              : 'Share this PIN with your electrician only after they arrive at your location to begin work.'}
          </p>
        </div>

        {/* Right: Assigned Electrician Card */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: '6px',
            padding: '1rem 1.1rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0A192F' }}>
              Assigned Electrician
            </span>
            {hasAssignedElectrician ? (
              <PortalStatusPill status="Verified" label="ASSIGNED" />
            ) : (
              <PortalStatusPill status="Pending" label="AWAITING DISPATCH" />
            )}
          </div>

          {hasAssignedElectrician ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.95rem', fontWeight: 700, color: '#000000' }}>
                <ShieldCheckIcon size={16} color="#0A192F" />
                <span>{job.electricianName || 'Assigned Electrician'}</span>
                {job.electricianVerified !== false && (
                  <PortalStatusPill status="Verified" label="VERIFIED" />
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: '#0b2545' }}>
                <WrenchIcon size={13} color="#0A192F" />
                <span>
                  <strong style={{ color: '#060b14' }}>Specialization:</strong>{' '}
                  {job.electricianSpecialization || 'General Electrical Service'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: '#060b14' }}>
                <PhoneIcon size={13} color="#0A192F" />
                <span>{job.electricianPhone || 'Phone not provided'}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: '#0b2545' }}>
                <span>Skill Rating:</span>
                {job.electricianSkillRating != null ? (
                  <>
                    <PortalStarRating rating={job.electricianSkillRating} />
                    <strong style={{ color: '#000000' }}>({job.electricianSkillRating}/5)</strong>
                  </>
                ) : (
                  <strong style={{ color: '#0A192F' }}>Certified Technician</strong>
                )}
              </div>
            </div>
          ) : (
            <div style={{ padding: '0.5rem 0', color: '#0b2545', fontSize: '0.82rem' }}>
              <strong style={{ display: 'block', color: '#000000', marginBottom: '0.25rem' }}>
                Waiting for Electrician Acceptance
              </strong>
              Nearby certified technicians have received your dispatch alert. Keep your Start PIN ready once a technician arrives on site.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
