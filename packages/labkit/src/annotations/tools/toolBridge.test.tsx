import { act, render } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import { useActiveToolContext } from '@weasel-js/routing/react';
import { useEffect, useState } from 'react';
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

/** A canvas that opens on Select, as `<SceneCanvas>` does, after the bridge has pushed the trial's tool. */
function OpensOnSelect() {
  const tools = useActiveToolContext();
  canvasTools = tools;
  const [open] = useState(() => tools.setActive);
  useEffect(() => open('select'), [open]);
  return null;
}

/** A trial whose tool slot the bridge writes back to, as the lab's is. */
function Trial({ onActivate }: { onActivate: (tool: string) => void }) {
  const [tool, setTool] = useState('rect');
  return (
    <WeaselProvider isolate>
      <ToolBridge
        toolId={tool}
        onActivate={(next) => {
          onActivate(next);
          setTool(next);
        }}
      />
      <OpensOnSelect />
    </WeaselProvider>
  );
}

it("keeps the trial's tool through the canvas opening on another, handing nothing back", () => {
  const onActivate = vi.fn();
  render(<Trial onActivate={onActivate} />);
  expect(canvasTools?.active).toBe('rect');
  expect(onActivate).not.toHaveBeenCalled();

  act(() => canvasTools?.setActive('ellipse'));
  expect(onActivate).toHaveBeenLastCalledWith('ellipse');
  expect(canvasTools?.active).toBe('ellipse');
});
