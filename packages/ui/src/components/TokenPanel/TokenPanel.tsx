import { type CSSProperties, memo, useCallback, useMemo, useState } from 'react';
import { Focusable } from '../Tooltip/Focusable';
import { DisclosureRow } from '../Disclosure';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { Unheld } from '../Disabled/Disabled';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';
import { Tooltip, TooltipTrigger } from '../Tooltip';
import { type Item, type ItemKind, itemsOf, resetTokens, rowRuns } from './items';
import { familyStepName, Reset, shortName, stepLabels, tipOf } from './parts';
import { Scale } from './Scale';
import type { ScaleDragCallbacks } from './useScaleEdits';
import { TokenControl } from './TokenControl';
import { groupMark, useStillSections } from './useStillSections';
import s from './TokenPanel.module.css';
import {
  type OnTokenChange as OnChange,
  TOKEN_CATEGORIES,
  type TokenCategory,
  type TokenChange,
  type TokenEntry,
  type TokenScale,
  tokenCategory,
} from './tokenTypes';

/** Props for `<TokenPanel>`. Disabled or read-only, by its own props or a scope, every control in it is held, and
 *  nothing reaches `onChange` or `onScaleChange`; sections still fold, and a swatch still picks the step it shows. */
export interface TokenPanelProps extends HoldProps {
  tokens: readonly TokenEntry[];
  /** The names of the tokens to draw, as a filter leaves them; every token when absent. A group's rule and its reset
   *  still cover the steps left out. */
  shown?: ReadonlySet<string>;
  /** An edit's new values, each null to drop that token's override, to apply together as one step. Keep it stable: rows re-render only when it or their token changes. */
  onChange: OnChange;
  /** Sections held closed, by category. Omit to let the panel keep that state itself. */
  collapsed?: Readonly<Partial<Record<TokenCategory, boolean>>>;
  onCollapsedChange?: (category: TokenCategory, collapsed: boolean) => void;
  /** Groups generated from a base, by group name. Such a group edits its base and rule above its steps. */
  scales?: Readonly<Record<string, TokenScale>>;
  /** A scale's new base or rule. The panel does not regenerate the steps; the consumer does, through `onChange`. */
  onScaleChange?: (group: string, scale: TokenScale) => void;
  /**
   * A step's value to preview while a scale's slider is dragged or stepped by a key. That edit commits once at its end,
   * through `onScaleChange` or `onChange`; an abandoned one previews its start again and calls `onCancel`. Without
   * `onInput` the slider draws a step's drag itself. See "Edit callbacks" in `docs/conventions.md`.
   */
  onInput?: OnChange;
  /** A scale's rule to preview while its slider is dragged, as `onInput` is for a step. Each is told of its own part of a
   *  drag, and without this one the slider draws a rule's drag itself. When the rule is back where the drag began, on a
   *  cancel or a drag back to its start, `steps` holds each generated step's state from the drag's start (its override,
   *  or null for none), to apply with the rule in the same preview: a host that regenerates steps as overrides puts
   *  them back this way. */
  onScaleInput?: (group: string, scale: TokenScale, steps?: readonly TokenChange[]) => void;
  /** A scale slider's edit ended with nothing to keep, after its previews are put back. */
  onCancel?: () => void;
  /** Files a token under a section. Defaults to `tokenCategory`. */
  categorize?: (token: TokenEntry) => TokenCategory;
  /** The fewest colors, or sizes, sharing a group that draw as one row of swatches or one slider of steps. Default 3.
   *  A group named in `scales` draws as a scale whatever its size. */
  familySize?: number;
  /** Left off every name the panel draws, so `--wzl-` does not repeat down the rail. The full name is in each tooltip. */
  namePrefix?: string;
  className?: string;
}

const TokenRow = memo(
  function TokenRow({
    token,
    label,
    lead,
    leadHidden,
    onChange,
  }: {
    token: TokenEntry;
    label: string;
    /** The group a run of rows shares, drawn before the label; hidden but kept on every row after the first. */
    lead?: string;
    leadHidden?: boolean;
    onChange: OnChange;
  }) {
    const set = useCallback((value: string) => onChange([{ name: token.name, value }]), [onChange, token.name]);
    return (
      <div
        className={s.row}
        role="group"
        {...groupMark(token.group)}
        aria-label={token.name}
        data-overridden={token.overridden ? '' : undefined}
        data-unset={token.value === '' ? '' : undefined}
      >
        <span className={s.name} title={tipOf(token)}>
          {lead ? (
            <span className={s.lead} aria-hidden={leadHidden || undefined} data-hidden={leadHidden ? '' : undefined}>
              {lead}
            </span>
          ) : null}
          {label}
        </span>
        <div className={s.edit}>
          <TokenControl token={token} set={set} />
        </div>
        {token.overridden ? <Reset name={token.name} onPress={() => onChange([{ name: token.name, value: null }])} /> : null}
      </div>
    );
  },
  // Consumers rebuild their entries each render; a row only has to redraw when what it shows changed.
  (a, b) =>
    a.onChange === b.onChange &&
    a.label === b.label &&
    a.lead === b.lead &&
    a.leadHidden === b.leadHidden &&
    a.token.name === b.token.name &&
    a.token.group === b.token.group &&
    a.token.type === b.token.type &&
    a.token.value === b.token.value &&
    a.token.overridden === b.token.overridden &&
    a.token.description === b.token.description,
);

