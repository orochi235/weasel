import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { PrefGroup } from '@weasel-js/prefs';
import { ExportPanel } from './ExportPanel';
import { diffSchemas, printSchema, setAttribute } from '@weasel-js/prefs/edit';

afterEach(cleanup);

const BASE: PrefGroup = { name: 'Root', children: { snap: { kind: 'boolean', name: 'Snap', description: '', default: false } } };
const EDITED = setAttribute(BASE, 'snap', 'name', 'Snap to grid');
const CHANGES = diffSchemas(BASE, EDITED);
const submit = () => screen.getByRole('button', { name: /Submit|Sending|Sent|Failed/ });

describe('ExportPanel', () => {
  it('copies the literal drawn while a newer one waits to be, under the name of the one drawn', async () => {
    const writeText = vi.fn(async (_text: string) => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const actEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const was = actEnv.IS_REACT_ACT_ENVIRONMENT;
    actEnv.IS_REACT_ACT_ENVIRONMENT = false;
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const drawn = () => [...host.querySelectorAll('[data-testid=schema-literal] code > span')].map((line) => line.textContent).join('\n');
    const copy = () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Copy')!;
    try {
      flushSync(() => root.render(<ExportPanel schema={EDITED} changes={CHANGES} />));
      await waitFor(() => expect(host.querySelector('.token')).not.toBeNull());
      flushSync(() => root.render(<ExportPanel schema={EDITED} exported={{ text: '{}', language: 'json' }} changes={CHANGES} />));
      expect(drawn()).toBe(printSchema(EDITED));
      expect(host.querySelector('[role=tab]')!.textContent).toBe('Literal');
      copy().click();
      expect(writeText).toHaveBeenLastCalledWith(printSchema(EDITED));
      await waitFor(() => expect(host.querySelector('[role=tab]')!.textContent).toBe('JSON'));
      expect(drawn()).toBe('{}');
    } finally {
      root.unmount();
      host.remove();
      actEnv.IS_REACT_ACT_ENVIRONMENT = was;
      delete (navigator as { clipboard?: unknown }).clipboard;
    }
  });

  it('draws the literal plain first and colors it after, as the same text', async () => {
    // Out of act: act would run the deferred render before the first could be read.
    const actEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const was = actEnv.IS_REACT_ACT_ENVIRONMENT;
    actEnv.IS_REACT_ACT_ENVIRONMENT = false;
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    try {
      const literal = () => host.querySelector('[data-testid=schema-literal]')!;
      const text = () => [...literal().querySelectorAll('code > span')].map((line) => line.textContent).join('\n');
      flushSync(() => root.render(<ExportPanel schema={EDITED} changes={CHANGES} />));
      expect(literal().querySelector('.token')).toBeNull();
      expect(text()).toBe(printSchema(EDITED));
      await waitFor(() => expect(literal().querySelector('.token')).not.toBeNull());
      expect(text()).toBe(printSchema(EDITED));
    } finally {
      root.unmount();
      host.remove();
      actEnv.IS_REACT_ACT_ENVIRONMENT = was;
    }
  });

  it('draws no submit button unless it is given somewhere to submit to', () => {
    render(<ExportPanel schema={EDITED} changes={CHANGES} />);
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
  });

  it('has nothing to submit while nothing has changed', () => {
    render(<ExportPanel schema={BASE} changes={[]} onSubmit={vi.fn()} />);
    expect(submit()).toBeDisabled();
  });

  it('submits the changes with the literal, and says when they were taken', async () => {
    let done!: () => void;
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => { done = resolve; }));
    render(<ExportPanel schema={EDITED} changes={CHANGES} onSubmit={onSubmit} />);
    fireEvent.click(submit());
    expect(await screen.findByRole('button', { name: 'Sending…' })).toBeDisabled();
    expect(onSubmit).toHaveBeenCalledWith(CHANGES, printSchema(EDITED));
    done();
    expect(await screen.findByRole('button', { name: 'Sent' })).toBeEnabled();
  });

  it('says so when the submit fails, whether it rejects or throws', async () => {
    const view = render(<ExportPanel schema={EDITED} changes={CHANGES} onSubmit={() => Promise.reject(new Error('down'))} />);
    fireEvent.click(submit());
    expect(await screen.findByRole('button', { name: 'Failed' })).toBeEnabled();
    view.unmount();
    render(<ExportPanel schema={EDITED} changes={CHANGES} onSubmit={() => { throw new Error('down'); }} />);
    fireEvent.click(submit());
    expect(await screen.findByRole('button', { name: 'Failed' })).toBeInTheDocument();
  });

  it('offers to submit again once the changes are different ones', async () => {
    const view = render(<ExportPanel schema={EDITED} changes={CHANGES} onSubmit={() => {}} />);
    fireEvent.click(submit());
    await screen.findByRole('button', { name: 'Sent' });
    const more = setAttribute(EDITED, 'snap', 'description', 'Sticks to the grid.');
    view.rerender(<ExportPanel schema={more} changes={diffSchemas(BASE, more)} onSubmit={() => {}} />);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  describe('Copy', () => {
    const withClipboard = (writeText: (text: string) => Promise<void>) =>
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    afterEach(() => { delete (navigator as { clipboard?: unknown }).clipboard; });
    const copy = () => screen.getByRole('button', { name: /Copy|Copied|Failed/ });
    const more = setAttribute(EDITED, 'snap', 'description', 'Sticks to the grid.');

    it('says whether the clipboard took the text, until the text is another', async () => {
      withClipboard(() => Promise.resolve());
      const view = render(<ExportPanel schema={EDITED} changes={CHANGES} />);
      fireEvent.click(copy());
      expect(await screen.findByRole('button', { name: 'Copied' })).toBeEnabled();
      withClipboard(() => Promise.reject(new Error('denied')));
      fireEvent.click(copy());
      expect(await screen.findByRole('button', { name: 'Failed' })).toBeEnabled();
      view.rerender(<ExportPanel schema={more} changes={CHANGES} />);
      expect(await screen.findByRole('button', { name: 'Copy' })).toBeEnabled();
    });

    it('says nothing of a copy that ends once other text is shown', async () => {
      let done!: () => void;
      withClipboard(() => new Promise<void>((resolve) => { done = resolve; }));
      const view = render(<ExportPanel schema={EDITED} changes={CHANGES} />);
      fireEvent.click(copy());
      view.rerender(<ExportPanel schema={more} changes={CHANGES} />);
      await act(async () => { done(); });
      expect(copy()).toHaveTextContent('Copy');
    });
  });
});
