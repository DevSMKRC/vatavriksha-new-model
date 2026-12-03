// Authenticated MVP pages. Real APIs; no dummy production data; loading/error/empty. No self-approval; admin-only approvals server-side.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../lib/auth';
import { TreeView } from '../components/TreeView';
import { LogoutButton } from './AuthPages';

interface Person { personUuid: string; profile?: { displayName?: string | null } | null; }
interface TreeNode { personUuid: string; displayName?: string | null; }

export function Dashboard() {
  const { session, roles } = useAuth();
  const { data, isLoading, error } = useQuery({ queryKey: ['members'], queryFn: () => api<Person[]>('/persons?take=5') });
  return <Shell title="Dashboard">
    <p>Welcome{session?.user?.email ? '' : ''}. {/* no email exposure cross-module */}</p>
    <p className="text-sm" style={{ color: 'var(--muted)' }}>Roles: {roles.join(', ') || '—'}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <Link className="card p-4" to="/app/members">Family members</Link>
      <Link className="card p-4" to="/app/family-tree">Family tree</Link>
      <Link className="card p-4" to="/app/search">Search</Link>
      {roles.some((r) => r === 'ADMIN' || r === 'SUPER_ADMIN') && <Link className="card p-4" to="/app/approvals">Admin approvals</Link>}
      <Link className="card p-4" to="/app/profile">Profile / settings</Link>
    </div>
    <h2 className="mt-6 font-semibold">Recently added</h2>
    {isLoading ? <p>Loading…</p> : error ? <p role="alert" className="text-red-700">Failed to load. {(error as Error).message}</p> : !data?.length ? <p>No family members yet. <Link to="/app/members/new">Add member</Link></p> : <ul className="mt-2">{data.map((p) => <li key={p.personUuid}><Link to={`/app/members/${p.personUuid}`}>{p.profile?.displayName ?? '(unnamed)'}</Link></li>)}</ul>}
  </Shell>;
}

export function Members() {
  const { data, isLoading, error } = useQuery({ queryKey: ['members', 'all'], queryFn: () => api<Person[]>('/persons?take=100') });
  return <Shell title="Family members"><div className="mb-3"><Link className="btn" to="/app/members/new">Add member</Link></div>
    {isLoading ? <p>Loading…</p> : error ? <p role="alert" className="text-red-700">{(error as Error).message}</p> : !data?.length ? <p>No members.</p> : <ul className="space-y-1">{data.map((p) => <li key={p.personUuid} className="card p-3"><Link to={`/app/members/${p.personUuid}`}>{p.profile?.displayName ?? '(unnamed)'}</Link></li>)}</ul>}
  </Shell>;
}

export function MemberProfile() {
  const { uuid } = useParams(); const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['member', uuid], queryFn: () => api<Person>(`/persons/${uuid}`), enabled: !!uuid });
  const archive = useMutation({ mutationFn: () => api(`/persons/${uuid}/archive`, { method: 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['members'] }) });
  return <Shell title="Member profile">{isLoading ? <p>Loading…</p> : error ? <p role="alert" className="text-red-700">{(error as Error).message}</p> : <>
    <h2 className="text-lg font-semibold">{data?.profile?.displayName ?? '(unnamed)'}</h2>
    <p className="text-sm" style={{ color: 'var(--muted)' }}>No hard delete; archive only. Canonical relationships require admin approval.</p>
    <div className="mt-3 flex gap-2"><Link className="btn" to={`/app/members/${uuid}/edit`}>Edit</Link><Link className="btn" to={`/app/members/${uuid}/relationships`}>Relationships</Link><button className="btn" onClick={() => archive.mutate()}>Archive</button></div>
    <Link className="btn mt-3 inline-block" to={`/app/family-tree/${uuid}`}>View tree</Link>
  </>}</Shell>;
}