function Family({
  group,
  tokens,
  panelTokens,
  prefix,
  picked,
  onPick,
  onChange,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  /** The group's tokens across the panel, drawn or not. */
  panelTokens: readonly TokenEntry[];
  prefix: string;
  /** The swatch picked, which its section keeps so a fold does not forget it. */
  picked: string | null;
  onPick: (name: string | null) => void;
  onChange: OnChange;
}) {
  const labels = useMemo(() => stepLabels(tokens.map((t) => shortName(t.name, prefix))), [tokens, prefix]);
  const at = tokens.findIndex((t) => t.name === picked);
  const token = tokens[at] ?? null;
  const overridden = resetTokens('family', tokens, panelTokens);
  return (
    <div className={s.family} role="group" aria-label={group} {...groupMark(group)}>
      <span className={s.name} title={group}>
        {shortName(group, prefix)}
      </span>
      <div className={s.strip}>
        {tokens.map((t) => (
          <TooltipTrigger key={t.name} delay={0}>
            <Focusable>
              <button
                type="button"
                className={s.swatch}
                style={{ '--token-color': t.value } as CSSProperties}
                aria-label={t.name}
                aria-pressed={t.name === picked}
                data-overridden={t.overridden ? '' : undefined}
                onClick={() => onPick(picked === t.name ? null : t.name)}
              />
            </Focusable>
            <Tooltip>
              <span className={s.tip}>
                <span>{t.name}</span>
                <code>{t.value}</code>
              </span>
            </Tooltip>
          </TooltipTrigger>
        ))}
      </div>
      {overridden.length > 0 ? (
        <Reset name={group} onPress={() => onChange(overridden.map(({ name }) => ({ name, value: null })))} />
      ) : null}
      {token ? (
        <TokenRow token={token} label={familyStepName(shortName(group, prefix), shortName(token.name, prefix), labels[at] ?? '')} onChange={onChange} />
      ) : null}
    </div>
  );
}

/** `picked` less each swatch whose family `items` no longer draws, or no longer draws it in: the same map where none goes. */
function livePicks(picked: ReadonlyMap<string, string>, items: readonly Item[]): ReadonlyMap<string, string> {
  const live = new Map<string, string>();
  for (const item of items) {
    if (item.kind !== 'family') continue;
    const name = picked.get(item.group);
    if (name !== undefined && item.tokens.some((t) => t.name === name)) live.set(item.group, name);
  }
  return live.size === picked.size ? picked : live;
}

