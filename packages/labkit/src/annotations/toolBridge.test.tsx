import { useActiveToolContext, WeaselProvider } from '@weasel-js/core';
import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToolBridge } from './toolBridge';

let canvasTools: ReturnType<typeof useActiveToolContext> | null = null;
function Probe() {
  canvasTools = useActiveToolContext();
  return null;
}

it("hands a tool the pane's canvas activates back to the trial, and pushes the trial's in", () => {
  const onActivate = vi.fn();
  const { rerender } = render(
    <WeaselProvider isolate>
      <ToolBridge toolId="rect" onActivate={onActivate} />
      <Probe />
    </WeaselProvider>,
  );
  expect(canvasTools?.active).toBe('rect');
  expect(onActivate).not.toHaveBeenCalled();

  act(() => canvasTools?.setActive('ellipse'));
  expect(onActivate).toHaveBeenLastCalledWith('ellipse');
  act(() => canvasTools?.setActive('pencil'));
  expect(onActivate).toHaveBeenLastCalledWith('stroke');

  onActivate.mockClear();
  rerender(
    <WeaselProvider isolate>
      <ToolBridge toolId="line" onActivate={onActivate} />
      <Probe />
    </WeaselProvider>,
  );
  expect(canvasTools?.active).toBe('line');
  expect(onActivate).not.toHaveBeenCalled();
});
