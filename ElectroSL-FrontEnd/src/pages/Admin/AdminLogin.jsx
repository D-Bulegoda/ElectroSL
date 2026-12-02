import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginUser } from '../../services/authService';
import { AuthContext } from '../../context/contexts';
import { ZapIcon, AlertTriangleIcon } from '../../components/admin/AdminIcons';
import './admin.css';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const data = await loginUser({ email: trimmedEmail, password });

      if (data.role !== 'Admin') {
        throw new Error('Access denied. Administrator privileges required.');
      }

      login(data.token, {
        userId: data.userId,
        email: data.email,
        role: data.role,
        name: data.name
      });

      navigate('/admin/dashboard');
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="admin-login-card">
        {/* Branding */}
        <div className="admin-login-brand">
          <div className="admin-login-logo" aria-hidden="true">
            <ZapIcon size={22} color="#ffffff" />
          </div>
          <h1 className="admin-login-title">
            Electro<span style={{ color: '#2563eb' }}>SL</span>
          </h1>
          <p className="admin-login-subtitle">Administrator Portal</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="finance-alert finance-alert-error"
            style={{ marginBottom: '1.25rem' }}
          >
            <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="admin-form-group">
            <label htmlFor="admin-email" className="admin-label">
              Email Address
            </label>
            <input
              id="admin-email"
              type="email"
              className="admin-input"
              autoComplete="email"
              required
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@electrosl.lk"
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password" className="admin-label">
              Password
            </label>
            <div className="admin-login-password-wrap">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                className="admin-input admin-login-password-input"
                autoComplete="current-password"
                required
                disabled={loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="admin-login-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={loading}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="admin-btn admin-btn-primary"
            style={{ width: '100%', padding: '0.65rem 1rem', marginTop: '0.35rem' }}
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            disabled={loading}
            className="admin-btn admin-btn-ghost"
            style={{ width: '100%', fontSize: '0.78rem' }}
          >
            Return to ElectroSL Homepage
          </button>
        </form>
      </div>
    </main>
  );
}
