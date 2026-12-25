import { beforeEach, expect, it, vi } from 'vitest';

const toasts = vi.hoisted(() => ({ raised: [] as [string, string | undefined][], dismissed: [] as string[] }));
vi.mock('@weasel-js/ui/components/Toast', () => ({
  toast: { danger: (title: string, options: { id?: string }) => { toasts.raised.push([title, options.id]); } },
  defaultToastQueue: { dismiss: (id: string) => { toasts.dismissed.push(id); } },
}));

const { sessionSaveReporter } = await import('./sessionSaveNotice');

beforeEach(() => {
  toasts.raised = [];
  toasts.dismissed = [];
});

it('raises a notice on the first failure only, and takes it down when a save lands', () => {
  const report = sessionSaveReporter({ id: 'one', title: 'Not kept', description: 'Too large' });
  report(true);
  report(false);
  report(false);
  expect(toasts.raised).toEqual([['Not kept', 'one']]);
  report(true);
  report(true);
  expect(toasts.dismissed).toEqual(['one']);
});

it('shares one toast id between reporters: a save through either takes it down, a failure through either raises it', () => {
  const large = sessionSaveReporter({ id: 'shared', title: 'Too large', description: 'The document is too large' });
  const small = sessionSaveReporter({ id: 'shared', title: 'Not kept', description: 'The store refused' });
  large(false);
  small(true);
  expect(toasts.dismissed).toEqual(['shared']);
  large(false);
  expect(toasts.raised).toEqual([['Too large', 'shared'], ['Too large', 'shared']]);
  // A failure in other words shows them; the same words again raise nothing.
  small(false);
  small(false);
  expect(toasts.raised).toEqual([['Too large', 'shared'], ['Too large', 'shared'], ['Not kept', 'shared']]);
  large(true);
  expect(toasts.dismissed).toEqual(['shared', 'shared']);
});
