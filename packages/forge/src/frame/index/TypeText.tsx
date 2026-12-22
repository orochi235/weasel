// The component's own entry, not the barrel: the barrel would bring every weasel-ui component into each frame.
import { Focusable, Tooltip, TooltipTrigger } from '@weasel-js/ui/components/Tooltip';
import { CodeText } from '@weasel-js/ui/components/CodeBlock';
import { getOwn } from '@weasel-js/registry';
import { Fragment } from 'react';
import type { ApiTypeDef } from '../../story/api';
import { Description } from './Description';

/** Lines of a definition a tooltip shows before it says how many more there are: a tooltip cannot scroll. */
export const DEF_LINES = 20;

/** A name, or a dotted chain of them (`Models.Options`), which a qualified type's definition is keyed by. */
const PARTS = /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)/;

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

/** A type as written, each name of a type the project declares showing its definition on hover and on focus. */
export function TypeText({ text, types }: { text: string; types: Readonly<Record<string, ApiTypeDef>> | undefined }) {
  if (!types) return text;
  return text.split(PARTS).map((part, i) => {
    if (i % 2 === 0 || part.startsWith('"') || part.startsWith("'") || part.startsWith('`')) return part;
    const def = getOwn(types, part);
    if (def) return <Defined key={i} name={part} def={def} />;
    // A chain with no definition of its own shows its head's, as `Models.Options` would `Models`.
    const dot = part.indexOf('.');
    const head = dot === -1 ? undefined : getOwn(types, part.slice(0, dot));
    if (!head) return part;
    return (
      <Fragment key={i}>
        <Defined name={part.slice(0, dot)} def={head} />
        {part.slice(dot)}
      </Fragment>
    );
  });
}
