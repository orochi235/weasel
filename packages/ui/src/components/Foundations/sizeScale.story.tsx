import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { TOKEN_MANIFEST } from '@weasel-js/theme';
import { watchResize } from '@weasel-js/react';
import { useThemeEdits } from './themeEdits.story';
import s from './Foundations.module.css';

const PREFIX = '--wzl-font-size-';

/** Inline code's size against the text around it, which is no step of the scale; the code face's card shows it. */
const CODE_SIZE = '--wzl-font-size-code';

/** Every step of the type scale the theme declares, in the manifest's order. */
const SIZE_TOKENS = TOKEN_MANIFEST
  .filter((entry) => entry.name.startsWith(PREFIX) && entry.name !== CODE_SIZE && !entry.hook)
  .map((entry) => entry.name);

function SizeRow({ token, edits }: { token: string; edits: number }): ReactElement {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [size, setSize] = useState('');
  // A size relative to the viewport or a container changes with no edit to the theme, and the sample's box with it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = (): void => setSize(getComputedStyle(el).fontSize);
    read();
    return watchResize(el, read);
  }, [token, edits]);
  return (
    <div className={s.sizeRow}>
      <code className={s.sizeLabel}>{token.slice(PREFIX.length)} {size}</code>
      <span ref={ref} className={s.sizeSample} style={{ fontSize: `var(${token})`, fontFamily: 'var(--wzl-font-body)' }}>
        Type set at {token}
      </span>
    </div>
  );
}

/** The theme's type scale, each step set at the size the live theme and density give it. */
export function SizeScale(): ReactElement {
  const root = useRef<HTMLDivElement | null>(null);
  const edits = useThemeEdits(root);
  return (
    <div ref={root} className={s.sizeStack}>
      {SIZE_TOKENS.map((token) => <SizeRow key={token} token={token} edits={edits} />)}
    </div>
  );
}
