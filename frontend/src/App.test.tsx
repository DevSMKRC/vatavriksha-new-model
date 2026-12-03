// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('MVP shell', () => {
  it('renders public home + navigation', () => {
    const qc = new QueryClient();
    render(<QueryClientProvider client={qc}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
    expect(screen.getByText(/Vatavriksha/i)).toBeTruthy();
    expect(screen.getByText(/Get started/i)).toBeTruthy();
    expect(screen.getByText(/Sign in/i)).toBeTruthy();
  });
});
