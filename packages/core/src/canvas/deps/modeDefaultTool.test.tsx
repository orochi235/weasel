import { it, expect } from 'vitest';
import { act, render } from '@testing-library/react';
import { createModeRegistry, NORMAL, type ModeDefinition } from '@weasel-js/modes';
import {
  ActiveToolContextProvider, DepRegistryProvider, useActiveToolContext, useDepRegistry, useTools,
  type ActiveToolContextValue, type DepRegistry, type ToolsApi,
} from '@weasel-js/routing/react';
import { returnToModeDefault } from '@weasel-js/routing';
import { useModeDefaultToolDepSource } from './modeDefaultTool';

const select = { id: 'select', eligibility: { focus: true }, bindings: [] };
const anchors = { id: 'anchors', eligibility: { focus: true }, bindings: [] };
const EDIT: ModeDefinition = { id: 'm', kind: 'soft', allows: [], scoping: false, defaultTool: 'anchors' };

it('only reads registry tools in the same slot, including before the canvas joins', () => {
  const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'm' });
  let local: string | null | undefined;
  let ambient: string | null | undefined;
  function Local() {
    const tools = useTools({ registry: { select, anchors }, modes });
    local ??= tools.modeDefaultTool();
    return null;
  }
  function Ambient() {
    const tools = useTools({ registry: { select }, ambient: [anchors], modes });
    ambient = tools.modeDefaultTool();
    return null;
  }
  render(<ActiveToolContextProvider><Local /></ActiveToolContextProvider>);
  render(<ActiveToolContextProvider><Ambient /></ActiveToolContextProvider>);
  expect(local).toBe('anchors');
  expect(ambient).toBeNull();
});

it('returns to a sibling canvas’s mode default before leaving the mode', () => {
  const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'normal' });
  let registry!: DepRegistry;
  let tools!: ToolsApi;
  let activeTool!: ActiveToolContextValue;
  function Holder() {
    useTools({ registry: { select, anchors }, modes });
    return null;
  }
  function Peer() {
    tools = useTools({ registry: { select }, modes });
    activeTool = { ...useActiveToolContext(), active: tools.active, setActive: tools.setActive };
    useModeDefaultToolDepSource(modes, tools);
    registry = useDepRegistry();
    return null;
  }
  const tree = (holder: boolean) => (
    <ActiveToolContextProvider>
      {holder && <Holder />}
      <DepRegistryProvider><Peer /></DepRegistryProvider>
    </ActiveToolContextProvider>
  );
  const view = render(tree(true));
  act(() => modes.setMode('m'));
  expect(tools.activeNow()).toBe('anchors');
  act(() => tools.setActive('select'));
  const exit = () => {
    if (!returnToModeDefault({ activeTool, modeDefaultTool: registry.get('modeDefaultTool')! })) modes.setMode('normal');
  };
  act(exit);
  expect(modes.current().id).toBe('m');
  expect(tools.activeNow()).toBe('anchors');
  act(exit);
  expect(modes.current().id).toBe('normal');
  act(() => modes.setMode('m'));
  view.rerender(tree(false));
  expect(registry.get('modeDefaultTool')?.()).toBeNull();
});
