import { afterEach, describe, it, expect } from 'vitest';
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

function Bar({ calls }: { calls: string[] }) {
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
      }))}
    />
  );
}

describe('SegmentedBar each-mode sweep', () => {
  it('sets each option a drag reaches, calling only those that change, and puts them back on cancel', () => {
    const calls: string[] = [];
    const utils = render(<Bar calls={calls} />);
    const buttons = utils.getAllByRole('button');
    document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
      });
    };
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:true', 'c:true']);
    fire('pointercancel', 25);
    expect(calls).toEqual(['a:true', 'c:true', 'a:false', 'c:false']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('takes a click once a sweep canceled by a lost pointer has passed', async () => {
    const calls: string[] = [];
    const utils = render(<Bar calls={calls} />);
    const buttons = utils.getAllByRole('button');
    document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
      });
    };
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
    render(createPortal(<Bar calls={calls} />, host));
    const buttons = [...host.querySelectorAll('button')];
    (doc as { elementFromPoint?: unknown }).elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
      });
    };
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:true', 'c:true']);
    const win = frame.contentWindow! as Window & typeof globalThis;
    act(() => { win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(calls).toEqual(['a:true', 'c:true', 'a:false', 'c:false']);
    fire('pointerup', 25);
    frame.remove();
  });
});

describe('SegmentedBar each-mode sweep run as the consumer\'s edit', () => {
  function EditBar({ log }: { log: string[] }) {
    const [state, setState] = useState<Record<string, 'on' | 'off' | 'mixed'>>({ a: 'mixed', b: 'on', c: 'off' });
    return (
      <SegmentedBar
        mode="each"
        sweep
        aria-label="opts"
        sweepEdit={{ begin: () => log.push('begin'), commit: () => log.push('commit'), cancel: () => log.push('cancel') }}
        items={(['a', 'b', 'c'] as const).map((v) => ({
          value: v,
          label: v,
          selected: state[v] === 'on',
          mixed: state[v] === 'mixed',
          onChange: (next: boolean) => { log.push(`${v}:${next}`); setState((o) => ({ ...o, [v]: next ? 'on' : 'off' })); },
        }))}
      />
    );
  }

  const drive = (log: string[]) => {
    const utils = render(<EditBar log={log} />);
    const buttons = utils.getAllByRole('button');
    document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
      });
    };
    return { buttons, fire };
  };

  it('begins before the first step and commits on release', () => {
    const log: string[] = [];
    const { buttons, fire } = drive(log);
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('mixed');
    fire('pointerdown', 5);
    fire('pointermove', 25);
    fire('pointerup', 25);
    expect(log).toEqual(['begin', 'a:true', 'c:true', 'commit']);
  });

  it('cancels it on a lost pointer, writing nothing back itself', () => {
    const log: string[] = [];
    const { fire } = drive(log);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    fire('pointercancel', 25);
    expect(log).toEqual(['begin', 'a:true', 'c:true', 'cancel']);
  });
});
