import { describe, expect, it } from 'vitest';
import { createCallbackGate } from './heldCallbacks';

/** A control's callbacks behind a gate, and what reached the caller, in order. */
function gated({ cancel = true }: { cancel?: boolean } = {}) {
  const heard: unknown[] = [];
  const log = (name: string) => (...args: unknown[]) => { heard.push([name, ...args]); };
  const gate = createCallbackGate();
  const given = {
    value: 1,
    onInput: log('input'), onChange: log('change'), onRangeChange: log('range'), onSelectionChange: log('select'), onHover: log('hover'),
    ...(cancel ? { onCancel: log('cancel') } : {}),
  };
  const props = () => gate.callbacks<typeof given & { onCancel?: (...args: unknown[]) => void }>(given, { looks: ['onSelectionChange'], free: ['onHover'] });
  return { gate, heard, props };
}

describe('the callback gate', () => {
  it('passes everything while enabled, and leaves other props alone', () => {
    const { heard, props } = gated();
    const p = props();
    p.onInput(1);
    p.onChange(2);
    p.onSelectionChange(3);
    expect(heard).toEqual([['input', 1], ['change', 2], ['select', 3]]);
    expect(p.value).toBe(1);
  });

  it('refuses edits read-only, and looks too once disabled', () => {
    const { gate, heard, props } = gated();
    const p = props();
    for (const state of ['readOnly', 'disabled'] as const) {
      gate.hold(state);
      p.onInput(1);
      p.onChange(1);
      p.onRangeChange(1);
      p.onSelectionChange(state);
      p.onHover(state);
    }
    expect(heard).toEqual([['select', 'readOnly'], ['hover', 'readOnly'], ['hover', 'disabled']]);
  });

  it('ends an edit a hold cuts off with what is put back, then the cancel', () => {
    const { gate, heard, props } = gated();
    const p = props();
    p.onInput('moved');
    gate.hold('disabled');
    p.onInput('further');
    p.onInput('start');
    expect(heard).toEqual([['input', 'moved']]);
    p.onCancel!();
    p.onInput('late');
    expect(heard).toEqual([['input', 'moved'], ['input', 'start'], ['cancel']]);
  });

  it('takes a commit of a cut-off edit for its cancel', () => {
    const { gate, heard, props } = gated();
    const p = props();
    p.onInput('moved');
    gate.hold('readOnly');
    p.onChange('moved');
    p.onChange('again');
    expect(heard).toEqual([['input', 'moved'], ['cancel']]);
  });

  it('puts back at once for a caller with no cancel to wait for', () => {
    const { gate, heard, props } = gated({ cancel: false });
    const p = props();
    p.onInput('moved');
    gate.hold('readOnly');
    p.onInput('start');
    p.onInput('late');
    expect(heard).toEqual([['input', 'moved'], ['input', 'start']]);
  });

  it('keeps each function while the caller keeps its own', () => {
    const { gate, props } = gated();
    const first = props();
    gate.hold('disabled');
    expect(props().onChange).toBe(first.onChange);
  });

  it.each([['returns', false], ['throws', true]])('completes a release whose own preview begins the hold and %s', async (_, throws) => {
    const heard: unknown[] = [];
    const gate = createCallbackGate();
    const p = gate.callbacks({
      onInput: (v: unknown) => {
        heard.push(['input', v]);
        gate.hold('disabled');
        if (throws) throw new Error('limit');
      },
      onChange: (v: unknown) => { heard.push(['change', v]); },
      onCancel: () => { heard.push(['cancel']); },
    });
    try { p.onInput(5); } catch { /* the caller's own */ }
    p.onChange(5);
    p.onChange(6);
    expect(heard).toEqual([['input', 5], ['change', 5]]);
  });

  it('cancels a release that comes later than the preview that began the hold', async () => {
    const heard: unknown[] = [];
    const gate = createCallbackGate();
    const p = gate.callbacks({
      onInput: (v: unknown) => { heard.push(['input', v]); gate.hold('disabled'); },
      onChange: (v: unknown) => { heard.push(['change', v]); },
      onCancel: () => { heard.push(['cancel']); },
    });
    p.onInput(5);
    await Promise.resolve();
    p.onChange(5);
    expect(heard).toEqual([['input', 5], ['cancel']]);
  });
});
