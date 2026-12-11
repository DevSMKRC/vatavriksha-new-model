import { useState, type ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
export function PublicLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="site">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-container header-inner">
          <Brand />
          <button
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="public-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? 'Close menu' : 'Menu'}
          </button>
          <nav
            id="public-navigation"
            aria-label="Main navigation"
            className={`public-navigation ${open ? 'is-open' : ''}`}
            onClick={() => setOpen(false)}
          >
            <NavLink to="/about">Our purpose</NavLink>
            <NavLink to="/features">Explore</NavLink>
            <NavLink to="/how-it-works">How it works</NavLink>
            <NavLink to="/heritage">Heritage</NavLink>
            <Link className="nav-signin" to="/login">
              Sign in <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="site-footer">
        <div className="site-container footer-grid">
          <Brand />
          <p>
            A place for the people and stories
            <br />
            that connect your generations.
          </p>
          <nav aria-label="Footer navigation">
            <Link to="/about">About</Link>
            <Link to="/contact">Help & contact</Link>
            <Link to="/login">Your account</Link>
          </nav>
        </div>
        <div className="site-container footer-note">
          Preserve what is known. Leave room for what is still to be discovered.
        </div>
      </footer>
    </div>
  );
}
