import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { TOKEN_MANIFEST } from '@weasel-js/theme';
import { useThemeEdits } from './themeEdits.story';
import s from './Foundations.module.css';

const PREFIX = '--wzl-font-size-';

/** Every step of the type scale the theme declares, in the manifest's order. */
const SIZE_TOKENS = TOKEN_MANIFEST.filter((entry) => entry.name.startsWith(PREFIX) && !entry.hook).map((entry) => entry.name);

function SizeRow({ token, edits }: { token: string; edits: number }): ReactElement {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [size, setSize] = useState('');
  useLayoutEffect(() => {
    if (ref.current) setSize(getComputedStyle(ref.current).fontSize);
  }, [token, edits]);
  return (
    <div className={s.sizeRow}>
      <code className={s.sizeLabel}>{token.slice(PREFIX.length)} {size}</code>
      <span ref={ref} style={{ fontSize: `var(${token})`, fontFamily: 'var(--wzl-font-body)' }}>
        Type set at {token}
      </span>
    </div>
  );
}

/** The theme's type scale, each step set at the size the live theme and density give it. */
export function SizeScale(): ReactElement {
  const edits = useThemeEdits();
  return (
    <div className={s.sizeStack}>
      {SIZE_TOKENS.map((token) => <SizeRow key={token} token={token} edits={edits} />)}
    </div>
  );
}
