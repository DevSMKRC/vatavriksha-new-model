// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ api: vi.fn(), id: 'a', roles: [] as string[] }));
vi.mock('../services/api', () => ({ api: h.api }));
vi.mock('../lib/auth', () => ({
  useAuth: () => ({ session: { user: { id: h.id } }, roles: h.roles, signOut: vi.fn() }),
}));
import { Dashboard } from './AppPages';
const clients: QueryClient[] = [];
function mount() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(c);
  return render(
    <QueryClientProvider client={c}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  h.api.mockReset();
  h.roles = [];
  h.id = 'a';
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});
it('shows actual returned records, no invented counts or activity', async () => {
  h.api.mockResolvedValue([{ personUuid: 'p', profile: { displayName: 'Example member' } }]);
  mount();
  await screen.findByRole('link', { name: 'Example member' });
  expect(h.api).toHaveBeenCalledWith('/persons?take=5');
  expect(screen.queryByText(/128 members/)).toBeNull();
});
it('empty response offers a real existing member form, not fake success', async () => {
  h.api.mockResolvedValue([]);
  mount();
  await screen.findByText('A beginning, not an empty tree.');
  expect(screen.getByRole('link', { name: 'Add member' }).getAttribute('href')).toBe('/app/members/new');
});
it('API error retains honest unavailable state and retry works', async () => {
  h.api.mockRejectedValueOnce(new Error('private database details')).mockResolvedValue([]);
  mount();
  await screen.findByRole('alert');
  expect(document.body.textContent).not.toContain('private database details');
  fireEvent.click(screen.getByRole('button', { name: 'Retry members' }));
  await screen.findByText('A beginning, not an empty tree.');
});
it('does not reuse account-a recent members for account-b query', async () => {
  h.api.mockResolvedValueOnce([{ personUuid: 'p', profile: { displayName: 'Account A only' } }]).mockResolvedValue([]);
  const view = mount();
  await screen.findByText('Account A only');
  h.id = 'b';
  view.rerender(
    <QueryClientProvider client={clients[0]}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.queryByText('Account A only')).toBeNull());
  await screen.findByText('A beginning, not an empty tree.');
});
