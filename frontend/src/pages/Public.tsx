// Public website pages. No dummy production data; honest content. Real auth screens separate.
import { Link } from 'react-router-dom';

export function Home() {
  return (
    <main className="mx-auto max-w-5xl p-6">
      <section className="card p-8">
        <h1 className="text-3xl font-bold" style={{ color: 'var(--fg)' }}>Vatavriksha</h1>
        <p className="mt-2" style={{ color: 'var(--muted)' }}>Preserve your family lineage. Paternal & maternal ancestry, multiple spouses, children, Gothra & community — reviewed and approved.</p>
        <div className="mt-4 flex gap-3">
          <Link className="btn gold" to="/register">Get started</Link>
          <Link className="btn" to="/login">Sign in</Link>
        </div>
        {/* family-tree preview placeholder (no dummy production data; real tree at /app/family-tree) */}
        <div className="card mt-6 p-6" aria-label="Family tree preview">Family tree preview → <Link to="/app/family-tree">view tree</Link></div>
      </section>
      <section id="features" className="mt-6 card p-6"><h2 className="font-semibold">Features</h2><ul className="mt-2 list-disc pl-5" style={{ color: 'var(--muted)' }}><li>Multiple spouses & complex families</li><li>Paternal + maternal lineage</li><li>Admin-approved canonical data</li><li>Gothra / community</li></ul></section>
      <section id="how" className="mt-6 card p-6"><h2 className="font-semibold">How it works</h2><ol className="mt-2 list-decimal pl-5" style={{ color: 'var(--muted)' }}><li>Add member</li><li>Add relationships</li><li>Submit for approval</li><li>Admin approves → tree</li></ol></section>
      <section id="heritage" className="mt-6 card p-6"><h2 className="font-semibold">Family heritage</h2><p style={{ color: 'var(--muted)' }}>Lineage, Gothra, Pravara, community, ancestral village.</p></section>
    </main>
  );
}

export function About() { return <Page title="About Vatavriksha"><p>A modular, secure family-tree platform. PRD v2.1. Two-project Supabase, Prisma, admin approval, privacy.</p></Page>; }
export function Features() { return <Page title="Features"><p>Members, relationships, multiple spouses, ancestry, Gothra/community, evidence, approval, notifications, search, tree.</p></Page>; }
export function HowItWorks() { return <Page title="How it works"><p>Register → verify email → login → add members → add relationships → submit → admin approves → tree.</p></Page>; }
export function Heritage() { return <Page title="Family heritage"><p>Lineage, Gothra, Pravara, community, ancestral village, multiple generations.</p></Page>; }
export function Contact() { return <Page title="Contact"><p>Contact form is a placeholder; no fabricated submission. Wire to a real endpoint before launch.</p></Page>; }

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="mx-auto max-w-3xl p-6"><div className="card p-6"><h1 className="text-2xl font-bold">{title}</h1><div className="mt-2" style={{ color: 'var(--muted)' }}>{children}</div></div></main>;
}