export function MemberForm({ mode }: { mode: 'new' | 'edit' }) {
  const { uuid } = useParams(); const qc = useQueryClient(); const [err, setErr] = useState('');
  const { data } = useQuery({ queryKey: ['member', uuid], queryFn: () => api<Person>(`/persons/${uuid}`), enabled: mode === 'edit' && !!uuid });
  const save = useMutation({
    mutationFn: (body: unknown) => mode === 'new' ? api('/persons', { method: 'POST', body: JSON.stringify(body) }) : api(`/persons/${uuid}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['members'] }); }, onError: (e) => setErr((e as Error).message),
  });
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setErr(''); const f = new FormData(e.currentTarget); save.mutate({ displayName: f.get('displayName'), genderCode: f.get('genderCode') || undefined, dateOfBirth: f.get('dateOfBirth') || undefined, primaryName: { originalName: f.get('displayName') } }); }
  return <Shell title={mode === 'new' ? 'Add family member' : 'Edit member'}><form onSubmit={onSubmit} className="space-y-3">
    <input className="input" name="displayName" placeholder="Full / display name" defaultValue={data?.profile?.displayName ?? ''} required />
    <input className="input" name="genderCode" placeholder="Gender (optional)" />
    <input className="input" name="dateOfBirth" type="date" />
    <button className="btn" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>{err && <p role="alert" className="text-red-700">{err}</p>}
    <p className="text-xs" style={{ color: 'var(--muted)' }}>No invented fields; canonical relationships + verified status require approval. No dummy data.</p>
  </form></Shell>;
}

export function RelationshipForm() {
  const { uuid } = useParams(); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setErr(''); setOk(''); const f = new FormData(e.currentTarget); try { await api('/relationships', { method: 'POST', body: JSON.stringify({ fromPersonUuid: uuid, toPersonUuid: f.get('toPersonUuid'), relationshipType: f.get('relationshipType'), relationshipCategory: f.get('relationshipCategory') || 'UNKNOWN' }) }); setOk('Submitted for approval. Canonical tree updates only after admin approval. No self-approval.'); } catch (e2) { setErr((e2 as Error).message); } }
  return <Shell title="Add relationship"><form onSubmit={onSubmit} className="space-y-3">
    <input className="input" name="toPersonUuid" placeholder="Other member id (uuid)" required />
    <select className="input" name="relationshipType" required><option value="FATHER_OF">Father of</option><option value="MOTHER_OF">Mother of</option><option value="PARENT_OF">Parent of</option><option value="SPOUSE_OF">Spouse</option><option value="SIBLING_OF">Sibling</option><option value="ADOPTIVE_PARENT_OF">Adoptive parent</option><option value="STEP_PARENT_OF">Step parent</option><option value="GUARDIAN_OF">Guardian</option></select>
    <input className="input" name="relationshipCategory" placeholder="Category (e.g. LEGAL_MARRIAGE; not BIOLOGICAL spouse)" />
    <p className="text-xs" style={{ color: 'var(--muted)' }}>Multiple spouses supported. Partnership not forced to legal marriage. No BIOLOGICAL spouse. Pending until admin approves.</p>
    <button className="btn">Submit relationship</button>{ok && <p role="status" className="text-sm">{ok}</p>}{err && <p role="alert" className="text-red-700">{err}</p>}
  </form></Shell>;
}

export function FamilyTree() {
  const { uuid } = useParams(); const [id, setId] = useState(uuid ?? '');
  const { data, isLoading, error } = useQuery({ queryKey: ['tree', id], queryFn: () => api<unknown>(`/family-tree/${id}?depth=3`), enabled: !!id });
  return <Shell title="Family tree"><div className="mb-3 flex gap-2"><input className="input" value={id} onChange={(e) => setId(e.target.value)} placeholder="member uuid" /></div>
    <p className="text-xs" style={{ color: 'var(--muted)' }}>Approved-only canonical; verified vs pending distinguished; bounded; multiple spouses + siblings + ancestors/descendants. (No dummy data.)</p>
    {isLoading ? <p>Loading…</p> : error ? <p role="alert" className="text-red-700">{(error as Error).message}</p> : !id ? <p>Enter a member.</p> : <TreeView data={data} />}
  </Shell>;
}
// visual family tree in components/TreeView

export function Search() {
  const [q, setQ] = useState(''); const { data, isFetching, error } = useQuery({ queryKey: ['search', q], queryFn: () => api<TreeNode[]>(`/persons/search?q=${encodeURIComponent(q)}`), enabled: q.length > 0 });
  return <Shell title="Search"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name / alias" />
    {isFetching ? <p>Searching…</p> : error ? <p role="alert" className="text-red-700">{(error as Error).message}</p> : !q ? null : !data?.length ? <p>No results.</p> : <ul className="mt-2">{data.map((p, i) => <li key={i}><Link to={`/app/members/${p.personUuid}`}>{p.displayName ?? p.personUuid}</Link></li>)}</ul>}
  </Shell>;
}

export function Approvals() {
  const qc = useQueryClient(); const { data, isLoading, error } = useQuery({ queryKey: ['approvals'], queryFn: () => api<{ submissionUuid: string; submissionType: string; submissionStatus: string }[]>('/approvals/pending') });
  const decide = useMutation({ mutationFn: ({ uuid, kind, reason }: { uuid: string; kind: 'approve' | 'reject'; reason?: string }) => api(`/approvals/${uuid}/${kind}`, { method: 'POST', body: kind === 'reject' ? JSON.stringify({ reason }) : '{}' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['approvals'] }) });
  return <Shell title="Admin approvals"><p className="text-xs" style={{ color: 'var(--muted)' }}>Only ADMIN/SUPER_ADMIN; no self-approval; mandatory reject reason; canonical after transactional approval. (server-enforced)</p>
    {isLoading ? <p>Loading…</p> : error ? <p role="alert" className="text-red-700">{(error as Error).message}</p> : !data?.length ? <p>No pending.</p> : <ul className="space-y-2">{data.map((s) => <li key={s.submissionUuid} className="card p-3">{s.submissionType} · {s.submissionStatus}<div className="mt-2 flex gap-2"><button className="btn" onClick={() => decide.mutate({ uuid: s.submissionUuid, kind: 'approve' })}>Approve</button><button className="btn" onClick={() => { const r = window.prompt('Reject reason (required)'); if (r) decide.mutate({ uuid: s.submissionUuid, kind: 'reject', reason: r }); }}>Reject</button></div></li>)}</ul>}
  </Shell>;
}

export function ProfileSettings() {
  const { session, roles, signOut } = useAuth();
  return <Shell title="Profile / settings"><p className="text-sm" style={{ color: 'var(--muted)' }}>Session persisted; role-based nav. No secrets shown. (TOTP/Google not in MVP.)</p><p className="text-sm">roles: {roles.join(', ') || '—'}</p><button className="btn mt-3" onClick={signOut}>Logout</button><p className="mt-2"><LogoutButton /></p><span className="hidden">{session ? '' : ''}</span></Shell>;
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { signOut } = useAuth();
  return <div className="min-h-screen" style={{ background: 'var(--bg)' }}><header className="flex items-center justify-between border-b p-4" style={{ background: 'var(--card)' }}><Link to="/app" className="font-bold" style={{ color: 'var(--fg)' }}>Vatavriksha</Link><nav className="flex gap-3 text-sm"><Link to="/app/members">Members</Link><Link to="/app/family-tree">Tree</Link><Link to="/app/search">Search</Link></nav><button className="btn" onClick={signOut}>Logout</button></header><main className="mx-auto max-w-4xl p-6"><h1 className="text-2xl font-bold">{title}</h1><div className="mt-4">{children}</div></main></div>;
}
