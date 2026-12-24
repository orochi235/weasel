import { IMPLICIT_CAPABILITIES, modeLabel, type ModeDefinition } from '@weasel-js/modes';
import { Bar } from '@weasel-js/ui/components/Bar';

interface ModeReadoutProps {
  /** The mode the machine is in. */
  mode: ModeDefinition;
  /** How many connectors the scene holds. */
  connectors: number;
}

/** What a mode allows, in words: its list and the tags every mode allows, or every tag but the ones it bars. */
function allowsText({ allows }: ModeDefinition): string {
  return 'except' in allows ? `all but ${allows.except.join(', ')}` : [...allows, ...IMPLICIT_CAPABILITIES].join(', ');
}

/** The status strip: the mode the machine is in, the connectors in the scene, and the tags the mode allows, which
 *  come last because their length changes with the mode. */
export function ModeReadout({ mode, connectors }: ModeReadoutProps) {
  return (
    <Bar framed="status" wrap>
      <Bar.Readout>Mode: <output aria-label="Mode">{modeLabel(mode)}</output></Bar.Readout>
      <Bar.Readout>Connectors: <output aria-label="Connectors">{connectors}</output></Bar.Readout>
      <Bar.Readout>Allows: <output aria-label="Allows">{allowsText(mode)}</output></Bar.Readout>
    </Bar>
  );
}
