import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addProjectMember,
  createProject,
  deleteProject,
  getProject,
  getProjects,
  removeProjectMember,
  updateProject
} from '../services/projects';

const statuses = [
  ['planning', 'Planning'],
  ['active', 'Active'],
  ['on_hold', 'On Hold'],
  ['completed', 'Completed'],
  ['archived', 'Archived']
];
const priorities = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['urgent', 'Urgent']
];
const sortFields = [
  ['updatedAt', 'Recently updated'],
  ['name', 'Name'],
  ['status', 'Status'],
  ['priority', 'Priority'],
  ['startDate', 'Start date'],
  ['dueDate', 'Due date'],
  ['createdAt', 'Created date']
];

const errorMessage = (error) => error.response?.data?.message || 'Something went wrong. Please try again.';
const personId = (person) => person?.id || person?._id;
const dateValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';
const emptyProject = (userId) => ({
  name: '',
  description: '',
  status: 'planning',
  priority: 'medium',
  startDate: '',
  dueDate: '',
  ownerId: userId
});

const badgeClass = (kind, value) => {
  const palettes = kind === 'status'
    ? { planning: 'bg-slate-100 text-slate-700', active: 'bg-emerald-100 text-emerald-800', on_hold: 'bg-amber-100 text-amber-800', completed: 'bg-blue-100 text-blue-800', archived: 'bg-violet-100 text-violet-800' }
    : { low: 'bg-slate-100 text-slate-700', medium: 'bg-sky-100 text-sky-800', high: 'bg-orange-100 text-orange-800', urgent: 'bg-red-100 text-red-800' };
  return palettes[value] || 'bg-slate-100 text-slate-700';
};

