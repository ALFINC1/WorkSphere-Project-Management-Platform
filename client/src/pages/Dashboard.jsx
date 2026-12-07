import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import WorkspaceManagement from './WorkspaceManagement';

export default function Dashboard() {
  const { user, logout, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.fullName);
  const [jobTitle, setJobTitle] = useState(user.jobTitle || '');
  const save = async (event) => {
    event.preventDefault();
    await updateProfile({ fullName, jobTitle });
    setEditing(false);
  };
  return (
    <main className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b bg-white px-6 py-4">
        <h1 className="text-xl font-bold text-indigo-700">WorkSphere</h1>
        <button onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Logout</button>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Dashboard</p>
          <h2 className="mt-2 text-3xl font-bold">Welcome, {user.fullName}</h2>
          {editing ? (
            <form onSubmit={save} className="mt-6 max-w-md space-y-4">
              <label className="block text-sm font-medium">Full name
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" />
              </label>
              <label className="block text-sm font-medium">Job title
                <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" />
              </label>
              <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Save profile</button>
            </form>
          ) : (
            <div className="mt-6">
              <p className="text-slate-600">{user.email}</p>
              <p className="text-slate-600">{user.jobTitle || 'No job title'}</p>
              <button onClick={() => setEditing(true)} className="mt-4 rounded-lg border px-4 py-2 font-semibold">Edit profile</button>
            </div>
          )}
        </div>
        <WorkspaceManagement user={user} />
      </section>
    </main>
  );
}
