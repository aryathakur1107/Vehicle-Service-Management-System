import { useState } from 'react';
import {
  AlertTriangle,
  Car,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/ToastContext';
import { useAuth } from '../lib/authContext';
import { APP_NAME, APP_TAGLINE } from '../lib/constants';
import { supabaseUrlHost, TARGET_SUPABASE_PROJECT_URL } from '../lib/supabase';

export default function Login() {
  const { isSupabaseConfigured, signIn, signUpAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signupNotice, setSignupNotice] = useState('');

  function validateForm() {
    const nextErrors = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      nextErrors.email = 'Administrator email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (mode === 'signup' && fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter administrator full name.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    setSignupNotice('');

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const result = await signUpAdmin(email, password, fullName);
        if (result?.session) {
          showToast('Supabase admin account created and signed in.', 'success');
          navigate('/dashboard', { replace: true });
        } else {
          setSignupNotice(
            'Admin account created in Supabase Auth. Confirm the email (or confirm the user in Supabase Dashboard -> Authentication -> Users), then sign in.'
          );
          setMode('signin');
        }
      } else {
        await signIn(email, password);
        showToast('Authenticated with Supabase successfully.', 'success');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-brand-panel">
        <div>
          <div className="brand-lockup">
            <div className="brand-logo-box" style={{ width: 48, height: 48 }}>
              <ClipboardList size={26} />
            </div>
            <div>
              <div className="brand-title" style={{ fontSize: 22 }}>
                {APP_NAME}
              </div>
              <div className="brand-subtitle" style={{ fontSize: 13 }}>
                {APP_TAGLINE}
              </div>
            </div>
          </div>

          <h2
            style={{
              color: '#FFFFFF',
              fontSize: 32,
              lineHeight: 1.2,
              marginTop: 44,
              maxWidth: 460,
            }}
          >
            Centralized Automobile Service Center Management
          </h2>
          <p style={{ color: '#CBD5E1', marginTop: 14, maxWidth: 460, fontSize: 15 }}>
            Streamline customer onboarding, vehicle job cards, mechanic scheduling, service
            histories, and GST-ready INR billing from one unified platform.
          </p>

          <div className="login-brand-features">
            <div className="login-feature-item">
              <Car size={20} style={{ color: '#60A5FA', flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Complete Vehicle Lifecycle</div>
                <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 2 }}>
                  Track registration plates, owner records, fuel types, and full repair timelines.
                </div>
              </div>
            </div>

            <div className="login-feature-item">
              <Wrench size={20} style={{ color: '#60A5FA', flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Service Bay &amp; Mechanic Dispatch</div>
                <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 2 }}>
                  Manage appointments, parts and labour breakdowns, and real-time job statuses.
                </div>
              </div>
            </div>

            <div className="login-feature-item">
              <ShieldCheck size={20} style={{ color: '#60A5FA', flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Automated ₹ GST Billing &amp; Analytics</div>
                <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 2 }}>
                  Generate printable tax invoices and monitor monthly workshop revenue trends.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: '#94A3B8', paddingTop: 24 }}>
          AUTOCARE PRO Platform &bull; Built with React, Vite &amp; Supabase
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div className="brand-logo-box" style={{ width: 34, height: 34 }}>
                <ClipboardList size={18} />
              </div>
              <span
                style={{
                  fontWeight: 800,
                  fontSize: 16,
                  color: 'var(--color-navy)',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                }}
              >
                {APP_NAME}
              </span>
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>Admin Portal Login</h1>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: 4 }}>
              Sign in with your Supabase administrator account.
            </p>
          </div>

          {!isSupabaseConfigured ? (
            <div className="alert-banner warning" style={{ marginBottom: 18 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 12.5 }}>
                <strong>Supabase Key Required:</strong> Replace <code>YOUR_PUBLISHABLE_KEY</code>{' '}
                in <code>.env</code> with your real publishable key for{' '}
                <code>{TARGET_SUPABASE_PROJECT_URL}</code> and restart <code>npm run dev</code>.
              </div>
            </div>
          ) : (
            <div className="alert-banner info" style={{ marginBottom: 18 }}>
              <Database size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 12.5 }}>
                <strong>Supabase Connected:</strong> Authenticating against{' '}
                <code>{supabaseUrlHost}</code> via Supabase Auth.
              </div>
            </div>
          )}

          <div className="login-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`login-tab ${mode === 'signin' ? 'active' : ''}`}
              onClick={() => {
                setMode('signin');
                setErrors({});
                setServerError('');
              }}
            >
              Admin Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`login-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => {
                setMode('signup');
                setErrors({});
                setServerError('');
              }}
            >
              Register Admin
            </button>
          </div>

          {serverError && (
            <div className="alert-banner danger" style={{ marginBottom: 16 }} role="alert">
              <span style={{ fontSize: 12.5 }}>{serverError}</span>
            </div>
          )}

          {signupNotice && (
            <div className="alert-banner success" style={{ marginBottom: 16 }} role="status">
              <span style={{ fontSize: 12.5 }}>{signupNotice}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 15 }}
          >
            {mode === 'signup' && (
              <div className="form-field">
                <label className="form-label" htmlFor="login-fullname">
                  Administrator Full Name <span className="required-mark">*</span>
                </label>
                <input
                  id="login-fullname"
                  type="text"
                  className={`form-input ${errors.fullName ? 'has-error' : ''}`}
                  placeholder="e.g. Vikramaditya Rao"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {errors.fullName && <span className="form-error">{errors.fullName}</span>}
              </div>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="login-email">
                Email Address <span className="required-mark">*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--color-text-muted)',
                  }}
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  className={`form-input ${errors.email ? 'has-error' : ''}`}
                  style={{ paddingLeft: 36 }}
                  placeholder="admin@autocarepro.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">
                Password <span className="required-mark">*</span>
              </label>
              <div className="password-input-wrap">
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--color-text-muted)',
                  }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className={`form-input ${errors.password ? 'has-error' : ''}`}
                  style={{ paddingLeft: 36, paddingRight: 38 }}
                  placeholder="Enter password (min. 6 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
              disabled={submitting}
            >
              {mode === 'signup' ? <UserPlus size={17} /> : null}
              {submitting
                ? 'Authenticating...'
                : mode === 'signup'
                ? 'Create Supabase Admin Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          <div
            style={{
              marginTop: 18,
              padding: 12,
              borderRadius: 10,
              backgroundColor: 'var(--color-surface-muted)',
              border: '1px solid var(--color-border)',
              fontSize: 12,
              color: 'var(--color-text-secondary)',
            }}
          >
            <strong>Supabase Authentication:</strong> Sign in with your existing admin account or
            create a new one via the <em>Register Admin</em> tab. No credentials are hardcoded in
            client source code.
          </div>
        </div>
      </section>
    </div>
  );
}
