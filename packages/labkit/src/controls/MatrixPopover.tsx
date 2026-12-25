import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { Button } from '@weasel-js/ui/components/Button';
import { useControlAccess } from '@weasel-js/ui/components/Disabled';
import { Popover } from '@weasel-js/ui/components/Popover';
import { PropertyList } from '@weasel-js/ui/components/Properties';
import { useOverlayMark } from '@weasel-js/ui/portal-host';
import type { ReactNode, RefObject } from 'react';
import { Dialog as RACDialog } from 'react-aria-components';
import { AUTO } from '../config/auto';
import { configValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';
import { isRowEnabled } from '../config/visible';
import { isReadoutLeaf } from './fields';
import { clearable } from './MatrixCell';
import { MatrixEditor, type OpenCell } from './MatrixEditor';

/** What {@link MatrixPopover} draws from. */
interface MatrixPopoverProps {
  open: OpenCell | null;
  close: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  /** `useOverlayPortal`'s `provide`, so the popover lands in the themed container. */
  provide: (overlay: ReactNode) => ReactNode;
  schema: ResolvedConfig;
  over?: PrefGroup | PrefSection;
  config: Record<string, unknown>;
  auto: ReadonlySet<string>;
  setConfig: (path: string, value: unknown) => void;
  /** Cells inherit from the first column, so a pinned one can be handed back. */
  inherit: boolean;
  inheritHint: (open: OpenCell) => string;
}

/** The popover a `ControlMatrix` cell opens: the cell's control, and what clears or unpins it. */
export function MatrixPopover({ open, triggerRef, provide, ...rest }: MatrixPopoverProps) {
  const overlayMark = useOverlayMark();
  return provide(
    <Popover
      triggerRef={triggerRef}
      open={open !== null}
      onOpenChange={(next) => {
        if (!next) rest.close();
      }}
      placement="bottom"
      className="lk-control-matrix__popover"
      {...overlayMark}
    >
      {open ? <MatrixDialog open={open} {...rest} /> : null}
    </Popover>,
  );
}

/** The open popover's content: the editor, then Clear and Inherit, each refused while the cell's conditions fail. */
function MatrixDialog({
  open,
  close,
  schema,
  over,
  config,
  auto,
  setConfig,
  inherit,
  inheritHint,
}: Omit<MatrixPopoverProps, 'open' | 'triggerRef' | 'provide'> & { open: OpenCell }) {
  const disabled = !isRowEnabled(schema, open.path, config, over);
  // Clear and Inherit write the cell, so a read-only cell, or a scope holding the matrix, refuses them too.
  const locked =
    useControlAccess({ disabled, readOnly: isReadoutLeaf(open.cell.leaf) }).state !== 'enabled';
  return (
    <RACDialog
      className="lk-control-matrix__editor"
      aria-label={`${open.column.title ?? open.column.label} ${open.label}`}
    >
      <PropertyList pack="one-up">
        <MatrixEditor
          open={open}
          schema={schema}
          over={over}
          config={config}
          setConfig={setConfig}
          close={close}
          disabled={disabled}
        />
      </PropertyList>
      {clearable(open.cell.leaf) ? (
        <div className="lk-control-matrix__editor-actions">
          <Button
            size="sm"
            variant="ghost"
            disabled={locked || !configValueAt(config, open.cell.at) || auto.has(open.cell.at)}
            onClick={() => setConfig(open.cell.at, null)}
          >
            Clear
          </Button>
        </div>
      ) : null}
      {!inherit || open.first || !open.cell.own ? null : (
        <div className="lk-control-matrix__editor-actions">
          <Button
            size="sm"
            variant="ghost"
            disabled={locked || auto.has(open.path)}
            tooltip={`Inherit ${inheritHint(open)}`}
            onClick={() => setConfig(open.path, AUTO)}
          >
            Inherit
          </Button>
        </div>
      )}
    </RACDialog>
  );
}