function Section({
  id,
  title,
  open,
  onToggle,
  tokens,
  familySize,
  scales,
  kept,
  byGroup,
  prefix,
  onChange,
  onScaleChange,
  drag,
}: {
  id: TokenCategory;
  title: string;
  prefix: string;
  open: boolean;
  onToggle: () => void;
  tokens: readonly TokenEntry[];
  familySize: number;
  scales?: Readonly<Record<string, TokenScale>>;
  /** What the group being edited stays drawn in; see `itemsOf`. */
  kept?: ReadonlyMap<string, ItemKind>;
  /** Every token in the panel, by group, for a group other sections hold some of too. */
  byGroup: ReadonlyMap<string, readonly TokenEntry[]>;
  onChange: OnChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
  drag: ScaleDragCallbacks;
}) {
  const items = useMemo(() => itemsOf(tokens, familySize, scales, kept), [tokens, familySize, scales, kept]);
  const runs = useMemo(() => rowRuns(items, prefix), [items, prefix]);
  const [picked, setPicked] = useState<ReadonlyMap<string, string>>(new Map());
  // Kept across folds, but only for families still drawn, so a family that comes back under a reused name opens closed.
  const live = livePicks(picked, items);
  if (live !== picked) setPicked(live);
  const pick = useCallback((group: string, name: string | null) => {
    setPicked((was) => {
      const next = new Map(was);
      if (name === null) next.delete(group);
      else next.set(group, name);
      return next;
    });
  }, []);
  return (
    <section className={s.section} aria-label={title} data-token-category={id} data-spy-section={id}>
      {/* The panel's hold keeps its values, not its layout: a held panel still folds. */}
      <Unheld>
        <DisclosureRow className={s.sectionHead} open={open} onOpenChange={onToggle} label={title}>
          <span aria-hidden="true">{title}</span>
        </DisclosureRow>
      </Unheld>
      {open ? (
        <div className={s.sectionBody}>
          {items.map((item) =>
            item.kind === 'row' ? (
              <TokenRow
                key={item.token.name}
                token={item.token}
                label={runs.get(item.token.name)?.step ?? shortName(item.token.name, prefix)}
                lead={runs.get(item.token.name)?.group}
                leadHidden={runs.get(item.token.name)?.leadShown === false}
                onChange={onChange}
              />
            ) : item.kind === 'scale' ? (
              <Scale
                key={`scale:${item.group}`}
                group={item.group}
                tokens={item.tokens}
                panelTokens={byGroup.get(item.group) ?? item.tokens}
                generator={item.generator}
                prefix={prefix}
                onChange={onChange}
                onScaleChange={onScaleChange}
                drag={drag}
              />
            ) : (
              <Family
                key={`family:${item.group}`}
                group={item.group}
                tokens={item.tokens}
                panelTokens={byGroup.get(item.group) ?? item.tokens}
                prefix={prefix}
                picked={picked.get(item.group) ?? null}
                onPick={(name) => pick(item.group, name)}
                onChange={onChange}
              />
            ),
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * Edits a set of design tokens by type, a token to a line with the names on a
 * rail: collapsible sections by category, a
 * color group drawn as one row of swatches sized to fit, a group of sizes drawn
 * as one slider with a thumb per step — with its base and rule above it when
 * `scales` says how it is generated — and a control for each
 * type — a number with its unit for dimensions and durations, the nine weights
 * for a font weight, a curve beside a `cubic-bezier()`, a swatch beside a color,
 * and text for everything else.
 */
export function TokenPanel(props: TokenPanelProps) {
  return holdScope(props, <HeldTokenPanel {...props} />);
}

function HeldTokenPanel({
  tokens,
  shown,
  onChange,
  collapsed,
  onCollapsedChange,
  scales,
  onScaleChange,
  onInput,
  onScaleInput,
  onCancel,
  categorize = tokenCategory,
  familySize = 3,
  namePrefix = '',
  className,
}: TokenPanelProps) {
  const [ownCollapsed, setOwnCollapsed] = useState<Partial<Record<TokenCategory, boolean>>>({});
  const closed = collapsed ?? ownCollapsed;
  const drawn = useMemo(() => (shown ? tokens.filter((token) => shown.has(token.name)) : tokens), [tokens, shown]);
  const { sections, kinds, panel } = useStillSections({ tokens: drawn, categorize, familySize, scales });
  const byGroup = useMemo(() => {
    const groups = new Map<string, TokenEntry[]>();
    for (const token of tokens) {
      const group = groups.get(token.group);
      if (group) group.push(token);
      else groups.set(token.group, [token]);
    }
    return groups;
  }, [tokens]);
  const access = useControlAccess();
  const held = access.state !== 'enabled';
  const edits = useHeldCallbacks(access)({ onChange, onScaleChange });
  // Not stopped by a hold: a slider held mid-drag still puts its previews back.
  const drag = useMemo<ScaleDragCallbacks>(() => ({ onInput, onScaleInput, onCancel }), [onInput, onScaleInput, onCancel]);

  return (
    <div {...panel} className={[s.panel, className].filter(Boolean).join(' ')} data-held={held ? access.state : undefined}>
      {TOKEN_CATEGORIES.map(({ id, title }) => {
        const inSection = sections.get(id);
        if (!inSection) return null;
        const open = !closed[id];
        return (
          <Section
            key={id}
            id={id}
            title={title}
            open={open}
            onToggle={() => {
              if (collapsed === undefined) setOwnCollapsed((prev) => ({ ...prev, [id]: open }));
              onCollapsedChange?.(id, open);
            }}
            tokens={inSection}
            familySize={familySize}
            scales={scales}
            kept={kinds}
            byGroup={byGroup}
            prefix={namePrefix}
            onChange={edits.onChange}
            onScaleChange={edits.onScaleChange}
            drag={drag}
          />
        );
      })}
    </div>
  );
}
