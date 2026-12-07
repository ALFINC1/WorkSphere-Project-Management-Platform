import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProjectManagement from '../components/ProjectManagement';
import {
  acceptInvitation,
  createInvitation,
  createWorkspace,
  deleteWorkspace,
  getMembers,
  getMyInvitations,
  getWorkspace,
  getWorkspaces,
  getWorkspaceInvitations,
  rejectInvitation,
  removeMember,
  revokeInvitation,
  updateMemberRole,
  updateWorkspace
} from '../services/workspaces';

const errorMessage = (error) => error.response?.data?.message || 'Something went wrong. Please try again.';

const Field = ({ label, ...props }) => (
  <label className="block text-sm font-medium text-slate-700">
    {label}
    <input {...props} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
  </label>
);

export default function WorkspaceManagement({ user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const invitationToken = searchParams.get('invitation');
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [workspace, setWorkspace] = useState(null);
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [myInvitations, setMyInvitations] = useState([]);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', description: '', logo: '' });
  const [settingsForm, setSettingsForm] = useState({ name: '', description: '', logo: '' });
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'member' });
  const [inviteUrl, setInviteUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    const [workspaceResponse, invitationResponse] = await Promise.all([
      getWorkspaces(),
      getMyInvitations()
    ]);
    const items = workspaceResponse.data.data.workspaces;
    setWorkspaces(items);
    setMyInvitations(invitationResponse.data.data.invitations);
    setSelectedId((current) => current && items.some((item) => item.id === current) ? current : items[0]?.id || '');
  }, []);

  useEffect(() => {
    loadWorkspaces().catch((requestError) => setError(errorMessage(requestError)));
  }, [loadWorkspaces]);

  const loadWorkspace = useCallback(async (id) => {
    if (!id) {
      setWorkspace(null);
      setMembers([]);
      setInvitations([]);
      return;
    }
    const [workspaceResponse, membersResponse] = await Promise.all([
      getWorkspace(id),
      getMembers(id)
    ]);
    const item = workspaceResponse.data.data.workspace;
    setWorkspace(item);
    setMembers(membersResponse.data.data.members);
    setSettingsForm({ name: item.name, description: item.description || '', logo: item.logo || '' });
    if (['owner', 'admin'].includes(item.members.find((member) => member.userId?.id === user.id)?.role)) {
      const invitationResponse = await getWorkspaceInvitations(id);
      setInvitations(invitationResponse.data.data.invitations);
    } else {
      setInvitations([]);
    }
  }, [user.id]);

  useEffect(() => {
    loadWorkspace(selectedId).catch((requestError) => setError(errorMessage(requestError)));
  }, [selectedId, loadWorkspace]);

  const membership = useMemo(
    () => workspace?.members.find((member) => member.userId?.id === user.id),
    [workspace, user.id]
  );
  const isOwner = membership?.role === 'owner';
  const canManage = ['owner', 'admin'].includes(membership?.role);

  const runAction = async (action, successMessage, after = loadWorkspaces) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      await after();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await createWorkspace(createForm);
      const created = response.data.data.workspace;
      setCreateForm({ name: '', description: '', logo: '' });
      setCreating(false);
      await loadWorkspaces();
      setSelectedId(created.id);
      setNotice('Workspace created.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const submitSettings = (event) => {
    event.preventDefault();
    runAction(() => updateWorkspace(selectedId, settingsForm), 'Workspace settings saved.', () => loadWorkspace(selectedId));
  };

  const submitInvite = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await createInvitation(selectedId, inviteForm);
      setInviteUrl(response.data.data.inviteUrl);
      setInviteForm({ email: '', role: 'member' });
      setNotice('Invitation created. Copy and share the invite link.');
      await loadWorkspace(selectedId);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const handleInvitation = async (accept) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (accept) {
        const response = await acceptInvitation(invitationToken);
        setSelectedId(response.data.data.workspace.id);
        setNotice('You joined the workspace.');
      } else {
        await rejectInvitation(invitationToken);
        setNotice('Invitation declined.');
      }
      searchParams.delete('invitation');
      setSearchParams(searchParams, { replace: true });
      await loadWorkspaces();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const pendingForUser = myInvitations.filter((item) => item.status === 'pending');

  return (
    <section className="mt-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Module 2</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">Workspaces &amp; teams</h2>
        </div>
        <button onClick={() => setCreating((value) => !value)} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">
          {creating ? 'Cancel' : 'Create workspace'}
        </button>
      </div>

      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

      {invitationToken && (
        <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
          <p className="font-semibold text-indigo-950">You have a workspace invitation</p>
          <p className="mt-1 text-sm text-indigo-800">Accept it to join, or decline it. You must be signed in with the invited email address.</p>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => handleInvitation(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Accept invitation</button>
            <button disabled={busy} onClick={() => handleInvitation(false)} className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-60">Decline</button>
          </div>
        </div>
      )}

      {pendingForUser.length > 0 && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Pending workspace invitation{pendingForUser.length === 1 ? '' : 's'}</p>
          <ul className="mt-2 space-y-1">
            {pendingForUser.map((item) => <li key={item.id}>{item.workspaceId?.name || 'Workspace'} · <span className="capitalize">{item.role}</span> · expires {new Date(item.expiresAt).toLocaleDateString()}</li>)}
          </ul>
          <p className="mt-2">Open the invite link you received to accept or decline.</p>
        </div>
      )}

      {creating && (
        <form onSubmit={submitCreate} className="mb-5 grid gap-4 rounded-2xl bg-white p-5 shadow-sm md:grid-cols-2">
          <Field label="Workspace name" required minLength={2} maxLength={100} value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} />
          <Field label="Logo URL (optional)" type="url" maxLength={500} value={createForm.logo} onChange={(event) => setCreateForm({ ...createForm, logo: event.target.value })} />
          <label className="block text-sm font-medium text-slate-700 md:col-span-2">Description
            <textarea maxLength={1000} rows={3} value={createForm.description} onChange={(event) => setCreateForm({ ...createForm, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
          </label>
          <button disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60 md:col-span-2 md:justify-self-start">Create workspace</button>
        </form>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)]">
        <aside className="h-fit rounded-2xl bg-white p-4 shadow-sm">
          <h3 className="mb-3 font-semibold text-slate-900">Your workspaces</h3>
          {workspaces.length === 0 ? (
            <p className="text-sm text-slate-500">No workspaces yet. Create one to get started.</p>
          ) : (
            <div className="space-y-2">
              {workspaces.map((item) => (
                <button key={item.id} onClick={() => { setSelectedId(item.id); setInviteUrl(''); }} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${selectedId === item.id ? 'bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200' : 'hover:bg-slate-50'}`}>
                  {item.logo ? <img src={item.logo} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-100 font-bold text-indigo-700">{item.name.slice(0, 1).toUpperCase()}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{item.name}</span>
                    <span className="block text-xs text-slate-500">{item.members.length} member{item.members.length === 1 ? '' : 's'}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <div className="space-y-5">
          {!workspace ? (
            <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">Select a workspace to view its team and settings.</div>
          ) : (
            <>
              <article className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {workspace.logo ? <img src={workspace.logo} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-100 text-lg font-bold text-indigo-700">{workspace.name.slice(0, 1).toUpperCase()}</span>}
                    <div className="min-w-0">
                      <h3 className="truncate text-xl font-bold text-slate-900">{workspace.name}</h3>
                      <p className="text-sm text-slate-500">{workspace.description || 'No description'} · {membership?.role}</p>
                    </div>
                  </div>
                  {isOwner && (
                    <button disabled={busy} onClick={() => {
                      if (window.confirm(`Delete "${workspace.name}" and its invitations?`)) {
                        runAction(() => deleteWorkspace(selectedId), 'Workspace deleted.');
                        setSelectedId('');
                      }
                    }} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Delete workspace</button>
                  )}
                </div>
                {canManage && (
                  <form onSubmit={submitSettings} className="mt-5 grid gap-3 border-t pt-5 md:grid-cols-2">
                    <Field label="Workspace name" required minLength={2} maxLength={100} value={settingsForm.name} onChange={(event) => setSettingsForm({ ...settingsForm, name: event.target.value })} />
                    <Field label="Logo URL" type="url" maxLength={500} value={settingsForm.logo} onChange={(event) => setSettingsForm({ ...settingsForm, logo: event.target.value })} />
                    <label className="block text-sm font-medium text-slate-700 md:col-span-2">Description
                      <textarea maxLength={1000} rows={2} value={settingsForm.description} onChange={(event) => setSettingsForm({ ...settingsForm, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                    </label>
                    <button disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 md:justify-self-start">Save settings</button>
                  </form>
                )}
              </article>

              <ProjectManagement
                key={selectedId}
                workspaceId={selectedId}
                workspaceRole={membership?.role}
                workspaceMembers={members}
                user={user}
              />

              <article className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">Members <span className="text-sm font-normal text-slate-500">({members.length})</span></h3>
                </div>
                <div className="divide-y">
                  {members.map((member) => {
                    const person = member.userId;
                    const canRemove = canManage && member.role !== 'owner' && (isOwner || member.role === 'member');
                    return (
                      <div key={person?.id || member.role} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {person?.avatar ? <img src={person.avatar} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 font-semibold text-slate-600">{person?.fullName?.slice(0, 1).toUpperCase() || '?'}</span>}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{person?.fullName || 'Former user'}{person?.id === user.id ? ' (you)' : ''}</p>
                            <p className="truncate text-xs text-slate-500">{person?.email || 'Account unavailable'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isOwner && member.role !== 'owner' ? (
                            <select aria-label={`Role for ${person?.fullName || 'member'}`} value={member.role} disabled={busy} onChange={(event) => runAction(() => updateMemberRole(selectedId, person.id, event.target.value), 'Member role updated.', () => loadWorkspace(selectedId))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
                              <option value="member">Member</option><option value="admin">Admin</option>
                            </select>
                          ) : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-600">{member.role}</span>}
                          {canRemove && person?.id && (
                            <button disabled={busy} onClick={() => runAction(() => removeMember(selectedId, person.id), 'Member removed.', () => loadWorkspace(selectedId))} className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-60">Remove</button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>

              {canManage && (
                <article className="rounded-2xl bg-white p-5 shadow-sm">
                  <h3 className="font-bold text-slate-900">Invite a teammate</h3>
                  <p className="mt-1 text-sm text-slate-500">Create a secure, seven-day invitation link and share it with the invited email address.</p>
                  <form onSubmit={submitInvite} className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <input type="email" required value={inviteForm.email} onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })} placeholder="teammate@example.com" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                    {isOwner && <select value={inviteForm.role} onChange={(event) => setInviteForm({ ...inviteForm, role: event.target.value })} aria-label="Invitation role" className="rounded-lg border border-slate-300 px-3 py-2"><option value="member">Member</option><option value="admin">Admin</option></select>}
                    <button disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60">Create invite</button>
                  </form>
                  {inviteUrl && <div className="mt-4 flex flex-col gap-2 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center">
                    <input readOnly aria-label="Invitation link" value={inviteUrl} className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none" />
                    <button onClick={() => {
                      if (!navigator.clipboard?.writeText) {
                        setError('Could not copy the link. Select and copy it manually.');
                        return;
                      }
                      navigator.clipboard.writeText(inviteUrl)
                        .then(() => setNotice('Invitation link copied.'))
                        .catch(() => setError('Could not copy the link. Select and copy it manually.'));
                    }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-white">Copy link</button>
                  </div>}
                  <div className="mt-5">
                    <h4 className="mb-2 text-sm font-semibold text-slate-800">Invitations</h4>
                    {invitations.length === 0 ? <p className="text-sm text-slate-500">No invitations yet.</p> : (
                      <div className="divide-y">
                        {invitations.map((invitation) => <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                          <div><p className="font-medium text-slate-800">{invitation.email} <span className="ml-1 capitalize text-slate-500">· {invitation.role}</span></p><p className="text-xs capitalize text-slate-500">{invitation.status} · expires {new Date(invitation.expiresAt).toLocaleDateString()}</p></div>
                          {invitation.status === 'pending' && <button disabled={busy} onClick={() => runAction(() => revokeInvitation(selectedId, invitation.id), 'Invitation revoked.', () => loadWorkspace(selectedId))} className="font-semibold text-red-600 hover:text-red-800 disabled:opacity-60">Revoke</button>}
                        </div>)}
                      </div>
                    )}
                  </div>
                </article>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
