import { useToolOptionParams } from '@weasel-js/routing/react';
import { type Tool, type ToolsApi } from '@weasel-js/core';
import { setToolOption, toolSetHas, type ToolOptionsSpec, type ToolOptionValues } from '@weasel-js/routing';
import {
  SEQUENCE_FRAGMENT_OPTIONS, SEQUENCE_MARK_OPTIONS, SEQUENCE_MESSAGE_OPTIONS, SEQUENCE_PARTICIPANT_OPTIONS, SEQUENCE_TOOLS,
  findStep, fragmentTakesType, sequenceRootOf, sequenceSelectionsOf, setFragmentType, setMessageArrow, setParticipantOutline,
  type SeqArrowName, type SeqFragment, type SeqMark, type SeqParticipantKind, type SequenceData,
} from '@weasel-js/diagram';
import type { PrefEnumOption } from '@weasel-js/prefs';
import { Select } from '@weasel-js/ui/components/Select';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { useState, type ReactElement } from 'react';
import type { ChartScene } from './chartDocument';
import { arrowNameOf, commitSelected, foldEach, selectedFragments, SequenceEdits, shownOf } from './SequenceEdits';
import { getOwn } from '@weasel-js/registry';

/** A sequence tool, which the Sequence panel holds rather than the main palette. */
export const isSequenceTool = (tool: Tool): boolean => toolSetHas(SEQUENCE_TOOLS, tool.id);

/** One sequence tool's option: the tool, its options, and the one the panel's picker sets. */
interface Choice {
  tool: string;
  options: ToolOptionsSpec;
  option: string;
}

const PARTICIPANT: Choice = { tool: 'diagram.sequence.participant', options: SEQUENCE_PARTICIPANT_OPTIONS, option: 'kind' };
const MESSAGE: Choice = { tool: 'diagram.sequence.message', options: SEQUENCE_MESSAGE_OPTIONS, option: 'arrow' };
const FRAGMENT: Choice = { tool: 'diagram.sequence.fragment', options: SEQUENCE_FRAGMENT_OPTIONS, option: 'type' };
const MARK: Choice = { tool: 'diagram.sequence.mark', options: SEQUENCE_MARK_OPTIONS, option: 'mark' };

/** The lists of selected parts a picker changes. */
type Listed = 'participants' | 'messages' | 'fragments';

/** The picker's choices, as the option's schema lists them. */
function choicesOf<T extends string>(c: Choice): readonly { value: T; label: string }[] {
  const leaf = getOwn(c.options.prefs.children, c.option);
  const options = leaf && 'options' in leaf ? (leaf.options as readonly PrefEnumOption<T>[]) : [];
  return options.map(({ value, label }) => ({ value, label }));
}

/** What `c`'s tool adds now, from `values`, and the setter its picker calls. */
function useChoice<T extends string>(c: Choice, values: ToolOptionValues): [T, (value: T) => void] {
  const params = useToolOptionParams({ id: c.tool, options: c.options }, values);
  return [(params && getOwn(params, c.option)) as T, (value) => setToolOption(c.tool, c.options, values, c.option, value)];
}

/**
 * The Sequence panel: the tools that add lifelines, messages, notes, fragments, and lifeline marks, and what each adds.
 * A picker also changes what is selected of its kind: the arrow picker a selected message's arrow, the fragment picker a
 * selected fragment's type, the participant picker a selected head's figure, in every sequence the selection reaches.
 * Below them, the edits for the selection
 * (`SequenceEdits`). Open from the start when the chart already holds a sequence.
 */
export function SequencePanel({ tools, scene, selected, values }: {
  tools: ToolsApi;
  scene: ChartScene;
  selected: readonly string[];
  /** Where the sequence tools' options are kept: the canvas's `toolOptionValues` dep. */
  values: ToolOptionValues;
}): ReactElement {
  const [participant, setParticipant] = useChoice<SeqParticipantKind>(PARTICIPANT, values);
  const [arrowChoice, setArrow] = useChoice<SeqArrowName>(MESSAGE, values);
  const [fragment, setFragment] = useChoice<SeqFragment['type']>(FRAGMENT, values);
  const [mark, setMark] = useChoice<SeqMark['kind']>(MARK, values);
  const [collapsed, setCollapsed] = useState(() => !scene.renderOrderNodes().some((n) => sequenceRootOf(n) !== null));
  const sels = sequenceSelectionsOf(scene as never, selected);
  const fragments = sels.flatMap(selectedFragments);
  /** Applies `fn` to every selected item in `list`, in its own sequence. */
  const apply = (list: Listed, fn: (data: SequenceData, id: string) => SequenceData, label: string) =>
    commitSelected(scene, sels, (sel) => foldEach(sel.data, sel[list], fn), label);
  // Each picker shows what the selected items of its kind share, nothing for a figure or arrow it doesn't name, and Mixed
  // when they differ, so any choice applies to all of them; with none selected, what its tool adds.
  const shown = <T,>(list: Listed, own: T, of: (data: SequenceData, id: string) => T | null) => {
    const values = sels.flatMap((sel) => sel[list].map((id) => of(sel.data, id)));
    return values.length === 0 ? { selectedKey: own, mixed: false } : shownOf(values);
  };
  const headKind = (data: SequenceData, id: string): SeqParticipantKind | null => {
    const outline = data.participants.find((p) => p.id === id)?.outline;
    return outline === 'actor' ? 'actor' : outline === undefined || outline === 'rect' ? 'participant' : null;
  };
  const fragType = (data: SequenceData, id: string): SeqFragment['type'] | null => {
    const f = findStep(data.steps, id);
    return f?.kind === 'fragment' ? f.type : null;
  };
  const fragmentChoices = choicesOf<SeqFragment['type']>(FRAGMENT).map((choice) => (
    fragments.every((f) => fragmentTakesType(f, choice.value)) ? choice
      : { ...choice, disabled: true, disabledReason: 'Remove the extra sections first' }
  ));
  return (
    <SidebarPanel title="Sequence" collapsed={collapsed} onCollapsedChange={setCollapsed}>
      <ToolPalette tools={tools} include={isSequenceTool} columns={5} aria-label="Sequence tools" />
      <Select
        label="Adds" orientation="row" width="fit" options={choicesOf<SeqParticipantKind>(PARTICIPANT)}
        {...shown('participants', participant, headKind)}
        onSelectionChange={(kind) => {
          if (kind === null) return;
          setParticipant(kind);
          apply('participants', (d, id) => setParticipantOutline(d, id, kind === 'actor' ? 'actor' : undefined), 'Change participant');
        }}
      />
      <Select
        label="Arrow" orientation="row" width="fit" options={choicesOf<SeqArrowName>(MESSAGE)}
        {...shown('messages', arrowChoice, arrowNameOf)}
        onSelectionChange={(name) => {
          if (name === null) return;
          setArrow(name);
          apply('messages', (d, id) => setMessageArrow(d, id, name), 'Change arrow');
        }}
      />
      <Select
        label="Fragment" orientation="row" width="fit" options={fragmentChoices}
        {...shown('fragments', fragment, fragType)}
        onSelectionChange={(type) => {
          if (type === null) return;
          setFragment(type);
          apply('fragments', (d, id) => setFragmentType(d, id, type), 'Change fragment type');
        }}
      />
      <Select
        label="Mark" orientation="row" width="fit" options={choicesOf<SeqMark['kind']>(MARK)}
        selectedKey={mark} onSelectionChange={(next) => next !== null && setMark(next)}
      />
      {sels.length > 0 && <SequenceEdits scene={scene} sels={sels} />}
    </SidebarPanel>
  );
}
