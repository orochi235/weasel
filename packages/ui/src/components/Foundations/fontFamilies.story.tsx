import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Code } from '../Code';
import { useThemeEdits } from './themeEdits.story';
import s from './Foundations.module.css';

interface FamilySpec {
  token: string;
  label: string;
  /** What the face is for, which holds in any theme; the face itself is read from the token. */
  role: string;
  weights: { value: number; label: string }[];
  /** The face as it is used, drawn in body text. */
  inUse?: ReactNode;
}

const LIGHT_TO_REGULAR = [
  { value: 200, label: 'ExtraLight' },
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
];

const FONT_FAMILIES: FamilySpec[] = [
  {
    token: '--wzl-font-ui',
    label: 'UI',
    role: 'Chrome labels, buttons, and menus.',
    weights: LIGHT_TO_REGULAR,
  },
  {
    token: '--wzl-font-display',
    label: 'Display',
    role: 'Headings and titles.',
    weights: LIGHT_TO_REGULAR,
  },
  {
    token: '--wzl-font-body',
    label: 'Body',
    role: 'Paragraphs, descriptions, and long-form prose. Body text sets its own weight rather than reading --wzl-font-weight-*, which track the UI face.',
    weights: [
      { value: 300, label: 'Light' },
      { value: 400, label: 'Regular' },
      { value: 500, label: 'Medium' },
      { value: 700, label: 'Bold' },
    ],
  },
  {
    token: '--wzl-font-mono',
    label: 'Mono',
    role: 'Ids, keystroke labels, and tabular figures.',
    weights: [
      { value: 400, label: 'Regular' },
      { value: 700, label: 'Bold' },
    ],
  },
  {
    token: '--wzl-font-code',
    label: 'Code',
    role: 'Code snippets and inline code.',
    weights: [
      { value: 400, label: 'Regular' },
      { value: 700, label: 'Bold' },
    ],
    inUse: <>Body text around <Code>inline code</Code>, sized by --wzl-font-size-code.</>,
  },
];

function FamilyCard({ fam, sampleSize, edits }: { fam: FamilySpec; sampleSize: number; edits: number }): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);
  const [face, setFace] = useState('');
  useLayoutEffect(() => {
    if (ref.current) setFace(getComputedStyle(ref.current).getPropertyValue(fam.token).trim());
  }, [fam.token, edits]);
  return (
    <div ref={ref} className={s.familyCard} style={{ fontFamily: `var(${fam.token})` }}>
      <div className={s.familyHeader}>
        <span className={s.familyTokens}>
          <code className={s.textToken}>{fam.token}</code>
        </span>
        <span className={s.familyLabel}>{fam.label}</span>
      </div>
      <p className={s.familyDescription} style={{ fontFamily: 'var(--wzl-font-body)' }}>
        <code className={s.textToken}>{face || 'unset'}</code> {fam.role}
      </p>
      <div className={s.weightGrid}>
        {fam.weights.map((w) => (
          <div key={w.value} className={s.weightRow}>
            <code className={s.weightLabel}>{w.value} {w.label}</code>
            <span className={s.weightSample} style={{ fontWeight: w.value, fontSize: sampleSize }}>
              The quick brown fox jumps over the lazy dog
            </span>
            <span className={s.weightSampleItalic} style={{ fontWeight: w.value, fontSize: Math.max(10, sampleSize - 4) }}>
              italic
            </span>
          </div>
        ))}
      </div>
      {fam.inUse && <p className={s.familyInUse}>{fam.inUse}</p>}
    </div>
  );
}

/** A card for each font token: the face it holds now, read from the live document, what it is for, and its weights. */
export function FamilyCards({ sampleSize }: { sampleSize: number }): ReactElement {
  const root = useRef<HTMLDivElement | null>(null);
  const edits = useThemeEdits(root);
  return (
    <div ref={root} className={s.familyStack}>
      {FONT_FAMILIES.map((fam) => <FamilyCard key={fam.token} fam={fam} sampleSize={sampleSize} edits={edits} />)}
    </div>
  );
}
