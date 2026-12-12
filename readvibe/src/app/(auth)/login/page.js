'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AiOutlineEye,
  AiOutlineEyeInvisible,
  AiOutlineArrowLeft,
  AiOutlineLock
} from 'react-icons/ai';
import { useAuth } from '@/hooks';
import { safeReturnTo } from '@/services/auth-navigation';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));
  const { loginWithApi } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef(null);
  const submitting = useRef(false);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError('');

    try {
      await loginWithApi(email.trim(), password, rememberMe);
      router.replace(returnTo);
    } catch (err) {
      setError(err.message || 'Login gagal.');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="container-fluid p-0 rv-auth-page d-flex bg-white">
      <div className="row g-0 w-100 rv-auth-page">
        {/* Left Side: Artwork & Branding */}
        <div
          className="col-lg-6 d-none d-lg-flex flex-column align-items-center justify-content-center px-5 py-4 rv-auth-artwork"
        >
          <Link href="/discover" className="d-flex justify-content-center mb-4 rv-auth-logo" aria-label="ReadVibe — Discover">
            <img src="/assets/logos/readvibe-horizontal-color.png" alt="ReadVibe" className="w-100 h-auto" style={{ objectFit: 'contain' }} />
          </Link>
          <div className="rv-auth-artwork-copy text-center">
            <h1
              className="rv-auth-heading fw-bold mb-3"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)', lineHeight: 1.15 }}
            >
              Your next chapter
              <br />
              starts here.
            </h1>
            <p className="lead text-muted mb-3" style={{ fontSize: '1.1rem' }}>
              Build your shelf. Find your vibe. Share your stories.
            </p>

            <img
              src="/assets/illustrations/books-login.png"
              alt="Books and flowers"
              className="rv-auth-illustration img-fluid d-block mx-auto"
            />

            <div className="mt-3">
              <p
                className="fst-italic text-muted mb-1"
                style={{ fontFamily: 'var(--font-editorial)', fontSize: '1.05rem' }}
              >
                Books. Better days. Brighter you.
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div
          className="col-lg-6 d-flex flex-column justify-content-center p-4 p-md-5 position-relative"
          style={{ backgroundColor: '#FAF7F2' }}
        >
          {/* Decorative Corner Leaves (matching screenshot style) */}
          <div
            className="position-absolute top-0 end-0 p-3 opacity-25 d-none d-md-block pointer-events-none"
            style={{ fontSize: '2.5rem', userSelect: 'none' }}
          >
            🌿
          </div>
          <div
            className="position-absolute bottom-0 end-0 p-3 opacity-25 d-none d-md-block pointer-events-none"
            style={{ fontSize: '2.5rem', userSelect: 'none' }}
          >
            🍃
          </div>

          <div className="w-100 mx-auto" style={{ maxWidth: '440px' }}>
            <Link href="/discover" className="d-flex d-lg-none justify-content-center mx-auto mb-4 rv-auth-logo" aria-label="ReadVibe — Discover">
              <img src="/assets/logos/readvibe-horizontal-color.png" alt="ReadVibe" className="w-100 h-auto" style={{ objectFit: 'contain' }} />
            </Link>
            {/* Back link */}
            <div className="mb-4">
              <Link
                href="/discover"
                className="text-decoration-none small fw-semibold d-inline-flex align-items-center gap-2"
                style={{ color: '#D96B50' }}
              >
                <AiOutlineArrowLeft size={14} /> Back to discover
              </Link>
            </div>

            <h2
              className="display-6 fw-bold mb-1"
              style={{ fontFamily: 'var(--font-editorial)', color: 'var(--rv-ink-plum)' }}
            >
              Welcome back.
            </h2>
            <p className="text-muted small mb-4">
              Pick up where you left off, and see what&apos;s new on your shelf.
            </p>

            {error && (
              <div id="login-error" ref={errorRef} role="alert" tabIndex={-1} className="alert alert-danger py-2 small rounded-3 mb-3">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin}>
              {/* Email Address */}
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label small fw-bold text-dark mb-1">Email address</label>
                <input
                  type="email"
                  id="login-email"
                  name="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={loading}
                  aria-describedby={error ? 'login-error' : undefined}
                  className="form-control rounded-3 bg-white"
                  style={{ borderColor: '#E5DFD7', padding: '10px 14px' }}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              {/* Password */}
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label htmlFor="login-password" className="form-label small fw-bold text-dark mb-0">Password</label>
                  <Link
                    href="/forgot-password"
                    className="small text-decoration-none fw-semibold"
                    style={{ color: '#D96B50', fontSize: '13px' }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="input-group rounded-3 overflow-hidden border bg-white" style={{ borderColor: '#E5DFD7' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
                    name="password"
                    autoComplete="current-password"
                    disabled={loading}
                    aria-describedby={error ? 'login-error' : undefined}
                    className="form-control border-0 bg-transparent shadow-none"
                    style={{ padding: '10px 14px' }}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-transparent border-0 text-muted px-3"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                  >
                    {showPassword ? <AiOutlineEyeInvisible size={18} /> : <AiOutlineEye size={18} />}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="form-check mb-4">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="rememberCheck"
                  checked={rememberMe}
                  disabled={loading}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ accentColor: '#D96B50' }}
                />
                <label className="form-check-label small text-muted" htmlFor="rememberCheck">
                  Keep me signed in
                </label>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn w-100 rounded-3 py-3 fw-semibold text-white shadow-sm mb-4"
                aria-busy={loading}
                style={{ backgroundColor: 'var(--rv-ink-plum)' }}
              >
                {loading ? 'Signing in...' : 'Sign in →'}
              </button>

              <div className="text-center mb-4">
                <span className="text-muted small">Don&apos;t have an account? </span>
                <Link
                  href="/register"
                  className="small fw-semibold text-decoration-none"
                  style={{ color: '#D96B50' }}
                >
                  Create account
                </Link>
              </div>

              {/* Security note */}
              <div className="d-flex align-items-center justify-content-center gap-2 text-muted small" style={{ fontSize: '12px' }}>
                <AiOutlineLock size={14} /> Your reading journey, safely yours.
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
