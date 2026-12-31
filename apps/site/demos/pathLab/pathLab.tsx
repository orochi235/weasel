/**
 * The frame every path lab opens in: one instrument in a `<Lab>`, its state a
 * scene that Reset, Undo, and the lab's saved records all follow.
 */
import { type AddNodeSpec, asNodeId, createScene, type RectPose, type SceneRegistry } from '@weasel-js/core';
import {
  type ConfigOf, type ConfigSchema, defineInstrument, Lab, type RenderContext, type SceneTrialState, type TrialContribution, type TrialTool,
} from '@weasel-js/labkit';
import { FloatingPanel } from '@weasel-js/ui/components/FloatingPanel';
import type { ReactNode } from 'react';
import { icon } from '../../icons.gen';
import s from './pathLab.module.css';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';

type State<TData> = SceneTrialState<TData, 'default', RectPose>;

/** What a lab's trial is handed: its context, typed by the lab's `config` schema. */
export interface PathTrial<S = ConfigSchema<unknown>, TData = unknown> {
  ctx: RenderContext<State<TData>, ConfigOf<S>>;
}

interface PathLabSpec<TC, TData> {
  title: string;
  /** The control panel. Default none. */
  config?: ConfigSchema<TC>;
  /** The palette's tools, after Select. */
  tools?: TrialTool[];
  /** The tool it opens on. Default Select. */
  initial?: string;
  chrome?: TrialContribution[];
  Trial: (props: { ctx: RenderContext<State<TData>, TC> }) => ReactNode;
}

const SELECT: TrialTool = { id: 'select', label: 'Select', icon: icon('editing:select') };

/** A demo component: a lab titled `title` whose one instrument renders `Trial`. */
export function pathLab<TC, TData = unknown>({ title, config, tools = [], initial = 'select', chrome, Trial }: PathLabSpec<TC, TData>) {
  const instrument = defineInstrument<State<TData>, TC>({
    name: title,
    config,
    initialState: () => ({ scene: null }),
    tools: { tools: [SELECT, ...tools], initial },
    chrome,
    render: (ctx) => <Trial ctx={ctx} />,
  });
  return function PathLabDemo() {
    return (
      <div className="ckd-lab-frame">
        <Lab title={title} instruments={[instrument]} />
      </div>
    );
  };
}

/** A scene of `nodes` with `selected` selected: made here, so a Reset selects them again too. */
export function labScene(
  nodes: readonly AddNodeSpec<unknown, 'default', RectPose>[],
  selected: readonly string[] = [],
  registry?: SceneRegistry<RectPose, unknown, 'default'>,
) {
  const scene = createScene<unknown, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial: nodes, registry });
  scene.setSelection(selected.map(asNodeId));
  return scene;
}

/** Controls floating over the canvas. They sit inside the trial because its canvas registers the actions they run. */
export function LabPanel({ children }: { children: ReactNode }) {
  return <FloatingPanel anchor="top-right" className={s.panel}>{children}</FloatingPanel>;
}
