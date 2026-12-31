import { useRef, type ReactNode, type Ref } from 'react';
import { type AppearanceProps, useAppearance } from '../appearance';
import { Button, CLOSE_BUTTON_PROPS } from '../Button';
import { DisclosureMark } from '../Disclosure';
import { type CollapseProps, useCollapse } from '../Properties/lists/collapse';
import { inertWhen } from '../../inertWhen';
import { useFoldEase, type EaseFold } from './foldEase';
import s from './SidebarPanel.module.css';
import { holdScope, type HoldProps } from '../Disabled';

/** Props for {@link SidebarPanel}. */
export interface SidebarPanelProps extends AppearanceProps, Omit<CollapseProps, 'twisty'>, HoldProps {
  /** Title rendered in the panel's header row. */
  title?: ReactNode;
  /**
   * The fold button's accessible name. Unset, it is named by the title's content, or "Contents" for an empty title.
   * A title drawn as an icon alone needs it, since an element's text can't be read before it renders.
   */
  'aria-label'?: string;
  /**
   * Optional close handler — when provided, the header gains a close
   * button on the trailing edge. Caller flips its "hidden" state and
   * conditionally unmounts the panel from the parent.
   */
  onHide?(): void;
  /** Controls drawn in the header row at its trailing edge, before the close button. */
  actions?: ReactNode;
  /**
   * Controls for the panel itself rather than its contents — undock, pop out —
   * drawn after `actions` and before the close button.
   */
  trailing?: ReactNode;
  /**
   * Take the height the panel's flex container leaves, and hand it to the
   * body, so a body that scrolls itself gets a bounded box. Folded, the panel
   * is as tall as its header.
   */
  fill?: boolean;
  /**
   * Eases each fold instead of making it at once: called with the panel's openness as an animator's target and the end
   * it goes to, it starts the animation. The body is clipped to its height times the openness, cannot be reached from
   * the moment it starts to fold, and is unmounted once folded.
   *
   * ```tsx
   * <SidebarPanel title="Layers" defaultCollapsed easeFold={(fold) => animator.tween({ ...fold, ms: 200 })}>…</SidebarPanel>
   * ```
   *
   * A reader who asked for less motion gets the fold at once. Given or not for the panel's whole life: taking it away
   * or adding it mounts the body again.
   */
  easeFold?: EaseFold;
  /** The header row, for a container that measures it or drags by it. */
  headerRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
  className?: string;
  /** Classes added to the header row, the title, and the body. The panel's own
   *  look sits in `:where()`, so a class here outranks it. */
  headerClassName?: string;
  titleClassName?: string;
  bodyClassName?: string;
}

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/**
 * Generic collapsible panel section for sidebars. It folds as `PropertyGroup`
 * does: `collapsed` and `onCollapsedChange` held by the caller (driven from app
 * prefs, so the Preferences modal and the fold mark toggle the same map), or
 * `defaultCollapsed` held by the panel. Folded, the body is unmounted; `easeFold` runs the fold on an animator.
 *
 * Pair with `<Sidebar>` for the docked column layout.
 */
export function SidebarPanel(props: SidebarPanelProps) {
  const { title, onHide, actions, trailing, fill, easeFold, headerRef, children } = props;
  const fold = useCollapse(props);
  const collapsed = fold.folded;
  const root = useRef<HTMLDivElement | null>(null);
  const clip = useRef<HTMLDivElement | null>(null);
  const easing = useFoldEase(collapsed, easeFold, root, clip);
  const appearance = useAppearance(props);
  const titleBox = cx(s.titleBox, props.titleClassName);
  const header = title !== undefined || fold.folds || actions !== undefined || trailing !== undefined
    || onHide !== undefined || headerRef !== undefined;
  const body = (
    <div id={fold.body.id} className={cx(s.body, props.bodyClassName)}>
      {holdScope(props, children)}
    </div>
  );
  return (
    <div
      ref={root}
      className={cx(s.panel, collapsed && !easing && s.collapsed, props.className)}
      data-fill={fill && (!collapsed || easing) ? '' : undefined}
      data-folding={easing ? '' : undefined}
      {...appearance}
    >
      {header && (
        <div className={cx(s.titleRow, props.headerClassName)} ref={headerRef}>
          {fold.folds ? (
            <button
              type="button"
              className={cx(s.titleButton, titleBox)}
              {...fold.control}
              // The body is unmounted while folded, or on its way there, so there is nothing to name.
              aria-controls={collapsed ? undefined : fold.body.id}
              aria-label={props['aria-label']
                ?? (title == null || title === false || (typeof title === 'string' && title.trim() === '') ? 'Contents' : undefined)}
            >
              <DisclosureMark open={!collapsed} />
              {title !== undefined && <span className={s.title}>{title}</span>}
            </button>
          ) : title !== undefined ? (
            <span className={cx(s.title, titleBox)}>{title}</span>
          ) : null}
          {actions !== undefined && <div className={s.actions}>{holdScope(props, actions)}</div>}
          {trailing !== undefined && <div className={s.trailing}>{trailing}</div>}
          {onHide !== undefined && (
            <Button {...CLOSE_BUTTON_PROPS}
              className={s.hideButton}
              aria-label="Hide panel"
              tooltip="Hide panel"
              onClick={onHide}
            />
          )}
        </div>
      )}
      {(!collapsed || easing) && (easeFold ? (
        <div className={s.fold} ref={(el) => { clip.current = el; inertWhen(collapsed)(el); }}>{body}</div>
      ) : body)}
    </div>
  );
}
