import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import { useLatest } from '@weasel-js/react';
import { useDepSource } from '@weasel-js/routing/react';
import type { ToolsApi } from 'tools/overlayBinding';

export function useModeDefaultToolDepSource(modes: ReadonlyModeRegistry | undefined, tools: Pick<ToolsApi, 'modeDefaultTool'>): void {
  const ref = useLatest({ modes, tools });
  useDepSource('modeDefaultTool', () => {
    const { modes: m } = ref.current;
    return m ? () => ref.current.tools.modeDefaultTool(m) : undefined;
  });
}
