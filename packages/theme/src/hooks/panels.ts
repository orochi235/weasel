import type { TokenHook } from '../hooks.ts';

/** Override hooks for property panels, prefs, params labels, dialogs, and timelines. */
export const PANEL_HOOKS: readonly TokenHook[] = [
  {
    name: 'detail-figure-min-width',
    type: 'dimension',
    value: '8ch',
    description: 'Least width of a value cell in a `values="figures"` DetailList.',
  },
  {
    name: 'dock-gap',
    type: 'dimension',
    value: 'var(--wzl-space-2)',
    description: 'Space between the bars in a ToolbarDock row; a dock’s className sets it to space them differently.',
  },
  {
    name: 'params-label-align',
    type: 'string',
    value: 'start',
    description: 'Text alignment of row labels in PropertyPanel, Prefs, SelectionPanel and labkit’s ControlPanel.',
  },
  {
    name: 'params-label-case',
    type: 'string',
    value: 'uppercase',
    description: 'text-transform of every label and title in PropertyPanel, Prefs, SelectionPanel and labkit’s ControlPanel.',
  },
  {
    name: 'params-label-tracking',
    type: 'dimension',
    value: 'var(--wzl-tracking-wide)',
    description:
      'Letter spacing of every label and title in PropertyPanel, Prefs, SelectionPanel and labkit’s ControlPanel. Unset, rows and a stanced PropertyPanel’s title take --wzl-tracking-wide, and group titles --wzl-tracking-wider. A PropertyPanel with no stance titles itself by --wzl-panel-title-tracking instead.',
    varies: true,
  },
  {
    name: 'params-label-width',
    type: 'dimension',
    value: 'auto',
    description: 'Inline size of row labels in PropertyPanel, Prefs, SelectionPanel and labkit’s ControlPanel. Unset, a label takes its own width, a SelectionPanel row’s 64px, and a Prefs rail layout’s row as much as 240px.',
    varies: true,
  },
  {
    name: 'params-text-size',
    type: 'dimension',
    value: 'var(--wzl-font-size-sm)',
    description:
      'Font size of a row’s label and of its value, one size for both, in PropertyPanel, Prefs, SelectionPanel and labkit’s ControlPanel.',
  },
  {
    name: 'prefs-rail-width',
    type: 'dimension',
    value: '176px',
    description: 'Width of the Prefs navigation rail.',
  },
  {
    name: 'prefs-column-width',
    type: 'dimension',
    value: '300px',
    description: 'Width of the Prefs category column.',
  },
  {
    name: 'prop-columns',
    type: 'string',
    value: '1fr 1fr',
    description:
      'Column tracks of a Properties list, group body, and subpanel. A container too narrow for two columns sets `minmax(0, 1fr)` to stack every row.',
  },
  {
    name: 'prop-number-width',
    type: 'dimension',
    value: '9ch',
    description: 'Width of a numeric field in the Properties panel.',
  },
  {
    name: 'prop-field-min',
    type: 'dimension',
    value: '6ch',
    description:
      'Narrowest a field, select, or dialog trigger gets beside its label in an inline Properties row before the row puts it under the label.',
  },
  {
    name: 'prop-readout-reserve',
    type: 'dimension',
    value: '3.5em',
    description:
      'Room an inline slider row keeps beside its track for the readout and the gap before it, when deciding whether the track fits beside the label. Raise it for readouts wider than four digits and a unit.',
  },
  {
    name: 'prop-row-h',
    type: 'dimension',
    value: 'var(--wzl-field-h, var(--wzl-control-h))',
    description:
      'Floor under every Properties row, whatever control it holds. Unset, it is the panel’s own field height, so it follows density: control-h-sm, 24px at the default one.',
  },
  {
    name: 'prop-track-min',
    type: 'dimension',
    value: '64px',
    description:
      'Narrowest a slider’s track gets beside its label in an inline Properties row or a two-across PrefsForm pane before the row puts the slider under the label.',
  },
  {
    name: 'prop-text-width',
    type: 'dimension',
    value: '16ch',
    description: 'Width of a text field in the Properties panel.',
  },
  {
    name: 'property-readout-w',
    type: 'dimension',
    value: 'calc(4.5ch + 2px)',
    description: 'Width of a Properties row’s value readout — four digits, so the controls beside a column of readouts end on one line. A range whose widest value needs more widens its own readout.',
  },
  {
    name: 'timeline-label-w',
    type: 'dimension',
    value: '120px',
    description: 'Width of the Timeline’s track-label gutter.',
  },
  {
    name: 'timeline-value-axis-w',
    type: 'dimension',
    value: '32px',
    description: 'Width reserved for the Timeline’s value axis.',
  },
  {
    name: 'dialog-max-width',
    type: 'dimension',
    value: '900px',
    description: 'Widest a Dialog grows, modal or inline, before its contents wrap or scroll.',
  },
  {
    name: 'dialog-top',
    type: 'dimension',
    value: 'auto',
    description:
      'Where a modal Dialog’s top edge sits in its overlay, as a length or a percentage of the overlay’s height. Unset or `auto`, the box is centered; set, a change in its height moves only its bottom edge. PrefsDialog’s rail modal sets 10%. Its height cap reads it as 16px when unset or `auto`, the margin a centered box keeps.',
    varies: true,
    noPinDefault: true,
  },
  {
    name: 'dialog-left',
    type: 'dimension',
    value: 'auto',
    description:
      'Where a modal Dialog sits horizontally, from the right in RTL and the left otherwise, as a length or a percentage of the overlay’s width in every writing mode. Unset or `auto`, the box is centered; set, a change in its width moves only its far edge. Its width cap reads it as 16px when unset or `auto`, the margin a centered box keeps.',
    varies: true,
    noPinDefault: true,
  },
  {
    name: 'prefs-across-gap',
    type: 'dimension',
    value: '28px',
    description: 'Gap between the two columns of rows a PrefsForm pane sets side by side.',
  },
  {
    name: 'prefs-control-min',
    type: 'dimension',
    value: '80px',
    description: 'Narrowest a PrefsForm row’s control gets in a two-across pane before the row wraps it under its label.',
  },
  {
    name: 'prop-panel-actions-basis',
    type: 'dimension',
    value: 'auto',
    description: 'Width a PropertyPanel’s title row gives its actions. Set, it holds that width whatever the actions are.',
  },
  {
    name: 'prop-panel-actions-align',
    type: 'string',
    value: 'center',
    description: 'How a PropertyPanel’s title row lines its actions up with the title: center, or baseline for actions that are text.',
  },
  {
    name: 'tree-row-h',
    type: 'dimension',
    value: 'var(--wzl-control-h)',
    description: 'Height of every row in a Tree below the container that sets it, and of its drag ghost. Unset, the control height.',
  },
  {
    name: 'tree-current',
    type: 'color',
    value: 'var(--wzl-accent-fg)',
    description: 'Text color of the Tree row marked `current`, the page or item being shown.',
  },
];
