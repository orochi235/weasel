import { Badge } from '@weasel-js/ui/components/Badge';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { Callout, CalloutTrigger } from '@weasel-js/ui/components/Callout';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { Powerline } from '@weasel-js/ui/components/Powerline';
import { Pressable } from '@weasel-js/ui/components/Pressable';
import { createToastQueue, ToastRegion } from '@weasel-js/ui/components/Toast';
import { Focusable, Tooltip, TooltipTrigger } from '@weasel-js/ui/components/Tooltip';
import { useMemo, useState } from 'react';
import { Cell } from './Cell';
import { Section } from './Section';

/** A demo queue whose region sits in a box of its own: in the viewport's corner it would cover the host app's region,
 *  or another specimen's. */
function ToastCell() {
  const toasts = useMemo(() => createToastQueue(), []);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <Cell label="Toast">
      <div className="lk-specimen__row">
        <Button
          onClick={() =>
            // One id, so a second press replaces the toast rather than queueing a copy behind it; sticky, so it
            // stays up as a preview of the theme.
            toasts.add('success', 'Saved', {
              id: 'saved',
              description: 'All changes stored.',
              ttlMs: null,
            })
          }
        >
          Toast
        </Button>
      </div>
      <div ref={setBox} className="lk-specimen__floating-host">
        {/* The app's own region keeps the refused-command toasts. */}
        {box && (
          <ToastRegion
            queue={toasts}
            placement="bottom-right"
            refusals={false}
            portalContainer={box}
          />
        )}
      </div>
    </Cell>
  );
}

export function OverlaysAndFeedback() {
  const [dialogOpen, setDialogOpen] = useState(false);
  return (
    <Section title="Overlays & feedback">
      <Cell label="Tooltip, Callout, Dialog">
        <div className="lk-specimen__row">
          <TooltipTrigger>
            <Focusable>
              <button type="button">Hover me</button>
            </Focusable>
            <Tooltip placement="bottom">Duplicates the selected layer</Tooltip>
          </TooltipTrigger>
          <CalloutTrigger>
            <Pressable>
              <button type="button">Callout</button>
            </Pressable>
            <Callout grade="info" title="Info">
              Neutral guidance.
            </Callout>
          </CalloutTrigger>
          <Button onClick={() => setDialogOpen(true)}>Dialog</Button>
          <Dialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            title="Preferences"
            footer={
              <Button stance="confirm" onClick={() => setDialogOpen(false)}>
                OK
              </Button>
            }
          >
            <p>Dialog body.</p>
          </Dialog>
        </div>
      </Cell>
      <ToastCell />
      <Cell label="Powerline">
        <Powerline variant="solid" size="sm">
          <Badge emphasis="high" endCap="chevron">
            main
          </Badge>
          <Badge grade="info" endCap="slant">
            ✓ 12
          </Badge>
          <Badge emphasis="low">~/proj</Badge>
        </Powerline>
      </Cell>
      <Cell label="Status bar">
        <Bar framed="status" label="Editor status">
          <Bar.Readout>tool: select</Bar.Readout>
          <Bar.Readout>sel: 3</Bar.Readout>
          <Bar.Spacer />
          <Bar.Readout muted>0.7.0</Bar.Readout>
        </Bar>
      </Cell>
    </Section>
  );
}
