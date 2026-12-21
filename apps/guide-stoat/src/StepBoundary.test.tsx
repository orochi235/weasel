import { Suspense, lazy } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StepBoundary } from './StepBoundary';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('shows a chapter whose code fails to load as a failure, leaving what is outside it in place', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Chapter = lazy(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /16.js')));
  render(
    <div>
      <p>picker</p>
      <StepBoundary><Suspense fallback={null}><Chapter /></Suspense></StepBoundary>
    </div>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('This chapter could not load its code.');
  expect(screen.getByText('picker')).toBeInTheDocument();
});
