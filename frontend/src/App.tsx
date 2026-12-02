import { Routes, Route, Link } from 'react-router-dom';

// Phase 1 application shell. No feature modules implemented yet (see docs/modules/*).
// Admin and user areas are separate and authorization-gated server-side once auth lands (Phase 2+).
export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <nav className="mx-auto flex max-w-5xl items-center justify-between p-4">
          <Link to="/" className="text-lg font-semibold">Vatavriksha</Link>
          <ul className="flex gap-4 text-sm text-slate-600">
            <li><Link to="/">Home</Link></li>
            <li><Link to="/app">Dashboard</Link></li>
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/app" element={<Placeholder title="User dashboard" />} />
          <Route path="*" element={<Placeholder title="Not found" />} />
        </Routes>
      </main>
    </div>
  );
}

function Home() {
  return (
    <section>
      <h1 className="text-2xl font-bold">Vatavriksha (VVFT)</h1>
      <p className="mt-2 text-slate-600">
        Family Tree Management Platform — Phase 1 foundation. Modules are scaffolded; see docs.
      </p>
    </section>
  );
}

function Placeholder({ title }: { title: string }) {
  return <h1 className="text-2xl font-bold">{title}</h1>;
}
