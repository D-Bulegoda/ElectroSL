import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../../services/api';
import { saveAuthSession } from '../../services/authService';

const FULL_NAME_REGEX = /^[A-Za-z]+(?:\s+[A-Za-z]+)*$/;
const SINGLE_SPACE_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
const NIC_REGEX = /^(?:\d{12}|\d{9}[VvXx])$/;
const PHONE_DIGITS_REGEX = /^\d{9}$/;

const MAX_ADDITIONAL_FILES = 5;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

const sanitizeFullNameInput = (rawValue) => {
  return rawValue
    .replace(/[^A-Za-z ]/g, '')
    .replace(/^\s+/, '')
    .replace(/ {2,}/g, ' ');
};

const sanitizeNicInput = (rawValue) => {
  const cleaned = rawValue.toUpperCase().replace(/[^0-9VX]/g, '');
  if (/^\d{9}[VX]/.test(cleaned)) {
    return cleaned.slice(0, 10);
  }
  return cleaned.replace(/[VX]/g, '').slice(0, 12);
};

const sanitizePhoneDigitsInput = (rawValue) => {
  return rawValue.replace(/\D/g, '').slice(0, 9);
};

const validateDocumentFile = (file) => {
  if (!file) return 'File is required.';
  const fileName = file.name || '';
  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `"${fileName}" is not supported. Only PDF, JPG, JPEG, and PNG files are allowed.`;
  }
  if (file.size <= 0) {
    return `"${fileName}" is empty.`;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `"${fileName}" exceeds the 5 MB per-file size limit.`;
  }
  return null;
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const extractBackendError = (data) => {
  if (data?.errors && typeof data.errors === 'object') {
    const firstErrors = Object.values(data.errors).flat();
    if (firstErrors.length > 0) {
      return String(firstErrors[0]);
    }
  }
  return data?.message || data?.title || 'Registration failed. Please verify all inputs and try again.';
};

