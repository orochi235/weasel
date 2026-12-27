// The component's own entry, not the barrel: the barrel would bring every weasel-ui component into each frame.
import { Focusable, Tooltip, TooltipTrigger } from '@weasel-js/ui/components/Tooltip';
import { CodeText } from '@weasel-js/ui/components/CodeBlock';
import { getOwn } from '@weasel-js/registry';
import type { ReactNode } from 'react';
import type { ApiTypeDef, ApiTypeRef } from '../../story/api';
import { Description } from './Description';

/** Lines of a definition a tooltip shows before it says how many more there are: a tooltip cannot scroll. */
export const DEF_LINES = 20;

/** `text`, the lines past {@link DEF_LINES} replaced by a count of them. */
export function clipped(text: string): string {
  const lines = text.split('\n');
  if (lines.length <= DEF_LINES) return text;
  const more = lines.length - DEF_LINES;
  return `${lines.slice(0, DEF_LINES).join('\n')}\n… ${more} more line${more === 1 ? '' : 's'}`;
}

function Defined({ name, def }: { name: string; def: ApiTypeDef }) {
  return (
    <TooltipTrigger>
      <Focusable>
        <span role="img" aria-label={name} className="fg-index-api__defined">
          {name}
        </span>
      </Focusable>
      <Tooltip className="fg-index-api__tip" placement="bottom">
        {def.description ? <Description text={def.description} className="fg-index-api__tip-summary" /> : null}
        <pre className="fg-index-api__tip-def">
          <CodeText code={clipped(def.text)} language="ts" />
        </pre>
      </Tooltip>
    </TooltipTrigger>
  );
}

/** A type as written, each reference in it to a type the project declares showing its definition on hover and on focus. */
export function TypeText({
  text,
  refs = [],
  types,
}: {
  text: string;
  refs?: readonly ApiTypeRef[] | undefined;
  types: Readonly<Record<string, ApiTypeDef>> | undefined;
}) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const { start, end, type } of refs) {
    const def = types && getOwn(types, type);
    if (!def) continue;
    parts.push(text.slice(at, start), <Defined key={start} name={text.slice(start, end)} def={def} />);
    at = end;
  }
  return [...parts, text.slice(at)];
}
