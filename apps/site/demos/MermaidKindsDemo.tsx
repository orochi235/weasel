import { useEffect, useState } from 'react';
import { DiagramView, type DiagramSpec } from '@weasel-js/diagram';
import { DIAGRAM_MERMAID, documentSpecs } from '@weasel-js/diagram-formats';
import architectureText from './mermaidKinds/architecture.mmd?raw';
import blockText from './mermaidKinds/block.mmd?raw';
import c4Text from './mermaidKinds/c4.mmd?raw';
import classText from './mermaidKinds/class.mmd?raw';
import erText from './mermaidKinds/er.mmd?raw';
import kanbanText from './mermaidKinds/kanban.mmd?raw';
import mindmapText from './mermaidKinds/mindmap.mmd?raw';
import requirementText from './mermaidKinds/requirement.mmd?raw';
import stateText from './mermaidKinds/state.mmd?raw';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { TextArea } from '@weasel-js/ui/components/TextArea';
import { useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const SAMPLES = {
  class: classText, state: stateText, er: erText, mindmap: mindmapText, requirement: requirementText,
  block: blockText, architecture: architectureText, c4: c4Text, kanban: kanbanText,
};
type Kind = keyof typeof SAMPLES;
const KINDS = (Object.keys(SAMPLES) as Kind[]).map((value) => ({ value, label: value }));

export function MermaidKindsDemo() {
  const theme = useDiagramTheme();
  const [kind, setKind] = useState<Kind>('class');
  const [text, setText] = useState(SAMPLES.class);
  const [specs, setSpecs] = useState<DiagramSpec[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.resolve()
      .then(() => DIAGRAM_MERMAID.read!(text))
      .then(({ document }) => documentSpecs(document, theme).specs)
      .then((next) => {
        if (!live) return;
        setSpecs(next);
        setError(null);
      },
      (err: unknown) => {
        if (!live) return;
        setSpecs([]);
        setError(String(err));
      },
    );
    return () => { live = false; };
  }, [text, theme]);
  // The last kind's diagram or error is cleared at once, not left under the new selection until its read settles.
  const pick = (next: Kind | null) => {
    if (!next) return;
    setKind(next);
    setText(SAMPLES[next]);
    setSpecs([]);
    setError(null);
  };
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        <SegmentedBar items={KINDS} value={kind} onChange={pick} aria-label="Diagram kind" size="sm" />
        {error && <span role="alert">{error}</span>}
      </div>
      <DemoStage width={640} height={380}>
        <DiagramView specs={specs} refit="always" className="ckd-canvas" />
      </DemoStage>
      <TextArea aria-label="Mermaid source" value={text} onChange={setText} rows={10} />
    </div>
  );
}
