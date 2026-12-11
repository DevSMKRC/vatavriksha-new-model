// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const h = vi.hoisted(() => ({
  roles: [] as string[],
  api: vi.fn(),
  logout: vi.fn(),
  establish: vi.fn(),
  data: null as unknown,
  error: null as unknown,
  loading: false,
  retry: vi.fn(),
}));
vi.mock('../lib/auth', () => ({
  useAuth: () => ({ session: { user: { id: 'account-a' } }, roles: h.roles, signOut: h.logout }),
}));
vi.mock('../services/api', () => ({ api: h.api }));
vi.mock('../lib/supabase', () => ({ supabase: { auth: { setSession: h.establish, signOut: vi.fn() } } }));
import { Home, Features, Contact, About, HowItWorks, Heritage } from './Public';
import { ApplicationShell } from '../layouts/ApplicationShell';
import { Register, Login, ForgotPassword, ResetPassword, VerifyEmail } from './AuthPages';
const clients: QueryClient[] = [];
function mount(node: React.ReactNode, path = '/') {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(c);
  return render(
    <QueryClientProvider client={c}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  h.roles = [];
  h.establish.mockResolvedValue({ error: null });
  h.logout.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});
it('home presents an original illustration, not invented family records or adoption metrics', () => {
  mount(<Home />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Every family');
  expect(screen.getByText(/Illustration only/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Get started/ }).getAttribute('href')).toBe('/register');
  expect(screen.queryByText(/50 million families/)).toBeNull();
});
it('mobile navigation is keyboard-operable and closes on link activation', () => {
  mount(<Home />);
  const button = screen.getByRole('button', { name: 'Menu' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(screen.getByRole('link', { name: 'Our purpose' }));
  expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false');
});
it.each([About, Features, HowItWorks, Heritage, Contact])(
  'public content page retains one main/heading and shared navigation (%s)',
  (Page) => {
    mount(<Page />);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeTruthy();
  },
);
it('incomplete product modules disclosed honestly; no fake contact submission', () => {
  mount(<Contact />);
  expect(screen.getByText(/contact-message service is not connected/)).toBeTruthy();
  expect(document.querySelector('form')).toBeNull();
});
it('features distinguishes pending capabilities from available screen links', () => {
  mount(<Features />);
  expect(screen.getByText(/not part of this frontend release/)).toBeTruthy();
});
it.each(['USER', 'SUPPORT'])('workspace does not grant%s admin navigation', (role) => {
  h.roles = [role];
  mount(<ApplicationShell title="Family members">Content</ApplicationShell>);
  expect(screen.queryByRole('link', { name: /Submission approvals/ })).toBeNull();
});
it.each(['ADMIN', 'SUPER_ADMIN'])('existing%s workspace keeps approval navigation', (role) => {
  h.roles = [role];
  mount(<ApplicationShell title="Family members">Content</ApplicationShell>);
  expect(screen.getByRole('link', { name: /Submission approvals/ }).getAttribute('href')).toBe('/app/approvals');
});
it('workspace navigation expands and exposes only implemented destinations', () => {
  mount(<ApplicationShell title="Members">Content</ApplicationShell>);
  fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
  expect(screen.getByRole('button', { name: 'Close navigation' }).getAttribute('aria-expanded')).toBe('true');
  expect(screen.queryByRole('link', { name: 'Messages' })).toBeNull();
});
it('logout errors remain actionable instead of fake success', async () => {
  h.logout.mockRejectedValueOnce(new Error('private provider'));
  mount(<ApplicationShell title="Profile">Content</ApplicationShell>);
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByRole('alert');
  expect(screen.getByRole('alert').textContent).not.toContain('private provider');
});
it('registration inputs have accessible names and no administrative selection', () => {
  mount(<Register />);
  for (const label of ['Full name', 'Email address', 'User ID', 'Password', 'Confirm password'])
    expect(screen.getByLabelText(label)).toBeTruthy();
  expect(screen.queryByLabelText('Role')).toBeNull();
});
it.each([ForgotPassword, ResetPassword, VerifyEmail])(
  'account recovery/verification forms retain accessible email and submit (%s)',
  (Page) => {
    mount(<Page />);
    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByRole('button')).toBeTruthy();
  },
);
it('login retains actual API request and shows provider session failure without navigating as signed in', async () => {
  h.api.mockResolvedValue({ accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' });
  h.establish.mockResolvedValue({ error: new Error('provider rejected') });
  mount(<Login />, '/login');
  fireEvent.change(screen.getByLabelText('Email or user ID'), { target: { value: 'person' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic' } });
  fireEvent.submit(screen.getByRole('button', { name: /Sign in/ }).closest('form')!);
  await screen.findByRole('alert');
  expect(screen.getByRole('alert').textContent).toContain('Unable to establish');
  await waitFor(() =>
    expect(h.api).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'person', password: 'synthetic' }),
    }),
  );
});
