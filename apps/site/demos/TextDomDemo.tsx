import { useState } from 'react';
import { type CanvasSize, DrawCanvas } from '@weasel-js/core';
import { textCommandFromRuns } from '@weasel-js/renderer';
import { solid } from '@weasel-js/paint';
import { runsToPlainText, type StyledRun, type TextStyle } from '@weasel-js/text';
import { useTextEdit, type TextEditClipRect, type TextEditScreenPose } from '@weasel-js/text-dom';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import s from './TextDomDemo.module.css';

const W = 520, H = 140;
const ID = 'line';
const STYLE: TextStyle = { fontSize: 28, wrap: true };
const INK = { fill: { paint: solid('#1a1a1a') } };
const MARGIN = 24, TOP = 48;

/** The text's box on a surface `size` big, which both the editor and the canvas lay the text out in. */
function boxOn(size: CanvasSize): TextEditScreenPose {
  return { x: MARGIN, y: TOP, width: Math.max(0, size.width - 2 * MARGIN), height: Math.max(0, size.height - TOP - MARGIN), fontSize: 28 };
}

const flagsOf = (run: StyledRun) =>
  (['bold', 'italic', 'underline'] as const).filter((f) => run[f]).join(' ');

export function TextDomDemo() {
  const [runs, setRuns] = useState<StyledRun[]>([
    { text: 'Edit ' }, { text: 'this', bold: true }, { text: ' line in place' },
  ]);
  const [surface, setSurface] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<CanvasSize>({ width: W, height: H });
  const box = boxOn(size);
  const clip: TextEditClipRect = { x: 0, y: 0, width: size.width, height: size.height };
  const edit = useTextEdit({
    container: surface,
    getText: () => runsToPlainText(runs),
    getRuns: () => runs,
    getStyle: () => STYLE,
    getPaint: () => INK,
    getScreenPose: () => box,
    getClipRect: () => clip,
    onChange: (_id, commit) => setRuns(commit.runs ?? [{ text: commit.text }]),
  });
  const editing = edit.isEditing(ID);

  return (
    <div className={s.demo}>
      <div className="ckd-toolbar">
        <Button onClick={() => edit.startEdit(ID)} disabled={editing}>Edit</Button>
      </div>
      <DemoStage width={W} height={H}>
        <div ref={setSurface} className={s.surface} onDoubleClick={() => edit.startEdit(ID)}>
          <DrawCanvas
            className="ckd-canvas"
            background={{ kind: 'solid', color: '#ffffff' }}
            onResize={setSize}
            draw={editing ? [] : [textCommandFromRuns(box.x, box.y, runs, STYLE, box.width, undefined, undefined, INK, box.width)]}
          />
        </div>
      </DemoStage>
      <ol className={s.runs} aria-label="runs">
        {runs.map((r, i) => (
          <li key={i}><code>{JSON.stringify(r.text)}</code> <span className={s.flags}>{flagsOf(r)}</span></li>
        ))}
      </ol>
    </div>
  );
}
