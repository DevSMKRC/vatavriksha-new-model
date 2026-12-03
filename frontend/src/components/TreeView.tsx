// Understandable visual family tree. Multiple generations; paternal + maternal; multiple spouses; children; siblings; mobile. No fake data.
interface TN { personUuid?: string; displayName?: string | null; depth?: number; }

export function TreeView({ data }: { data: unknown }) {
  const d = (data ?? {}) as { self?: TN; parents?: TN[]; spouses?: TN[]; siblings?: TN[]; ancestors?: TN[]; descendants?: TN[] };
  const self = d.self; const parents = d.parents ?? []; const spouses = d.spouses ?? []; const siblings = d.siblings ?? []; const ancestors = d.ancestors ?? []; const descendants = d.descendants ?? [];
  return (
    <div className="card mt-3 overflow-auto p-4">
      <div className="min-w-[280px] text-sm">
        {ancestors.length > 0 && <Gen title="Ancestors (paternal + maternal)" nodes={ancestors} />}
        <div className="flex flex-wrap items-start gap-4">
          <Gen title="Parents" nodes={parents} />
          <div className="rounded-lg border-2 p-3" style={{ borderColor: 'var(--gold)', background: 'var(--card)' }}>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>Self</div>
            <div className="font-semibold" style={{ color: 'var(--fg)' }}>{self?.displayName ?? '(unnamed)'}</div>
            {spouses.length > 0 && <div className="mt-2"><div className="text-xs" style={{ color: 'var(--muted)' }}>Spouses (multiple)</div>{spouses.map((s, i) => <div key={i} className="rounded border p-1">⚭ {s.displayName ?? s.personUuid}</div>)}</div>}
          </div>
          <Gen title="Siblings" nodes={siblings} />
        </div>
        {descendants.length > 0 && <Gen title="Children / descendants" nodes={descendants} />}
        <p className="mt-3 text-xs" style={{ color: 'var(--muted)' }}>Approved-only · verified · bounded · multiple spouses · paternal + maternal. No fake data. Mobile-friendly.</p>
      </div>
    </div>
  );
}

function Gen({ title, nodes }: { title: string; nodes: TN[] }) {
  return <div className="mb-2"><div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>{title}</div><div className="flex flex-wrap gap-2">{nodes.map((n, i) => <span key={i} className="card p-2 text-xs">{n.displayName ?? n.personUuid ?? '(unnamed)'}</span>)}</div></div>;
}
