import { useState, type ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { useAuth } from '../lib/auth';
const links = [
  ['/app', 'Overview', '◈'],
  ['/app/members', 'Family members', '♧'],
  ['/app/family-tree', 'Family tree', '⌘'],
  ['/app/search', 'Find a person', '⌕'],
  ['/app/profile', 'My profile', '○'],
];
export function ApplicationShell({ title, children }: { title: string; children: ReactNode }) {
  const { roles, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch {
      setError('Unable to sign out. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-content">
        Skip to content
      </a>
      <aside className="workspace-sidebar">
        <Brand light />
        <button
          className="workspace-menu"
          aria-expanded={open}
          aria-controls="workspace-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close navigation' : 'Open navigation'}
        </button>
        <div id="workspace-navigation" className={`workspace-nav-wrap ${open ? 'is-open' : ''}`}>
          <p className="nav-label">YOUR FAMILY SPACE</p>
          <nav aria-label="Application navigation" onClick={() => setOpen(false)}>
            {links.map(([to, text, icon]) => (
              <NavLink key={to} to={to} end={to === '/app'}>
                <span aria-hidden="true">{icon}</span>
                {text}
              </NavLink>
            ))}
            {roles.some((role) => ['ADMIN', 'SUPER_ADMIN'].includes(role)) && (
              <>
                <p className="nav-label">REVIEW WORKSPACE</p>
                <NavLink to="/app/approvals">
                  <span aria-hidden="true">✓</span>Submission approvals
                </NavLink>
              </>
            )}
          </nav>
          <div className="sidebar-note">
            <span aria-hidden="true">✧</span>
            <p>
              A family is a story
              <br />
              we keep together.
            </p>
            <Link to="/heritage">Explore your heritage →</Link>
          </div>
          <button className="sidebar-logout" onClick={logout} disabled={busy}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      </aside>
      <div className="workspace-body">
        <header className="workspace-header">
          <span>Your family workspace</span>
          <Link to="/app/members/new" className="btn">
            + Add family member
          </Link>
        </header>
        <main id="workspace-content" tabIndex={-1} className="workspace-content">
          <div className="workspace-page-heading">
            <p className="eyebrow">VATAVRIKSHA / YOUR ROOTS</p>
            <h1>{title}</h1>
          </div>
          {children}
        </main>
        <footer className="workspace-footer">Your contributions remain distinct from approved family records.</footer>
      </div>
    </div>
  );
}
