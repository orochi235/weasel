import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Button } from '@weasel-js/ui/components/Button';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { useDisabled } from '@weasel-js/ui/components/Disabled';
import { ToolGroup } from '@weasel-js/ui/components/ToolGroup';
import { ToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Cell } from './Cell';
import { Dot } from './Dot';
import { Section } from './Section';

/** The palette's tools, and the key each is printed with and answers to. */
const TOOLS = [
  { id: 'select', key: 'S' },
  { id: 'rect', key: 'R' },
  { id: 'ellipse', key: 'E' },
] as const;

/**
 * Selects a tool by its key while focus is inside `scope`. Not page-wide: a `Specimen` can sit in a host app, or appear
 * more than once, and a bare R must neither take the host's key nor switch every copy. A key with a modifier, a
 * repeat, or one already taken passes, as does any while `held`.
 */
function useToolKeys(
  scope: { readonly current: HTMLElement | null },
  select: (id: string) => void,
  held: boolean,
) {
  useEffect(() => {
    const el = scope.current;
    if (!el || held) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
        return;
      const tool = TOOLS.find((t) => t.key === e.key.toUpperCase());
      if (!tool) return;
      e.preventDefault();
      select(tool.id);
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [scope, select, held]);
}

export function ToolChrome() {
  const [tool, setTool] = useState('select');
  const palette = useRef<HTMLDivElement>(null);
  useToolKeys(palette, setTool, useDisabled().disabled);
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [paneWidth, setPaneWidth] = useState(160);
  return (
    <Section title="Tool chrome">
      <Cell label="ToolGroup, ActionButton">
        <div ref={palette}>
          <ToolGroup aria-label="Tools">
            {TOOLS.map(({ id, key }) => (
              <ActionButton
                key={id}
                icon={<Dot />}
                label={id}
                shortcut={key}
                active={tool === id}
                onPress={() => setTool(id)}
              />
            ))}
          </ToolGroup>
        </div>
      </Cell>
      <Cell label="ToolOptionsBar">
        <ToolOptionsBar label="Text" size="sm">
          <Button
            variant="ghost"
            iconOnly
            aria-label="Bold"
            pressed={bold}
            onClick={() => setBold((b) => !b)}
          >
            B
          </Button>
          <Button
            variant="ghost"
            iconOnly
            aria-label="Italic"
            pressed={italic}
            onClick={() => setItalic((i) => !i)}
          >
            I
          </Button>
        </ToolOptionsBar>
      </Cell>
      <Cell label="ResizeHandle">
        <div className="lk-specimen__box">
          <div className="lk-specimen__box-main">content</div>
          <ResizeHandle
            value={paneWidth}
            min={100}
            max={220}
            invert
            onInput={setPaneWidth}
            aria-label="Resize"
          />
          <div
            className="lk-specimen__pane"
            style={{ '--lk-specimen-pane-w': `${paneWidth}px` } as CSSProperties}
          >
            {paneWidth}px
          </div>
        </div>
      </Cell>
    </Section>
  );
}
