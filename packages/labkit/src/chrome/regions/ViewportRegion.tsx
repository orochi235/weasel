import { formatShortcut } from '@weasel-js/gestures';
import { Button } from '@weasel-js/ui/components/Button';
import { Icon } from '@weasel-js/ui/components/Icon';
import { useRovingTabIndex } from '@weasel-js/ui/roving-tab-index';
import type { TrialChromeContext, TrialContribution } from '../types';
import { drawnGroups, groupsOf, inRegion } from './groupsOf';

const BUTTON = 'lk-viewport-controls__button';

/** Props for `<ViewportRegion>`. */
export interface ViewportRegionProps {
  contributions: readonly TrialContribution[];
  ctx: TrialChromeContext;
}

/**
 * Controls acting on the view of a trial. Anchored inside the content well
 * rather than in the toolbar, which acts on the trial itself. A group's
 * controls sit together; groups marked `end` come last.
 */
export function ViewportRegion({ contributions, ctx }: ViewportRegionProps) {
  // Only the region's own buttons rove: a rendered control keeps its own focus order and arrow keys.
  const { rootRef, onKeyDown } = useRovingTabIndex<HTMLDivElement>({
    orientation: 'horizontal',
    itemSelector: `.${BUTTON}`,
  });
  // Until a control draws, there is no overlay and no toolbar to announce.
  const drawn = drawnGroups(groupsOf(inRegion(contributions, 'viewport')), ctx).flatMap(
    (g) => g.entries,
  );
  if (drawn.length === 0) return null;
  return (
    <div
      ref={rootRef}
      className="lk-viewport-controls"
      role="toolbar"
      aria-label="View"
      onKeyDown={onKeyDown}
    >
      {drawn.map(({ contribution: c, rendered, body }) => {
        if (rendered || !c.item) {
          return (
            <span key={c.id} className="lk-viewport-controls__item">
              {body}
            </span>
          );
        }
        const { icon, label, shortcut, disabled, disabledReason, pressed, danger, onActivate } =
          c.item;
        return (
          <Button
            key={c.id}
            className={BUTTON}
            variant="ghost"
            iconOnly
            aria-label={label}
            tooltip={shortcut ? undefined : label}
            shortcut={formatShortcut(shortcut)}
            grade={danger ? 'danger' : undefined}
            pressed={pressed}
            disabled={disabled}
            disabledReason={disabledReason}
            onClick={() => onActivate(ctx)}
          >
            <Icon name={icon} size={16} />
          </Button>
        );
      })}
    </div>
  );
}