const ProjectFields = ({ value, onChange, people, canAssignOwner }) => (
  <>
    <label className="block text-sm font-medium text-slate-700">Project name
      <input required minLength={2} maxLength={120} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
    </label>
    <label className="block text-sm font-medium text-slate-700">Owner
      <select disabled={!canAssignOwner} value={value.ownerId} onChange={(event) => onChange({ ...value, ownerId: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100">
        {people.map((person) => <option key={personId(person)} value={personId(person)}>{person.fullName}</option>)}
      </select>
    </label>
    <label className="block text-sm font-medium text-slate-700">Status
      <select value={value.status} onChange={(event) => onChange({ ...value, status: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
        {statuses.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <label className="block text-sm font-medium text-slate-700">Priority
      <select value={value.priority} onChange={(event) => onChange({ ...value, priority: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
        {priorities.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <label className="block text-sm font-medium text-slate-700">Start date
      <input type="date" value={value.startDate} onChange={(event) => onChange({ ...value, startDate: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
    </label>
    <label className="block text-sm font-medium text-slate-700">Due date
      <input type="date" value={value.dueDate} onChange={(event) => onChange({ ...value, dueDate: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
    </label>
    <label className="block text-sm font-medium text-slate-700 md:col-span-2">Description
      <textarea maxLength={2000} rows={3} value={value.description} onChange={(event) => onChange({ ...value, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
    </label>
  </>
);

export default function ProjectManagement({ workspaceId, workspaceRole, workspaceMembers, user }) {
  const people = useMemo(() => workspaceMembers.map((member) => member.userId).filter((person) => personId(person)), [workspaceMembers]);
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '', priority: '', ownerId: '', sortBy: 'updatedAt', order: 'desc' });
  const [createForm, setCreateForm] = useState(() => emptyProject(user.id));
  const [editForm, setEditForm] = useState(() => emptyProject(user.id));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newMemberId, setNewMemberId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const query = useMemo(() => Object.fromEntries(
    Object.entries(filters).filter(([key, value]) => key === 'sortBy' || key === 'order' || Boolean(value))
  ), [filters]);

  const loadProjects = useCallback(async () => {
    const response = await getProjects(workspaceId, query);
    const items = response.data.data.projects;
    setProjects(items);
    setSelectedId((current) => current && items.some((item) => item.id === current) ? current : items[0]?.id || '');
    setSelectedProject((current) => items.find((item) => item.id === current?.id) || current || items[0] || null);
  }, [workspaceId, query]);

  useEffect(() => {
    let active = true;
    getProjects(workspaceId, query)
      .then((response) => {
        if (!active) return;
        const items = response.data.data.projects;
        setProjects(items);
        setSelectedId((current) => current && items.some((item) => item.id === current) ? current : items[0]?.id || '');
        setSelectedProject((current) => items.find((item) => item.id === current?.id) || current || items[0] || null);
        setError('');
      })
      .catch((requestError) => { if (active) setError(errorMessage(requestError)); });
    return () => { active = false; };
  }, [workspaceId, query]);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === selectedId) || selectedProject,
    [projects, selectedId, selectedProject]
  );
  const isWorkspaceAdmin = ['owner', 'admin'].includes(workspaceRole);
  const canManageProject = Boolean(activeProject && (
    isWorkspaceAdmin || personId(activeProject.ownerId) === user.id
  ));

  useEffect(() => {
    if (!activeProject) return;
    setSelectedProject(activeProject);
    setEditForm({
      name: activeProject.name,
      description: activeProject.description || '',
      status: activeProject.status,
      priority: activeProject.priority,
      startDate: dateValue(activeProject.startDate),
      dueDate: dateValue(activeProject.dueDate),
      ownerId: personId(activeProject.ownerId)
    });
  }, [activeProject]);

  const selectProject = async (project) => {
    setSelectedId(project.id);
    setSelectedProject(project);
    try {
      const response = await getProject(workspaceId, project.id);
      setSelectedProject(response.data.data.project);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const payloadFromForm = (form) => ({
    ...form,
    startDate: form.startDate || null,
    dueDate: form.dueDate || null
  });

  const submitCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await createProject(workspaceId, payloadFromForm(createForm));
      const project = response.data.data.project;
      setCreating(false);
      setCreateForm(emptyProject(user.id));
      setSelectedId(project.id);
      setSelectedProject(project);
      await loadProjects();
      setSelectedId(project.id);
      setNotice('Project created.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const submitUpdate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await updateProject(workspaceId, activeProject.id, payloadFromForm(editForm));
      setSelectedProject(response.data.data.project);
      await loadProjects();
      setNotice('Project details saved.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
      setEditing(false);
    }
  };

  const removeProject = async () => {
    if (!window.confirm(`Delete "${activeProject.name}"? This cannot be undone.`)) return;
    setBusy(true);
    setError('');
    try {
      await deleteProject(workspaceId, activeProject.id);
      setSelectedId('');
      setSelectedProject(null);
      await loadProjects();
      setNotice('Project deleted.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const addMember = async (event) => {
    event.preventDefault();
    if (!newMemberId || !activeProject) return;
    setBusy(true);
    setError('');
    try {
      const response = await addProjectMember(workspaceId, activeProject.id, newMemberId);
      setSelectedProject(response.data.data.project);
      setNewMemberId('');
      await loadProjects();
      setNotice('Project member added.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (memberId) => {
    setBusy(true);
    setError('');
    try {
      const response = await removeProjectMember(workspaceId, activeProject.id, memberId);
      setSelectedProject(response.data.data.project);
      await loadProjects();
      setNotice('Project member removed.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const assignedIds = new Set((activeProject?.members || []).map(personId));
  const availablePeople = people.filter((person) => (
    personId(person) !== personId(activeProject?.ownerId) && !assignedIds.has(personId(person))
  ));

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Module 3</p>
          <h3 className="mt-1 text-xl font-bold text-slate-900">Projects</h3>
          <p className="mt-1 text-sm text-slate-500">Workspace projects are visible to all workspace members.</p>
        </div>
        <button onClick={() => { setCreating((value) => !value); setError(''); }} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          {creating ? 'Cancel' : 'New project'}
        </button>
      </div>

      {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

      {creating && (
        <form onSubmit={submitCreate} className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
          <h4 className="font-semibold text-slate-900 md:col-span-2">Create a project</h4>
          <ProjectFields value={createForm} onChange={setCreateForm} people={people} canAssignOwner={isWorkspaceAdmin} />
          <button disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60 md:col-span-2 md:justify-self-start">Create project</button>
        </form>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <input aria-label="Search projects" type="search" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Search projects..." className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-1" />
        <select aria-label="Filter by status" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All statuses</option>{statuses.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select aria-label="Filter by priority" value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All priorities</option>{priorities.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select aria-label="Filter by owner" value={filters.ownerId} onChange={(event) => setFilters({ ...filters, ownerId: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All owners</option>{people.map((person) => <option key={personId(person)} value={personId(person)}>{person.fullName}</option>)}
        </select>
        <select aria-label="Sort projects" value={filters.sortBy} onChange={(event) => setFilters({ ...filters, sortBy: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          {sortFields.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select aria-label="Sort direction" value={filters.order} onChange={(event) => setFilters({ ...filters, order: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="desc">Descending</option><option value="asc">Ascending</option>
        </select>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {projects.length === 0 ? <p className="rounded-xl border border-dashed p-5 text-sm text-slate-500 md:col-span-2 xl:col-span-3">No projects match these filters. Create a project or adjust the search.</p> : projects.map((project) => (
          <button key={project.id} onClick={() => selectProject(project)} className={`rounded-xl border p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 ${selectedId === project.id ? 'border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-200' : 'border-slate-200'}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="line-clamp-2 font-semibold text-slate-900">{project.name}</span>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${badgeClass('priority', project.priority)}`}>{project.priority}</span>
            </div>
            <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-500">{project.description || 'No description'}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-1 text-xs font-medium ${badgeClass('status', project.status)}`}>{statuses.find(([id]) => id === project.status)?.[1]}</span>
              <span className="text-xs text-slate-500">Owner: {project.ownerId?.fullName || 'Unknown'}</span>
            </div>
          </button>
        ))}
      </div>

      {activeProject && (
        <article className="mt-5 rounded-xl border border-slate-200 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="text-lg font-bold text-slate-900">{activeProject.name}</h4>
              <p className="mt-1 text-sm text-slate-500">{activeProject.description || 'No description'}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass('status', activeProject.status)}`}>{statuses.find(([id]) => id === activeProject.status)?.[1]}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass('priority', activeProject.priority)}`}>{activeProject.priority}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">Owner: {activeProject.ownerId?.fullName || 'Unknown'}</span>
                {activeProject.startDate && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">Starts {dateValue(activeProject.startDate)}</span>}
                {activeProject.dueDate && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">Due {dateValue(activeProject.dueDate)}</span>}
              </div>
            </div>
            {canManageProject && <div className="flex gap-2">
              <button onClick={() => { setEditing((value) => !value); setError(''); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">{editing ? 'Cancel edit' : 'Edit'}</button>
              <button disabled={busy} onClick={removeProject} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Delete</button>
            </div>}
          </div>

          {editing && canManageProject && <form onSubmit={submitUpdate} className="mt-5 grid gap-3 border-t pt-5 md:grid-cols-2">
            <ProjectFields value={editForm} onChange={setEditForm} people={people} canAssignOwner={isWorkspaceAdmin} />
            <button disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60 md:col-span-2 md:justify-self-start">Save project</button>
          </form>}

          <div className="mt-5 border-t pt-4">
            <h5 className="font-semibold text-slate-900">Project members</h5>
            {activeProject.members?.length ? <ul className="mt-2 flex flex-wrap gap-2">
              {activeProject.members.map((person) => <li key={personId(person)} className="flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-3 pr-2 text-sm text-slate-700">
                {person.fullName}
                {canManageProject && <button aria-label={`Remove ${person.fullName}`} disabled={busy} onClick={() => removeMember(personId(person))} className="font-bold text-slate-500 hover:text-red-600 disabled:opacity-60">×</button>}
              </li>)}
            </ul> : <p className="mt-2 text-sm text-slate-500">No members assigned beyond the project owner.</p>}
            {canManageProject && availablePeople.length > 0 && <form onSubmit={addMember} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select aria-label="Workspace member to add" required value={newMemberId} onChange={(event) => setNewMemberId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select a workspace member</option>
                {availablePeople.map((person) => <option key={personId(person)} value={personId(person)}>{person.fullName}</option>)}
              </select>
              <button disabled={busy || !newMemberId} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">Add member</button>
            </form>}
          </div>
        </article>
      )}
    </section>
  );
}
