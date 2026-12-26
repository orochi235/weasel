import { afterEach, describe, it, expect } from 'vitest';
import { act, render } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

/** An each-mode bar whose options each own their state. `preview` takes a sweep's steps through each option's
 *  `onInput`, as a caller owning the preview does; without it the bar draws them and reports only the release. */
function Bar({ calls, preview = false }: { calls: string[]; preview?: boolean }) {
  const [on, setOn] = useState<Record<string, boolean>>({ a: false, b: true, c: false });
  return (
    <SegmentedBar
      mode="each"
      sweep
      aria-label="opts"
      items={(['a', 'b', 'c'] as const).map((v) => ({
        value: v,
        label: v,
        selected: on[v]!,
        onChange: (next: boolean) => { calls.push(`${v}:${next}`); setOn((o) => ({ ...o, [v]: next })); },
        ...(preview ? {
          onInput: (next: boolean) => { calls.push(`${v}:input ${next}`); setOn((o) => ({ ...o, [v]: next })); },
          onCancel: () => { calls.push(`${v}:cancel`); },
        } : {}),
      }))}
    />
  );
}

/** Renders `ui` and returns its buttons and a pointer driver over 10px columns. */
function drive(ui: ReactElement) {
  const utils = render(ui);
  const buttons = utils.getAllByRole('button');
  document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
  const fire = (type: string, x: number): void => {
    act(() => {
      buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
    });
  };
  const pressed = () => buttons.map((b) => b.getAttribute('aria-pressed'));
  return { buttons, fire, pressed };
}

describe('SegmentedBar each-mode sweep', () => {
  it('draws each option a drag reaches, reports only those that changed as it is released, and nothing on cancel', () => {
    const calls: string[] = [];
    const { fire, pressed } = drive(<Bar calls={calls} />);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(pressed()).toEqual(['true', 'true', 'true']);
    expect(calls).toEqual([]);
    fire('pointercancel', 25);
    expect(calls).toEqual([]);
    expect(pressed()).toEqual(['false', 'true', 'false']);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    fire('pointerup', 25);
    expect(calls).toEqual(['a:true', 'c:true']);
    expect(pressed()).toEqual(['true', 'true', 'true']);
  });

  it('previews each step through onInput, and puts each option back through it on cancel, then onCancel', () => {
    const calls: string[] = [];
    const { fire, pressed } = drive(<Bar calls={calls} preview />);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:input true', 'c:input true']);
    fire('pointercancel', 25);
    expect(calls).toEqual(['a:input true', 'c:input true', 'a:input false', 'a:cancel', 'c:input false', 'c:cancel']);
    expect(pressed()).toEqual(['false', 'true', 'false']);
  });

  it('takes a click once a sweep canceled by a lost pointer has passed', async () => {
    const calls: string[] = [];
    const { buttons, fire } = drive(<Bar calls={calls} />);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    fire('pointercancel', 25);
    calls.length = 0;
    await act(() => new Promise((r) => setTimeout(r, 0)));
    act(() => buttons[2]!.click());
    expect(calls).toEqual(['c:true']);
  });

  it('cancels with Escape in the frame the bar is portaled into', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const host = doc.createElement('div');
    doc.body.append(host);
    const calls: string[] = [];
    render(createPortal(<Bar calls={calls} preview />, host));
    const buttons = [...host.querySelectorAll('button')];
    (doc as { elementFromPoint?: unknown }).elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
      });
    };
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:input true', 'c:input true']);
    const win = frame.contentWindow! as Window & typeof globalThis;
    act(() => { win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(calls).toEqual(['a:input true', 'c:input true', 'a:input false', 'a:cancel', 'c:input false', 'c:cancel']);
    fire('pointerup', 25);
    frame.remove();
  });
});

describe('SegmentedBar each-mode sweep over a mixed option', () => {
  function MixedBar({ log, preview }: { log: string[]; preview: boolean }) {
    const [state, setState] = useState<Record<string, 'on' | 'off' | 'mixed'>>({ a: 'mixed', b: 'on', c: 'off' });
    return (
      <SegmentedBar
        mode="each"
        sweep
        aria-label="opts"
        items={(['a', 'b', 'c'] as const).map((v) => ({
          value: v,
          label: v,
          selected: state[v] === 'on',
          mixed: state[v] === 'mixed',
          onChange: (next: boolean) => { log.push(`${v}:${next}`); setState((o) => ({ ...o, [v]: next ? 'on' : 'off' })); },
          onCancel: () => { log.push(`${v}:cancel`); },
          ...(preview ? { onInput: (next: boolean) => { log.push(`${v}:input ${next}`); } } : {}),
        }))}
      />
    );
  }

  for (const preview of [false, true]) {
    const how = preview ? 'onInput' : 'commit-only';
    it(`commits each option it changed on release (${how})`, () => {
      const log: string[] = [];
      const { pressed, fire } = drive(<MixedBar log={log} preview={preview} />);
      expect(pressed()[0]).toBe('mixed');
      fire('pointerdown', 5);
      fire('pointermove', 25);
      fire('pointerup', 25);
      expect(log).toEqual([...(preview ? ['a:input true', 'c:input true'] : []), 'a:true', 'c:true']);
    });

    it(`cancels a mixed option with onCancel alone, so it draws mixed again (${how})`, () => {
      const log: string[] = [];
      const { pressed, fire } = drive(<MixedBar log={log} preview={preview} />);
      fire('pointerdown', 5);
      fire('pointermove', 25);
      fire('pointercancel', 25);
      expect(log).toEqual(preview
        ? ['a:input true', 'c:input true', 'a:cancel', 'c:input false', 'c:cancel']
        : ['a:cancel', 'c:cancel']);
      expect(pressed()).toEqual(['mixed', 'true', 'false']);
    });
  }
});