export default function SignUpElectrician() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    nic: '',
    email: '',
    phone: '',
    address: '',
    qualification: '',
    experience: '',
    password: '',
    confirmPassword: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [nicDocument, setNicDocument] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [additionalFiles, setAdditionalFiles] = useState([]);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const clearFieldError = (fieldName) => {
    setFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const handleFullNameChange = (e) => {
    const sanitized = sanitizeFullNameInput(e.target.value);
    setFormData((prev) => ({ ...prev, fullName: sanitized }));
    clearFieldError('fullName');
  };

  const handleNicChange = (e) => {
    const sanitized = sanitizeNicInput(e.target.value);
    setFormData((prev) => ({ ...prev, nic: sanitized }));
    clearFieldError('nic');
  };

  const handlePhoneChange = (e) => {
    const sanitized = sanitizePhoneDigitsInput(e.target.value);
    setFormData((prev) => ({ ...prev, phone: sanitized }));
    clearFieldError('phone');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    clearFieldError(name);
  };

  const handleAdditionalFilesChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    e.target.value = '';
    if (incoming.length === 0) return;

    clearFieldError('additionalFiles');
    const nextList = [...additionalFiles];

    for (const file of incoming) {
      if (nextList.length >= MAX_ADDITIONAL_FILES) {
        setFieldErrors((prev) => ({
          ...prev,
          additionalFiles: `Maximum of ${MAX_ADDITIONAL_FILES} additional qualification documents allowed.`,
        }));
        break;
      }

      const fileError = validateDocumentFile(file);
      if (fileError) {
        setFieldErrors((prev) => ({ ...prev, additionalFiles: fileError }));
        continue;
      }

      const isDuplicate = nextList.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );

      if (!isDuplicate) {
        nextList.push(file);
      }
    }

    setAdditionalFiles(nextList);
  };

  const handleRemoveAdditionalFile = (indexToRemove) => {
    setAdditionalFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    clearFieldError('additionalFiles');
  };

  const validateAllInputs = () => {
    const errors = {};
    const trimmedName = formData.fullName.trim();
    const trimmedNic = formData.nic.trim().toUpperCase();
    const trimmedPhone = formData.phone.trim();

    if (!FULL_NAME_REGEX.test(trimmedName) || !SINGLE_SPACE_NAME_REGEX.test(trimmedName)) {
      errors.fullName = 'Full name may contain English letters and single spaces between words only.';
    }

    if (!NIC_REGEX.test(trimmedNic)) {
      errors.nic = 'Enter a valid Sri Lankan NIC (12 digits e.g. 200019854762, or 9 digits + V/X e.g. 981234567V).';
    }

    if (!PHONE_DIGITS_REGEX.test(trimmedPhone)) {
      errors.phone = 'Enter exactly 9 digits after +94 (e.g. 771234567).';
    }

    if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters long.';
    }

    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    const nicDocError = validateDocumentFile(nicDocument);
    if (nicDocError) {
      errors.nicDocument = nicDocument ? nicDocError : 'Please upload your NIC document.';
    }

    const certError = validateDocumentFile(certificate);
    if (certError) {
      errors.certificate = certificate ? certError : 'Please upload your primary qualification certificate.';
    }

    if (additionalFiles.length > MAX_ADDITIONAL_FILES) {
      errors.additionalFiles = `Maximum of ${MAX_ADDITIONAL_FILES} additional qualification documents allowed.`;
    } else {
      for (const file of additionalFiles) {
        const extraErr = validateDocumentFile(file);
        if (extraErr) {
          errors.additionalFiles = extraErr;
          break;
        }
      }
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateAllInputs();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setIsError(true);
      setMessage(Object.values(errors)[0]);
      return;
    }

    try {
      setLoading(true);
      setIsError(false);
      setMessage('');
      setFieldErrors({});

      const trimmedName = formData.fullName.trim();
      const normalizedNic = formData.nic.trim().toUpperCase();
      const fullPhone = `+94${formData.phone.trim()}`;

      const formPayload = new FormData();
      formPayload.append('fullName', trimmedName);
      formPayload.append('nicNumber', normalizedNic);
      formPayload.append('email', formData.email.trim());
      formPayload.append('password', formData.password);
      formPayload.append('phone', fullPhone);
      formPayload.append('address', formData.address.trim());
      formPayload.append('qualification', formData.qualification);
      if (formData.experience !== '') {
        formPayload.append('experienceYears', formData.experience);
      }
      formPayload.append('certificate', certificate);
      formPayload.append('nicDocument', nicDocument);

      additionalFiles.forEach((file) => {
        formPayload.append('additionalQualificationFiles', file);
      });

      const response = await fetch(`${API_BASE_URL}/Auth/register-electrician`, {
        method: 'POST',
        body: formPayload,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setIsError(true);
        setMessage(extractBackendError(data));
        return;
      }

      if (data.userId) {
        localStorage.setItem('electricianId', data.userId);
        localStorage.setItem('userId', data.userId);
      }

      if (data.token) {
        saveAuthSession(data, {
          phone: data.phone || fullPhone,
          address: data.address || formData.address.trim(),
        });
      }

      navigate('/electrician/simulator');
    } catch {
      setIsError(true);
      setMessage('Could not connect to the backend server. Please verify the API service is reachable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signup-container">
      <div className="signup-card">
        <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '12px' }}>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 14px',
              backgroundColor: '#FFFFFF',
              color: '#0A192F',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#F8FAFC';
              e.currentTarget.style.borderColor = '#0A192F';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#FFFFFF';
              e.currentTarget.style.borderColor = '#CBD5E1';
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
            Back to Home
          </button>
        </div>

        <h1>Join ElectroSL</h1>
        <p>Register as a Certified Electrician</p>

        <form onSubmit={handleSubmit} noValidate>
          <h3>Personal Information</h3>

          <div className="signup-field-group">
            <label htmlFor="electrician-fullname">Full Name</label>
            <input
              id="electrician-fullname"
              type="text"
              name="fullName"
              placeholder="e.g. Kasun Perera"
              value={formData.fullName}
              onChange={handleFullNameChange}
              maxLength={100}
              required
            />
            <span className="signup-field-hint">Letters and single spaces between words only.</span>
            {fieldErrors.fullName && <div className="signup-field-error">{fieldErrors.fullName}</div>}
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-nic">Sri Lankan NIC Number</label>
            <input
              id="electrician-nic"
              type="text"
              name="nic"
              placeholder="e.g. 200019854762 or 981234567V"
              value={formData.nic}
              onChange={handleNicChange}
              maxLength={12}
              required
            />
            <span className="signup-field-hint">12 digits (new format) or 9 digits + V / X (old format).</span>
            {fieldErrors.nic && <div className="signup-field-error">{fieldErrors.nic}</div>}
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-email">Email Address</label>
            <input
              id="electrician-email"
              type="email"
              name="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-phone">Phone Number</label>
            <div className="signup-phone-group">
              <span className="signup-phone-prefix" aria-label="Country code +94">+94</span>
              <input
                id="electrician-phone"
                type="tel"
                name="phone"
                inputMode="numeric"
                placeholder="771234567"
                value={formData.phone}
                onChange={handlePhoneChange}
                maxLength={9}
                required
              />
            </div>
            <span className="signup-field-hint">Locked +94 prefix — enter 9 digits (e.g. 771234567).</span>
            {fieldErrors.phone && <div className="signup-field-error">{fieldErrors.phone}</div>}
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-address">Residential Address</label>
            <textarea
              id="electrician-address"
              name="address"
              placeholder="Residential Address"
              value={formData.address}
              onChange={handleChange}
              required
            />
          </div>

          <h3>Professional Information &amp; KYC Documents</h3>

          <div className="signup-field-group">
            <label htmlFor="electrician-qualification">Primary Qualification</label>
            <select
              id="electrician-qualification"
              name="qualification"
              value={formData.qualification}
              onChange={handleChange}
              required
            >
              <option value="">Select Qualification</option>
              <option value="NVQ Level 3">NVQ Level 3</option>
              <option value="NVQ Level 4">NVQ Level 4</option>
              <option value="NVQ Level 5">NVQ Level 5</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-experience">Years of Experience</label>
            <input
              id="electrician-experience"
              type="number"
              name="experience"
              placeholder="Years of Experience"
              min="0"
              max="60"
              value={formData.experience}
              onChange={handleChange}
              required
            />
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-nic-doc">Upload NIC Document (PDF, JPG, PNG • Max 5 MB)</label>
            <input
              id="electrician-nic-doc"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                setNicDocument(e.target.files?.[0] || null);
                clearFieldError('nicDocument');
              }}
              required
            />
            {fieldErrors.nicDocument && <div className="signup-field-error">{fieldErrors.nicDocument}</div>}
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-cert-doc">Upload Primary NVQ Certificate (PDF, JPG, PNG • Max 5 MB)</label>
            <input
              id="electrician-cert-doc"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                setCertificate(e.target.files?.[0] || null);
                clearFieldError('certificate');
              }}
              required
            />
            {fieldErrors.certificate && <div className="signup-field-error">{fieldErrors.certificate}</div>}
          </div>

          <div className="signup-multi-upload">
            <div className="signup-multi-upload-header">
              <label htmlFor="electrician-additional-docs">
                Additional Qualification Documents (Max {MAX_ADDITIONAL_FILES})
              </label>
              <span className="signup-file-counter">
                {additionalFiles.length} / {MAX_ADDITIONAL_FILES}
              </span>
            </div>
            <span className="signup-field-hint">
              Optional: Upload up to 5 trade diplomas, safety certificates, or employer references (PDF, JPG, PNG • Max 5 MB each).
            </span>
            <input
              id="electrician-additional-docs"
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={additionalFiles.length >= MAX_ADDITIONAL_FILES}
              onChange={handleAdditionalFilesChange}
            />

            {fieldErrors.additionalFiles && (
              <div className="signup-field-error">{fieldErrors.additionalFiles}</div>
            )}

            {additionalFiles.length > 0 && (
              <div className="signup-file-list">
                {additionalFiles.map((file, idx) => (
                  <div key={`${file.name}-${file.size}-${idx}`} className="signup-file-item">
                    <div className="signup-file-meta">
                      <span className="signup-file-name">{file.name}</span>
                      <span className="signup-file-size">{formatFileSize(file.size)}</span>
                    </div>
                    <button
                      type="button"
                      className="signup-file-remove"
                      onClick={() => handleRemoveAdditionalFile(idx)}
                      aria-label={`Remove ${file.name}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <h3>Account Security</h3>

          <div className="signup-field-group">
            <label htmlFor="electrician-password">Create Password</label>
            <input
              id="electrician-password"
              type="password"
              name="password"
              placeholder="Create Password (min. 6 characters)"
              value={formData.password}
              onChange={handleChange}
              required
            />
            {fieldErrors.password && <div className="signup-field-error">{fieldErrors.password}</div>}
          </div>

          <div className="signup-field-group">
            <label htmlFor="electrician-confirm-password">Confirm Password</label>
            <input
              id="electrician-confirm-password"
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
            />
            {fieldErrors.confirmPassword && <div className="signup-field-error">{fieldErrors.confirmPassword}</div>}
          </div>

          <button type="submit" className="signup-submit-btn" disabled={loading}>
            {loading ? 'Submitting Application...' : 'Continue to 2D Circuit Simulator →'}
          </button>

          {message && (
            <div className={`signup-status-banner ${isError ? 'is-error' : 'is-success'}`}>
              {message}
            </div>
          )}
        </form>

        <p className="signup-login-link">
          Already have an account?{' '}
          <Link to="/login">Login here</Link>
        </p>
      </div>
    </div>
  );
}