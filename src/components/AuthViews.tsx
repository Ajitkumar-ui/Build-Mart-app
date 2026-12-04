import { useState, type FormEvent } from 'react';
import { ShieldCheck, UserCheck } from 'lucide-react';
import type { User } from '../types';
import { api, ApiError } from '../lib/api';
import { validateRegistrationInput } from '../lib/domain';

interface AuthViewsProps {
  mode: 'login' | 'register';
  adminClaimRequired: boolean;
  onSuccess: (user: User) => void;
  onSwitchMode: (mode: 'login' | 'register') => void;
}

export function AuthViews({
  mode,
  adminClaimRequired,
  onSuccess,
  onSwitchMode,
}: AuthViewsProps) {
  const [roleTab, setRoleTab] = useState<'customer' | 'admin'>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password });
      if (roleTab === 'admin' && res.user.role !== 'admin') {
        await api.logout();
        setError('This account does not have administrator privileges.');
        setLoading(false);
        return;
      }
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const fieldErrs = validateRegistrationInput({ name, email, phone, password });
    if (Object.keys(fieldErrs).length > 0) {
      setError(Object.values(fieldErrs)[0]);
      return;
    }

    setLoading(true);
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const fieldErrs = validateRegistrationInput({
      name: name || 'BuildCompare Administrator',
      email,
      phone: phone || '9000000000',
      password,
    });
    if (Object.keys(fieldErrs).length > 0) {
      setError(Object.values(fieldErrs)[0]);
      return;
    }

    setLoading(true);
    try {
      const res = await api.setupAdmin({
        name: name.trim() || 'BuildCompare Administrator',
        email: email.trim(),
        phone: phone.trim() || '+91 90000 00000',
        password,
      });
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Administrator setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCustomer = () => {
    setRoleTab('customer');
    setEmail('arjun.builder@example.com');
    setPassword('DemoCustomer2026');
    setError(null);
  };

  if (mode === 'register') {
    return (
      <main className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Create Customer Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Register to book construction materials and track delivery updates.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kiran Kumar"
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                Phone Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                Password (min. 6 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-orange-600 text-sm font-semibold text-white hover:bg-orange-500 disabled:bg-slate-300"
            >
              {loading ? 'Creating Account...' : 'Register Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('login');
              }}
              className="font-semibold text-orange-600 hover:text-orange-700"
            >
              Sign In
            </button>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setRoleTab('customer');
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              roleTab === 'customer'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Customer Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleTab('admin');
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              roleTab === 'admin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Portal
          </button>
        </div>

        {roleTab === 'admin' && adminClaimRequired ? (
          <>
            <h1 className="mt-5 font-display text-xl font-bold text-slate-900">
              First-Run Admin Setup
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              No administrator account has been configured yet. Claim the primary administrator
              account below; this setup locks automatically once saved.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleAdminSetup} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700">
                  Administrator Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Platform Administrator"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@buildcompare.local"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-pass" className="block text-xs font-semibold text-slate-700">
                  Choose Admin Password (min. 6 chars)
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-orange-600 disabled:bg-slate-300"
              >
                {loading ? 'Claiming Admin Account...' : 'Create & Claim Admin Account'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-5 font-display text-2xl font-bold text-slate-900">
              {roleTab === 'admin' ? 'Administrator Sign In' : 'Sign In to BuildCompare'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {roleTab === 'admin'
                ? 'Manage materials, suppliers, pricing, and delivery stages.'
                : 'Access your bookings, track deliveries, and manage your profile.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    roleTab === 'admin' ? 'admin@buildcompare.local' : 'you@example.com'
                  }
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-orange-600 disabled:bg-slate-300"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            {roleTab === 'customer' && (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={fillDemoCustomer}
                  className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Fill Sample Customer Credentials
                </button>
                <p className="text-center text-xs text-slate-600">
                  New customer?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      onSwitchMode('register');
                    }}
                    className="font-semibold text-orange-600 hover:text-orange-700"
                  >
                    Create an account
                  </button>
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
