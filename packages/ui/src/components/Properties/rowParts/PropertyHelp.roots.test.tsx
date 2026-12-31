import { act } from '@testing-library/react';
import { hydrateRoot, createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { PropertyField } from '../PropertyField';
import { PropertyRow } from '../row/PropertyRow';
import { RowScope } from './rowScope';

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});
const mountPoint = (): HTMLElement => {
  const host = document.createElement('div');
  document.body.append(host);
  hosts.push(host);
  return host;
};

it('hydrates a described row the server rendered without a mismatch', async () => {
  const ui = <PropertyField kind="string" label="Name" description="What it is called." value="a" onChange={() => {}} />;
  const host = mountPoint();
  host.innerHTML = renderToString(ui);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const root = await act(async () => hydrateRoot(host, ui, { onRecoverableError: (e) => console.error(e) }));
    expect(errors).not.toHaveBeenCalled();
    expect(host.querySelector('input')).toHaveAccessibleDescription('What it is called.');
    act(() => root.unmount());
  } finally {
    errors.mockRestore();
  }
});

it('puts a row\'s help text in the shadow root the row is in', async () => {
  const shadow = mountPoint().attachShadow({ mode: 'open' });
  const root = createRoot(shadow);
  await act(async () =>
    root.render(
      <PropertyRow label="Opacity" description="How see-through the shape is.">
        <input type="text" defaultValue="x" />
      </PropertyRow>,
    ),
  );
  const id = shadow.querySelector('input')!.getAttribute('aria-describedby')!;
  expect(shadow.getElementById(id)?.textContent).toBe('How see-through the shape is.');
  act(() => root.unmount());
});

it('describes a row by its auto value\'s text without mounting the value a second time', async () => {
  const mounts = vi.fn();
  function Swatch() {
    mounts();
    return <b id="swatch">red</b>;
  }
  const host = mountPoint();
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <RowScope auto autoValue={<span>red <Swatch /></span>}>
        <PropertyRow label="Fill">
          <input type="text" defaultValue="x" />
        </PropertyRow>
      </RowScope>,
    ),
  );
  expect(host.querySelector('input')).toHaveAccessibleDescription('auto red');
  expect(mounts).not.toHaveBeenCalled();
  act(() => root.unmount());
});
