import { act, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';
import { StaleNotice } from './StaleNotice';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

/** What the page's script does with the server's event; whether anything kept the page. */
async function edited(): Promise<boolean> {
  let kept = false;
  await act(async () => {
    kept = !window.dispatchEvent(new CustomEvent('lab:stale', { cancelable: true }));
  });
  return kept;
}

const plain = defineInstrument({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <p>body</p>,
});
const notices = () => screen.queryAllByText('New version available');

it('keeps the page and offers one reload, however many edits and labs there are', async () => {
  const labs = () => (
    <>
      <Lab instruments={[plain]} />
      <Lab instruments={[plain]} />
    </>
  );
  await renderSettled(labs(), { wrapper: withIcons });
  expect(notices()).toHaveLength(0);
  expect(await edited()).toBe(true);
  expect(await edited()).toBe(true);
  expect(notices()).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  expect(screen.getAllByText('body')).toHaveLength(2);
});

it('lets the page reload where a lab is held still, or none is mounted', async () => {
  const { unmount } = await renderSettled(<Lab instruments={[plain]} still />, {
    wrapper: withIcons,
  });
  expect(await edited()).toBe(false);
  unmount();
  expect(await edited()).toBe(false);
});

it('reloads on Reload', async () => {
  const reload = vi.fn();
  await renderSettled(<StaleNotice reload={reload} />, { wrapper: withIcons });
  await edited();
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(reload).toHaveBeenCalledTimes(1);
});

it('reloads through the handler passed now, when it changes while the notice shows', async () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = await renderSettled(<StaleNotice reload={first} />, { wrapper: withIcons });
  await edited();
  rerender(<StaleNotice reload={second} />);
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
