import { useMemo, useState } from 'react';
import { WeaselProvider } from '@weasel-js/core';
import { DiagramView, sequenceSpecs, useSequenceTools, type SequenceData, type SequenceEdit } from '@weasel-js/diagram';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const DATA: SequenceData = {
  participants: [
    { id: 'shopper', label: 'Shopper', outline: 'actor' },
    { id: 'web', label: 'Web app' },
    { id: 'api', label: 'Orders API', outline: 'boundary' },
    { id: 'db', label: 'Orders', outline: 'cylinder' },
  ],
  steps: [
    { kind: 'message', id: 'place', from: 'shopper', to: 'web', text: 'Place order', line: 'solid', head: 'arrow', activate: 'to' },
    { kind: 'message', id: 'post', from: 'web', to: 'api', text: 'POST /orders', line: 'solid', head: 'arrow' },
    {
      kind: 'fragment', id: 'card', type: 'alt', sections: [
        { id: '0', label: 'card accepted', steps: [
          { kind: 'message', id: 'insert', from: 'api', to: 'db', text: 'insert', line: 'solid', head: 'arrow' },
          { kind: 'message', id: 'ok', from: 'db', to: 'api', text: 'ok', line: 'dashed', head: 'arrow' },
          { kind: 'message', id: 'done', from: 'web', to: 'shopper', text: 'Confirmation', line: 'dashed', head: 'arrow' },
        ] },
        { id: '1', label: 'declined', steps: [
          { kind: 'message', id: 'declined', from: 'api', to: 'web', text: '402', line: 'dashed', head: 'cross' },
          { kind: 'message', id: 'refused', from: 'web', to: 'shopper', text: 'Card declined', line: 'dashed', head: 'arrow' },
        ] },
      ],
    },
    { kind: 'note', id: 'retry', over: ['web', 'api'], text: 'retries twice' },
    // Closed once after the fragment: its sections lay out in sequence, so a flag in each would find the second one shut.
    { kind: 'deactivate', participant: 'web' },
  ],
  autonumber: 1,
};

export function SequenceDiagramDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(DATA);
  const specs = useMemo(() => sequenceSpecs(data, { id: 'checkout', ...theme }), [data, theme]);
  const onEditSequence = (edit: SequenceEdit) => setData(edit.data);
  // The data is the demo's, so the tools report their edits here too; with one sequence, a click off it starts nothing.
  const tools = useSequenceTools({ commit: onEditSequence, start: null });
  return (
    <WeaselProvider>
      <div>
        <ToolPalette orientation="horizontal" />
        <DemoStage width={760} height={420}>
          <DiagramView specs={specs} onEditSequence={onEditSequence} tools={tools} className="ckd-canvas" />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
