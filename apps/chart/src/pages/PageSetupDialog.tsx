import { Button } from '@weasel-js/ui/components/Button';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { PropertyField, PropertyList } from '@weasel-js/ui/components/Properties';
import { useState, type ReactElement } from 'react';
import {
  CUSTOM_PAPER, orientationOf, paperOptions, paperSetupOf, paperSize, withOrientation, type Orientation, type PageSize,
  type PaperSetup,
} from '@weasel-js/editor';

type PaperChoice = PaperSetup['paper'];

const PAPERS: readonly { value: PaperChoice; label: string }[] = [...paperOptions(), CUSTOM_PAPER];
const ORIENTATIONS = [{ value: 'portrait' as Orientation, label: 'Portrait' }, { value: 'landscape' as Orientation, label: 'Landscape' }];

export interface PageSetupDialogProps {
  /** The page being set up, by its name and current size; `null` while the dialog is shut. */
  page: { name: string; size: PageSize } | null;
  onApply(size: PageSize): void;
  onClose(): void;
}

/** Page › Page Setup: a listed paper either way up, or a custom size. */
export function PageSetupDialog({ page, onApply, onClose }: PageSetupDialogProps): ReactElement | null {
  return page && <SetupDialog page={page} onApply={onApply} onClose={onClose} />;
}

function SetupDialog({ page, onApply, onClose }: { page: { name: string; size: PageSize } } & Omit<PageSetupDialogProps, 'page'>) {
  const [setup, setSetup] = useState<PaperSetup>(() => paperSetupOf(page.size));
  const choose = (paper: PaperChoice, orientation: Orientation) =>
    setSetup((s) => (paper === CUSTOM_PAPER.value
      ? { ...resized(s, withOrientation(s, orientation)), paper }
      : { paper, orientation, ...paperSize(paper, orientation) }));
  const footer = (
    <>
      <Button onClick={onClose}>Cancel</Button>
      <Button stance="confirm" onClick={() => { onApply({ width: setup.width, height: setup.height }); onClose(); }}>Apply</Button>
    </>
  );
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={`Page Setup: ${page.name}`} dismissable footer={footer}>
      <PropertyList>
        <PropertyField kind="enum" control="select" label="Size" value={setup.paper} options={PAPERS}
          onChange={(paper) => choose(paper, setup.orientation)} />
        <PropertyField kind="enum" control="select" label="Orientation" value={setup.orientation} options={ORIENTATIONS}
          onChange={(orientation) => choose(setup.paper, orientation)} />
        <PropertyField kind="number" label="Width" value={setup.width} min={1} disabled={setup.paper !== CUSTOM_PAPER.value}
          onChange={(width) => setSetup((s) => resized(s, { width, height: s.height }))} />
        <PropertyField kind="number" label="Height" value={setup.height} min={1} disabled={setup.paper !== CUSTOM_PAPER.value}
          onChange={(height) => setSetup((s) => resized(s, { width: s.width, height }))} />
      </PropertyList>
    </Dialog>
  );
}

/** `s` at `size`, its orientation the one `size` has. */
const resized = (s: PaperSetup, size: PageSize): PaperSetup => ({ ...s, ...size, orientation: orientationOf(size) });
