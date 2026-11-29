import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PortalPageHeader, { PortalStarRating, PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession, getMyProfile, updateMyProfile } from '../../services/authService';

const DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Nuwara Eliya',
  'Galle', 'Matara', 'Hambantota', 'Jaffna', 'Kurunegala', 'Puttalam',
  'Anuradhapura', 'Polonnaruwa', 'Badulla', 'Monaragala', 'Ratnapura', 'Kegalle'
];

export default function UserProfile() {
  const navigate = useNavigate();
  const session = getAuthSession();

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '+94',
    address: '',
    permanentDistrict: '',
    specialization: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [nicFile, setNicFile] = useState(null);
  const [nvqFile, setNvqFile] = useState(null);
  const [message, setMessage] = useState(null);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getMyProfile();
      setProfile(data);
      setForm({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '+94',
        address: data.address || '',
        permanentDistrict: data.permanentDistrict || '',
        specialization: data.specialization || '',
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Unable to load profile.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.token) {
      navigate('/login', { replace: true });
      return;
    }
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadProfile();
    });
    return () => { active = false; };
  }, [loadProfile, navigate, session?.token]);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const res = await updateMyProfile({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        permanentDistrict: form.permanentDistrict || null,
        specialization: profile?.role === 'Electrician' ? form.specialization.trim() : null,
      });
      if (res?.profile) {
        setProfile(res.profile);
      }
      setMessage({ type: 'success', text: res?.message || 'Profile saved and synchronized across ElectroSL.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not update profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReuploadDocs = async (e) => {
    e.preventDefault();
    if (!profile?.userId || (!nicFile && !nvqFile)) {
      setMessage({ type: 'error', text: 'Select at least one replacement document (NIC or NVQ).' });
      return;
    }

    setUploadingDocs(true);
    setMessage(null);
    try {
      const formData = new FormData();
      if (nicFile) formData.append('NicDocument', nicFile);
      if (nvqFile) formData.append('NvqCertificate', nvqFile);

      const res = await fetchWithAuth(`/Electrician/${profile.userId}/documents`, {
        method: 'POST',
        body: formData,
      });

      setNicFile(null);
      setNvqFile(null);
      setMessage({ type: 'success', text: res?.message || 'Documents updated. Application returned to Pending review.' });
      window.dispatchEvent(new Event('electrosl-electrician-status-change'));
      await loadProfile();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Document upload failed.' });
    } finally {
      setUploadingDocs(false);
    }
  };

  const backPath = profile?.role === 'Electrician' || session?.role === 'Electrician'
    ? '/electrician/dashboard'
    : '/customer/dashboard';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '880px' }}>
      <PortalPageHeader
        backTo={backPath}
        backLabel="Back"
        title="My Profile & Account Status"
        status={profile?.accountStatus || 'Active'}
        subtitle={`User ID: #${profile?.userId || session?.user?.userId || '—'} • Sri Lankan +94 Contact & Address Synchronization`}
      />

      {message && (
        <div className={`portal-banner ${message.type === 'success' ? 'portal-banner-navy' : 'portal-banner-alert'}`}>
          <span>{message.text}</span>
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading profile...
        </div>
      ) : (
        <>
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Account Standing</h2>
              <PortalStatusPill status={profile?.accountStatus || 'Active'} />
            </div>

            <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">Role</div>
                <div className="portal-kpi-value" style={{ fontSize: '1.1rem' }}>{profile?.role}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">Account Status</div>
                <div className="portal-kpi-value" style={{ fontSize: '1.1rem' }}>{profile?.accountStatus || 'Active'}</div>
              </div>
              {profile?.role === 'Electrician' && (
                <>
                  <div className="portal-kpi-card">
                    <div className="portal-kpi-label">Accreditation Status</div>
                    <div style={{ marginTop: '0.25rem' }}>
                      <PortalStatusPill status={profile?.verificationStatus || 'Pending'} />
                    </div>
                  </div>
                  <div className="portal-kpi-card">
                    <div className="portal-kpi-label">NIC Number</div>
                    <div className="portal-kpi-value" style={{ fontSize: '1.05rem' }}>
                      {profile?.nicNumber || 'Not provided'}
                    </div>
                  </div>
                </>
              )}
            </div>

            {profile?.suspensionReason && (
              <div className="portal-banner portal-banner-alert" style={{ marginTop: '1rem' }}>
                <span><strong>Account Notice:</strong> {profile.suspensionReason}</span>
              </div>
            )}

            {profile?.role === 'Electrician' && profile?.rejectionReason && (
              <div className="portal-banner portal-banner-alert" style={{ marginTop: '1rem' }}>
                <span><strong>Admin Review Feedback ({profile.verificationStatus}):</strong> {profile.rejectionReason}</span>
              </div>
            )}

            {profile?.role === 'Electrician' && profile?.technicalSkillRating && (
              <div className="portal-banner" style={{ marginTop: '1rem', background: '#F8FAFC' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>Admin Assessed Technical Skill:</strong>
                    <PortalStarRating rating={profile.technicalSkillRating} />
                    <span>(Level {profile.technicalSkillRating}/5)</span>
                  </div>
                  {profile.technicalSkillAssessmentNote && (
                    <span style={{ color: '#0b2545', fontSize: '0.82rem' }}>
                      &ldquo;{profile.technicalSkillAssessmentNote}&rdquo;
                    </span>
                  )}
                </div>
              </div>
            )}
          </section>

          <form onSubmit={handleSave} className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Personal Details</h2>
            </div>

            <div className="portal-grid-2">
              <div className="portal-form-group">
                <label className="portal-label">Full Name</label>
                <input
                  className="portal-input"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="portal-form-group">
                <label className="portal-label">Email Address</label>
                <input
                  className="portal-input"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div className="portal-form-group">
                <label className="portal-label">Phone Number (+94)</label>
                <input
                  className="portal-input"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+94771234567"
                  required
                />
              </div>

              <div className="portal-form-group">
                <label className="portal-label">District</label>
                <select
                  className="portal-select"
                  value={form.permanentDistrict}
                  onChange={(e) => setForm({ ...form, permanentDistrict: e.target.value })}
                >
                  <option value="">Select District</option>
                  {DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="portal-form-group">
              <label className="portal-label">Address</label>
              <input
                className="portal-input"
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="No. 45, High Level Road, Colombo"
              />
            </div>

            {profile?.role === 'Electrician' && (
              <div className="portal-form-group">
                <label className="portal-label">Specialization</label>
                <input
                  className="portal-input"
                  type="text"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={saving} className="portal-btn portal-btn-primary">
                {saving ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>

          {profile?.role === 'Electrician' && profile?.verificationStatus !== 'Approved' && (
            <form onSubmit={handleReuploadDocs} className="portal-card">
              <div className="portal-card-header">
                <h2 className="portal-card-title">Re-upload Verification Documents</h2>
              </div>
              <p style={{ margin: '0 0 1rem 0', fontSize: '0.82rem', color: '#0b2545' }}>
                If your application was rejected due to an unclear NIC or NVQ certificate, upload replacement documents here to resubmit for Admin verification.
              </p>
              <div className="portal-grid-2" style={{ marginBottom: '1rem' }}>
                <div className="portal-form-group" style={{ marginBottom: 0 }}>
                  <label className="portal-label">Updated NIC Document</label>
                  <input className="portal-input" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setNicFile(e.target.files?.[0] || null)} />
                </div>
                <div className="portal-form-group" style={{ marginBottom: 0 }}>
                  <label className="portal-label">Updated NVQ Level 4 Certificate</label>
                  <input className="portal-input" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setNvqFile(e.target.files?.[0] || null)} />
                </div>
              </div>
              <button
                type="submit"
                disabled={uploadingDocs || (!nicFile && !nvqFile)}
                className="portal-btn portal-btn-secondary"
              >
                {uploadingDocs ? 'Uploading...' : 'Submit Updated Documents'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
