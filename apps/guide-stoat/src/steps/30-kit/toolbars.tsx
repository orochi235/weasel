import type { ReactNode } from 'react';
import type { Scene } from '@weasel-js/core';
import { Bar, type BarOrientation } from '@weasel-js/ui/components/Bar';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { Field } from '@weasel-js/ui/components/Field';
import type { DockBar } from '@weasel-js/ui/components/ToolbarDock';
import { icon } from '../../icons.gen';
import { ActionButton } from './ActionButton';
import { BoxColorSlider } from '../27-clipboard/BoxColorSlider';
import type { StoatLayer, StoatData } from '../27-clipboard/model';
import { ID } from '../27-clipboard/document';
import { GridField } from '../21-surfaces/GridField';
import { PREFS_ID } from './Preferences';
import { DOCKS, TOOLBARS, type ToolbarId } from './shell';

type StoatScene = Scene<StoatData, StoatLayer>;

// --8<-- [start:toolbar]
/** A toolbar as the dock takes it: it may sit in either dock or float over the workspace, and `render` draws it
 *  the way the dock says it runs. */
export function toolbar(id: ToolbarId, render: (orientation: BarOrientation) => ReactNode): DockBar {
  return { id, label: TOOLBARS[id], docks: DOCKS.map((dock) => dock.id), float: true, render };
}

/** What every toolbar is drawn in. Named, the kit's bar starts with its name, which a movable dock makes the handle
 *  that moves it. It draws its own strip, since a floating bar has none of the app's under it. Squeezed, it keeps
 *  the controls that fit and opens the rest from a button at its end. */
function Toolbar({ id, orientation, children }: { id: ToolbarId; orientation: BarOrientation; children: ReactNode }) {
  return (
    <Bar label={TOOLBARS[id]} lead="label" orientation={orientation} framed overflow="menu">
      {children}
    </Bar>
  );
}
// --8<-- [end:toolbar]

/** Zooming, fitting, and paging the main canvas: the glyphs of the View menu's rows, which run the same actions. */
export function ViewBar({ orientation }: { orientation: BarOrientation }) {
  return (
    <Toolbar id="view" orientation={orientation}>
      <Bar.Group>
        <ActionButton id="stoat.zoomIn" />
        <ActionButton id="stoat.zoomOut" />
        <ActionButton id="stoat.fitPage" />
        <ActionButton id="stoat.actualSize" />
      </Bar.Group>
      <Bar.Group>
        <ActionButton id="stoat.nextPage" />
        <ActionButton id="stoat.addPage" />
      </Bar.Group>
    </Toolbar>
  );
}

interface EditBarProps {
  orientation: BarOrientation;
  /** The color Paint fills with, which the app owns. */
  color: string;
  onColor(next: string): void;
}

/** The actions that edit the scene reached for most, each a glyph that finds its action by id, and the paint color. */
export function EditBar({ orientation, color, onColor }: EditBarProps) {
  return (
    <Toolbar id="edit" orientation={orientation}>
      <Bar.Group>
        <ActionButton id="stoat.addBox" />
        <ActionButton id="duplicate" />
        <ActionButton id="delete" />
      </Bar.Group>
      {/* The kit's clipboard actions, on since Chapter 17 and refusing until Chapter 27 gave them a clipboard. */}
      <Bar.Group>
        <ActionButton id="clipboard.cut" />
        <ActionButton id="clipboard.copy" />
        <ActionButton id="clipboard.paste" />
      </Bar.Group>
      <Bar.Group>
        <ActionButton id="group" />
        <ActionButton id="ungroup" />
        <ActionButton
          id="nudge.right" params={{ magnitude: 'big' }} label="Nudge right 10" icon={icon('ui:arrowRight')}
        />
      </Bar.Group>
      <ActionButton id="stoat.paint" />
      <ColorField aria-label="Paint color" value={color} onChange={onColor} />
    </Toolbar>
  );
}

/** Undo and redo, and Start's color slider, whose drag is one entry of the history. */
export function HistoryBar({ orientation, scene }: { orientation: BarOrientation; scene: StoatScene }) {
  return (
    <Toolbar id="history" orientation={orientation}>
      <Bar.Group>
        <ActionButton id="undo" />
        <ActionButton id="redo" />
      </Bar.Group>
      <Field orientation="row" label="Start's color">
        <BoxColorSlider scene={scene} id={ID.start} />
      </Field>
    </Toolbar>
  );
}

interface FileBarProps {
  orientation: BarOrientation;
  /** The grid's spacing, which the document holds. */
  spacing: number;
  onSpacing(next: number): void;
  /** What the last Open or paste reported. */
  status: string;
}

/** Save, Open, and Preferences, the grid's spacing, and the status line. */
export function FileBar({ orientation, spacing, onSpacing, status }: FileBarProps) {
  return (
    <Toolbar id="file" orientation={orientation}>
      {/* The File menu's commands, so these glyphs name them as its rows do. */}
      <Bar.Group>
        <ActionButton id="stoat.save" />
        <ActionButton id="stoat.open" />
        <ActionButton id={PREFS_ID} />
      </Bar.Group>
      <GridField spacing={spacing} onSpacing={onSpacing} />
      {/* What the last Open did: last in its row, so its changing words move nothing. */}
      <Bar.Readout muted>
        <output aria-label="File status">{status}</output>
      </Bar.Readout>
    </Toolbar>
  );
}
