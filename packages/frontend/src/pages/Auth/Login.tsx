import { useAuthStore } from '../../store/auth.store';
import React, { JSX, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function LoginPage(): JSX.Element {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const nav = useNavigate();

  const login = useAuthStore((state) => state.login);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!identifier.trim() || !password) {
      setErr('Please fill both fields.');
      return;
    }
    try {
      setLoading(true);
      await login(identifier.trim(), password);
      nav('/');
    } catch (err: any) {
      setErr(err?.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-start justify-center pt-24 bg-app-bg">
      <div className="w-full max-w-lg px-6">
        <div className="text-left mb-6 pl-2">
          <div className="text-5xl font-extrabold text-brand-500 leading-tight">circle</div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-6">
            <h2 className="text-3xl font-extrabold text-white">Login to Circle</h2>
          </div>

          <div className="bg-[color:var(--card)] rounded-2xl p-6 card-shadow border border-[rgba(255,255,255,0.03)]">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-300">Email/Username <span className="text-brand-500">*</span></label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="mt-2 w-full input-ghost"
                  placeholder="you@example.com or username"
                  autoComplete="username"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300">Password <span className="text-brand-500">*</span></label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-2 w-full input-ghost"
                  placeholder="Your password"
                  autoComplete="current-password"
                />
              </div>

              <div className="flex items-center justify-end text-sm">
                <Link to="/forgot" className="text-gray-300 hover:text-white">Forgot password?</Link>
              </div>

              {err && <div className="text-sm text-red-400">{err}</div>}

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-pill btn-brand shadow-inner hover:brightness-105 disabled:opacity-60 font-bold text-lg"
                >
                  {loading ? 'Logging in…' : 'Login'}
                </button>
              </div>
            </form>

            <div className="mt-4 text-center text-sm text-gray-300">
              Don't have an account yet?{' '}
              <Link to="/register" className="text-brand-500 font-semibold hover:underline">Create account</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
