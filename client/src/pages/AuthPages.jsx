import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Field = ({ label, error, ...props }) => (
  <label className="block text-sm font-medium text-slate-700">
    {label}
    <input {...props} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
    {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
  </label>
);

const getError = (error) => error.response?.data?.errors?.map((item) => item.message).join(' ') ||
  error.response?.data?.message || 'Something went wrong';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setLoading(true);
    try { await login(form); navigate(location.state?.from || '/dashboard', { replace: true }); }
    catch (err) { setError(getError(err)); }
    finally { setLoading(false); }
  };
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <h1 className="mb-6 text-3xl font-bold text-slate-900">Welcome back</h1>
        {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div className="space-y-4">
          <Field label="Email" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Field label="Password" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button disabled={loading} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white disabled:opacity-60">
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="mt-5 text-center text-sm text-slate-600">New to WorkSphere? <Link className="font-semibold text-indigo-600" to="/register" state={location.state}>Create account</Link></p>
      </form>
    </main>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', passwordConfirmation: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setLoading(true);
    try { await register(form); navigate(location.state?.from || '/dashboard', { replace: true }); }
    catch (err) { setError(getError(err)); }
    finally { setLoading(false); }
  };
  return (
    <main className="grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <h1 className="mb-6 text-3xl font-bold text-slate-900">Create your account</h1>
        {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div className="space-y-4">
          <Field label="Full name" required minLength={2} maxLength={80} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Field label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Field label="Password" type="password" required minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Field label="Confirm password" type="password" required value={form.passwordConfirmation} onChange={(e) => setForm({ ...form, passwordConfirmation: e.target.value })} />
        </div>
        <button disabled={loading} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white disabled:opacity-60">
          {loading ? 'Creating account...' : 'Create account'}
        </button>
        <p className="mt-5 text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-indigo-600" to="/login" state={location.state}>Sign in</Link></p>
      </form>
    </main>
  );
}
