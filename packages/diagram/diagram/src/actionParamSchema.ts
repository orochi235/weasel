/**
 * The params this package's actions read, merged into routing's
 * `ActionParamSchema` so their bindings, triggers, and tunings are typed.
 */
import type { ImmediateParams } from '@weasel-js/routing';
import type { SeqParticipantKind } from './sequence/author';
import type { SeqArrow, SeqArrowName } from './sequence/authorSteps';
import type { SeqFragment, SeqMark } from './sequence/types';

/** Where a click was let go and pressed, and the affordance it pressed. */
type PressAt = Pick<ImmediateParams, 'world' | 'press' | 'affordance'>;
/** A click's affordance, the modifiers held, and the routed view. */
type PressWithMods = Pick<ImmediateParams, 'affordance' | 'mods' | 'viewId'>;
/** Where a click was let go and pressed. */
type ClickAt = Pick<ImmediateParams, 'world' | 'press'>;

/** The `diagram.sequence.drawMessage` action's params: the arrow it draws, a name in `SEQ_ARROWS` or one of its own. */
export type DrawMessageParams = { arrow?: SeqArrowName | SeqArrow };
/** The `diagram.sequence.wrapFragment` action's params: the fragment's type, `loop` by default. */
export type WrapFragmentParams = { type?: SeqFragment['type'] };

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    'diagram.selectLabelEdge': PressWithMods;
    'diagram.editEdgeLabel': PressAt;
    'diagram.removeWaypoint': PressAt;
    'diagram.addLane': PressAt & Pick<ImmediateParams, 'clientX' | 'clientY'>;
    'diagram.editContainerTitle': ClickAt;
    'diagram.followOffPage': ClickAt;
    'diagram.renameCluster': ClickAt;
    'diagram.sequence.select': PressWithMods;
    'diagram.sequence.drawMessage': DrawMessageParams;
    'diagram.sequence.wrapFragment': WrapFragmentParams;
    'diagram.sequence.addParticipant': ClickAt & { kind?: SeqParticipantKind };
    'diagram.sequence.addNote': ClickAt;
    'diagram.sequence.addMark': ClickAt & { mark?: SeqMark['kind'] };
  }
}
