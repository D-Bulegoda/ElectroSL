import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

  const loadProfile = async () => {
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
  };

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
  }, [navigate, session?.token]);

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
      await loadProfile();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Document upload failed.' });
    } finally {
      setUploadingDocs(false);
    }
  };

  const backPath = profile?.role === 'Electrician' ? '/electrician/dashboard' : '/customer/home';

  return (
    <div className="page-container" style={{ maxWidth: '820px', margin: '0 auto', padding: '2rem 1.25rem' }}>
      <Link to={backPath} className="back-link">
        ← Back to Dashboard
      </Link>

      <div style={{ margin: '1rem 0 1.5rem 0' }}>
        <h1 className="page-title" style={{ marginBottom: '0.25rem' }}>My Profile &amp; Account Status</h1>
        <p style={{ color: '#64748b', margin: 0 }}>
          Update your contact details, Sri Lankan `+94` mobile number, and address. Changes synchronize live with ElectroSL administration.
        </p>
      </div>

      {message && (
        <div
          style={{
            padding: '0.85rem 1rem',
            marginBottom: '1.25rem',
            borderRadius: '8px',
            backgroundColor: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
            color: message.type === 'success' ? '#166534' : '#991b1b',
            fontWeight: 500,
          }}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading profile...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Account & Verification Status Card */}
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem' }}>
            <h2 style={{ fontSize: '1.05rem', margin: '0 0 0.85rem 0', color: '#0f172a' }}>Account Standing</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem', fontSize: '0.9rem' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Role</div>
                <strong>{profile?.role}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Account Status</div>
                <strong style={{ color: profile?.isActive ? '#16a34a' : '#dc2626' }}>
                  {profile?.accountStatus || 'Active'}
                </strong>
              </div>
              {profile?.role === 'Electrician' && (
                <>
                  <div>
                    <div style={{ color: '#64748b', fontSize: '0.78rem' }}>Accreditation Status</div>
                    <strong
                      style={{
                        color:
                          profile?.verificationStatus === 'Approved'
                            ? '#16a34a'
                            : profile?.verificationStatus === 'Rejected' || profile?.verificationStatus === 'Revoked'
                              ? '#dc2626'
                              : '#d97706',
                      }}
                    >
                      {profile?.verificationStatus || 'Pending'}
                    </strong>
                  </div>
                  <div>
                    <div style={{ color: '#64748b', fontSize: '0.78rem' }}>NIC Number</div>
                    <strong>{profile?.nicNumber || 'Not provided'}</strong>
                  </div>
                </>
              )}
            </div>

            {profile?.suspensionReason && (
              <div style={{ marginTop: '0.85rem', padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '0.85rem' }}>
                <strong>Account Notice:</strong> {profile.suspensionReason}
              </div>
            )}

            {profile?.role === 'Electrician' && profile?.rejectionReason && (
              <div style={{ marginTop: '0.85rem', padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '0.85rem' }}>
                <strong>Admin Review Feedback ({profile.verificationStatus}):</strong> {profile.rejectionReason}
              </div>
            )}

            {profile?.role === 'Electrician' && profile?.technicalSkillRating && (
              <div style={{ marginTop: '0.85rem', padding: '0.75rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.85rem' }}>
                <strong>Admin Assessed Technical Skill:</strong>{' '}
                <span style={{ color: '#f59e0b' }}>{'★'.repeat(profile.technicalSkillRating)}{'☆'.repeat(5 - profile.technicalSkillRating)}</span>{' '}
                (Level {profile.technicalSkillRating}/5)
                {profile.technicalSkillAssessmentNote && (
                  <div style={{ marginTop: '0.35rem', color: '#334155' }}>"{profile.technicalSkillAssessmentNote}"</div>
                )}
              </div>
            )}
          </div>

          {/* Profile Form */}
          <form onSubmit={handleSave} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ fontSize: '1.05rem', margin: 0, color: '#0f172a' }}>Personal Details</h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Phone Number (+94)</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+94771234567"
                  required
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>District</label>
                <select
                  value={form.permanentDistrict}
                  onChange={(e) => setForm({ ...form, permanentDistrict: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                >
                  <option value="">Select District</option>
                  {DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="No. 45, High Level Road, Colombo"
                style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>

            {profile?.role === 'Electrician' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Specialization</label>
                <input
                  type="text"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                disabled={saving}
                className="primary-button"
                style={{ padding: '0.65rem 1.35rem', borderRadius: '6px', cursor: 'pointer' }}
              >
                {saving ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>

          {profile?.role === 'Electrician' && profile?.verificationStatus !== 'Approved' && (
            <form onSubmit={handleReuploadDocs} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h2 style={{ fontSize: '1.05rem', margin: 0, color: '#0f172a' }}>Re-upload Verification Documents</h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748b' }}>
                If your application was rejected due to an unclear NIC or NVQ certificate, upload updated documents here to resubmit for Admin review (resets status to Pending).
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Updated NIC Document</label>
                  <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setNicFile(e.target.files?.[0] || null)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Updated NVQ Level 4 Certificate</label>
                  <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setNvqFile(e.target.files?.[0] || null)} />
                </div>
              </div>
              <div>
                <button
                  type="submit"
                  disabled={uploadingDocs || (!nicFile && !nvqFile)}
                  className="secondary-button"
                  style={{ padding: '0.55rem 1.1rem', cursor: 'pointer' }}
                >
                  {uploadingDocs ? 'Uploading...' : 'Submit Updated Documents'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
