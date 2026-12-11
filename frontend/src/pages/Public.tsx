import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { PublicLayout } from '../layouts/PublicLayout';
import { RootIllustration } from '../components/Brand';
const principles = [
  {
    number: '01',
    title: 'People, not just names',
    body: 'Bring names, memories and family connections together. Keep the original information as your story grows.',
  },
  {
    number: '02',
    title: 'Both sides of your story',
    body: 'Explore paternal and maternal ancestry, siblings, partners and children—without reducing a family to a single branch.',
  },
  {
    number: '03',
    title: 'Room for what is unknown',
    body: 'Record what you know. Do not guess a missing ancestor, relationship or heritage value just to complete a form.',
  },
];
export function Home() {
  return (
    <PublicLayout>
      <main id="main-content" tabIndex={-1}>
        <section className="site-container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> A living record of your family
            </p>
            <h1>
              Every family
              <br />
              has a story.
              <br />
              <em>Keep yours growing.</em>
            </h1>
            <p className="hero-description">
              Make space for your roots, your people and the stories between generations. Begin with what you know, one
              connection at a time.
            </p>
            <div className="hero-actions">
              <Link className="btn" to="/register">
                Get started <span aria-hidden="true">↗</span>
              </Link>
              <Link className="text-link" to="/how-it-works">
                See how it works <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="quiet-note">Your family story. Thoughtfully recorded.</p>
          </div>
          <figure className="heritage-art">
            <div className="art-topline">
              <span>ROOTED IN CONNECTION</span>
              <span aria-hidden="true">✧</span>
            </div>
            <RootIllustration />
            <figcaption>
              <span className="art-caption-line" />
              <strong>Many branches. One shared story.</strong>
              <span>Illustration only · not a real family record</span>
            </figcaption>
          </figure>
        </section>
        <div className="principle-strip">
          <div className="site-container">
            <span>Original stories preserved</span>
            <span>Maternal & paternal roots</span>
            <span>Knowledge, never assumptions</span>
          </div>
        </div>
        <section className="site-container section-space">
          <div className="section-heading">
            <p className="eyebrow">A thoughtful beginning</p>
            <h2>
              A little of what you know.
              <br />A legacy worth keeping.
            </h2>
            <p>
              Family history is more than a chart. It is a collection of details, connections and perspectives that
              deserve their context.
            </p>
          </div>
          <div className="feature-grid">
            {principles.map((item) => (
              <article className="feature-card" key={item.number}>
                <span className="feature-number">{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="story-section">
          <div className="site-container story-grid">
            <div>
              <p className="eyebrow">From memory to meaning</p>
              <h2>
                Start with a person.
                <br />
                <em>Follow the connections.</em>
              </h2>
              <p>
                You do not need a complete family history to begin. Add the details you have and review each connection
                with care.
              </p>
              <Link className="text-link" to="/how-it-works">
                Explore the journey →
              </Link>
            </div>
            <ol className="journey-list">
              <li>
                <span>1</span>
                <div>
                  <h3>Begin with the known</h3>
                  <p>Register, verify your email and add a family member.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <h3>Give every connection context</h3>
                  <p>Record supported relationships and retain your original information.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <h3>Review before it becomes part of the tree</h3>
                  <p>Submissions and approved family records are different stages.</p>
                </div>
              </li>
            </ol>
          </div>
        </section>
        <section className="site-container section-space">
          <div className="heritage-banner">
            <div>
              <p className="eyebrow">Names. Places. Traditions.</p>
              <h2>
                Heritage belongs
                <br />
                with its story.
              </h2>
              <p>
                Gothra, Pravara, community and ancestral places are distinct parts of family history. Never assume one
                from another.
              </p>
              <Link className="text-link" to="/heritage">
                About heritage information →
              </Link>
            </div>
            <div className="heritage-words" aria-hidden="true">
              <span>ROOTS</span>
              <span>MEMORIES</span>
              <span>CONNECTIONS</span>
              <span>GENERATIONS</span>
            </div>
          </div>
        </section>
        <section className="cta-section">
          <div className="site-container">
            <p className="eyebrow">For the generations ahead</p>
            <h2>
              Your story starts
              <br />
              with what you remember.
            </h2>
            <Link className="btn gold" to="/register">
              Begin your family record ↗
            </Link>
            <p>
              Already have an account? <Link to="/login">Continue your journey</Link>
            </p>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}
function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <PublicLayout>
      <main id="main-content" tabIndex={-1} className="site-container editorial-page">
        <p className="eyebrow">The Vatavriksha approach</p>
        <h1>{title}</h1>
        <p className="editorial-intro">{intro}</p>
        <div className="editorial-content">{children}</div>
        <Link className="text-link" to="/">
          ← Back to home
        </Link>
      </main>
    </PublicLayout>
  );
}
export function About() {
  return (
    <Page
      title="A place for your family story."
      intro="Vatavriksha is built around a simple idea: preserve family knowledge without losing the context that makes it meaningful."
    >
      <h2>Every contributor brings a perspective</h2>
      <p>
        Family information can be incomplete or conflicting. Original contributions should remain distinct from the
        accepted family record, and missing information should never be invented.
      </p>
      <h2>Connected, with care</h2>
      <p>
        The platform is being developed around reviewed submissions and permission-controlled family access. A visual
        tree does not by itself prove a relationship.
      </p>
      <Link className="btn" to="/how-it-works">
        Understand the workflow →
      </Link>
    </Page>
  );
}
export function Features() {
  return (
    <Page
      title="Build a picture of your roots."
      intro="Begin with the existing member, relationship and family-tree screens. Broader capabilities are being delivered incrementally."
    >
      <div className="feature-grid">
        {['Family members', 'Relationship submissions', 'Family-tree exploration'].map((title, i) => (
          <article className="feature-card" key={title}>
            <span className="feature-number">0{i + 1}</span>
            <h2>{title}</h2>
            <p>
              {
                [
                  'Capture supported names and profile details.',
                  'Propose a connection for administrative review.',
                  'View approved connections within permitted access.',
                ][i]
              }
            </p>
          </article>
        ))}
      </div>
      <div className="release-note">
        <h2>What is still in development?</h2>
        <p>
          AI-assisted capture, imports, evidence handling, messaging, notifications, MFA and expanded administration are
          not part of this frontend release. They are not enabled by the appearance of a screen or menu.
        </p>
        <p>Database and authentication configuration still require integration verification.</p>
      </div>
      <Link className="btn" to="/login">
        Open sign in →
      </Link>
    </Page>
  );
}
export function HowItWorks() {
  return (
    <Page
      title="One connection at a time."
      intro="You do not need to know every name, date or place. Start with the information you can supply and keep uncertainty visible."
    >
      <ol className="editorial-steps">
        {[
          [
            'Create and verify your account',
            'Register with email or a user ID. Complete email verification before signing in.',
          ],
          [
            'Record a person',
            'Use the supported family-member form. Leave unknown optional information unfilled rather than guessing.',
          ],
          [
            'Propose a relationship',
            'Choose the actual people and the direction of the relationship. More than one spouse can be recorded.',
          ],
          [
            'Submit for review',
            'Submission does not mean approval. Authorized review is required before canonical family records change.',
          ],
        ].map(([title, text], i) => (
          <li key={title}>
            <span>0{i + 1}</span>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link className="btn" to="/register">
        Create your account →
      </Link>
    </Page>
  );
}
export function Heritage() {
  return (
    <Page
      title="Preserve meaning, not assumptions."
      intro="Names, heritage and ancestral places deserve to be recorded in their original context."
    >
      <div className="feature-grid">
        {[
          ['Gothra & Pravara', 'Distinct heritage attributes, not values inferred from a surname.'],
          ['Community & sub-community', 'Separate from Gothra. A shared community does not establish kinship.'],
          [
            'Names & places',
            'Original spellings and ancestral locations should be supplied, not automatically invented.',
          ],
        ].map(([title, text]) => (
          <article className="feature-card" key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <h2>Catalog workflow in progress</h2>
      <p>
        Expanded master-data selection and proposal workflows are under development. This public page does not publish
        catalog records or infer a person’s heritage.
      </p>
    </Page>
  );
}
export function Contact() {
  return (
    <Page
      title="Help for your next step."
      intro="Find the existing account tools below. A contact-message service is not connected in this release."
    >
      <div className="help-links">
        <Link className="feature-card" to="/forgot-password">
          <h2>Need to reset your password?</h2>
          <p>Request a recovery email through the existing account flow. →</p>
        </Link>
        <Link className="feature-card" to="/verify-email">
          <h2>Verify your email</h2>
          <p>Use your provider-issued verification code. →</p>
        </Link>
        <Link className="feature-card" to="/login">
          <h2>Return to your account</h2>
          <p>Sign in using your email address or user ID. →</p>
        </Link>
      </div>
      <p>Never send passwords, authentication codes or database connection details in public messages.</p>
    </Page>
  );
}
