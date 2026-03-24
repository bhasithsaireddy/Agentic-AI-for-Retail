import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './AuthPages.css';

export default function RegisterPage() {
  const { loginWithGoogle, registerWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', username: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setLoading(true);
    try {
      await loginWithGoogle();
      showToast('Welcome to SmartCart AI! 🎉', 'success');
      navigate('/');
    } catch (err) {
      setErrors({ server: err.code === 'auth/popup-closed-by-user' ? 'Sign-in cancelled.' : 'Google sign-in failed.' });
      setLoading(false);
    }
  };

  const validate = () => {
    const e = {};
    if (!form.username.trim()) e.username = 'Name is required';
    else if (form.username.trim().length < 2) e.username = 'Name must be at least 2 characters';
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email';
    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 6) e.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirm) e.confirm = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await registerWithEmail(form.email.trim(), form.password, form.username.trim());
      showToast('Account created! Welcome to SmartCart AI 🎉', 'success');
      navigate('/');
    } catch (err) {
      const msg = err.code === 'auth/email-already-in-use' ? 'An account with this email already exists.'
        : err.code === 'auth/weak-password' ? 'Password must be at least 6 characters.'
        : 'Registration failed. Please try again.';
      setErrors({ server: msg });
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="auth-logo">🛒 SmartCart AI</div>
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Join millions of happy SmartCart AI shoppers</p>

        <button className="btn auth-google-btn" onClick={handleGoogle} disabled={loading}>
          <svg width="18" height="18" viewBox="0 0 48 48" style={{flexShrink:0}}>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          Sign up with Google
        </button>

        <div className="auth-divider"><span>or register with email</span></div>

        {errors.server && <div className="auth-error">{errors.server}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className={`auth-field ${errors.username ? 'error' : ''}`}>
            <label>Full Name</label>
            <input type="text" placeholder="Your name" value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })} autoFocus />
            {errors.username && <span className="field-error">{errors.username}</span>}
          </div>
          <div className={`auth-field ${errors.email ? 'error' : ''}`}>
            <label>Email Address</label>
            <input type="email" placeholder="you@example.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>
          <div className={`auth-field ${errors.password ? 'error' : ''}`}>
            <label>Password</label>
            <input type="password" placeholder="At least 6 characters" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>
          <div className={`auth-field ${errors.confirm ? 'error' : ''}`}>
            <label>Confirm Password</label>
            <input type="password" placeholder="Repeat your password" value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            {errors.confirm && <span className="field-error">{errors.confirm}</span>}
          </div>
          <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
            {loading ? <span className="auth-spinner" /> : 'Create Account'}
          </button>
        </form>

        <div className="auth-links">
          <p>Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
