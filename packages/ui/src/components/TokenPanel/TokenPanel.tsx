import { type CSSProperties, memo, useCallback, useMemo, useState } from 'react';
import { getOwn } from '@weasel-js/registry';
import { Focusable } from '../Tooltip/Focusable';
import { DisclosureRow } from '../Disclosure';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { Unheld } from '../Disabled/Disabled';
import { Tooltip, TooltipTrigger } from '../Tooltip';
import { itemsOf, rowRuns } from './items';
import { familyStepName, Reset, shortName, stepLabels, tipOf } from './parts';
import { Scale } from './Scale';
import type { ScaleDragCallbacks } from './useScaleEdits';
import { TokenControl } from './TokenControl';
import s from './TokenPanel.module.css';
import {
  type OnTokenChange as OnChange,
  TOKEN_CATEGORIES,
  type TokenCategory,
  type TokenEntry,
  type TokenScale,
  tokenCategory,
} from './tokenTypes';

/** Props for `<TokenPanel>`. Disabled or read-only, by its own props or a scope, every control in it is held, and
 *  nothing reaches `onChange` or `onScaleChange`; sections still fold, and a swatch still picks the step it shows. */
export interface TokenPanelProps extends HoldProps {
  tokens: readonly TokenEntry[];
  /** A token's new value, or null to drop its override. Keep it stable: rows re-render only when it or their token changes. */
  onChange: OnChange;
  /** Sections held closed, by category. Omit to let the panel keep that state itself. */
  collapsed?: Readonly<Partial<Record<TokenCategory, boolean>>>;
  onCollapsedChange?: (category: TokenCategory, collapsed: boolean) => void;
  /** Groups generated from a base, by group name. Such a group edits its base and rule above its steps. */
  scales?: Readonly<Record<string, TokenScale>>;
  /** A scale's new base or rule. The panel does not regenerate the steps; the consumer does, through `onChange`. */
  onScaleChange?: (group: string, scale: TokenScale) => void;
  /**
   * A step's value to preview while a scale's slider is dragged or stepped by a key. Given, that edit previews through
   * `onInput` and `onScaleInput` and commits once at its end, through `onScaleChange` and then `onChange` for each step
   * it left changed; an abandoned one previews its start again and calls `onCancel`. Without it, the slider writes
   * through `onChange` and `onScaleChange` as it goes. See "Edit callbacks" in `docs/conventions.md`.
   */
  onInput?: OnChange;
  /** A scale's rule to preview while its slider is dragged, as `onInput` is for a step. */
  onScaleInput?: (group: string, scale: TokenScale) => void;
  /** A scale slider's edit abandoned, by Escape or a lost pointer, after its previews are put back. */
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
    const set = useCallback((value: string) => onChange(token.name, value), [onChange, token.name]);
    return (
      <div
        className={s.row}
        role="group"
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
        {token.overridden ? <Reset name={token.name} onPress={() => onChange(token.name, null)} /> : null}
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
    a.token.type === b.token.type &&
    a.token.value === b.token.value &&
    a.token.overridden === b.token.overridden &&
    a.token.description === b.token.description,
);

function Family({
  group,
  tokens,
  prefix,
  picked,
  onPick,
  onChange,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  prefix: string;
  /** The swatch picked, which its section keeps so a fold does not forget it. */
  picked: string | null;
  onPick: (name: string | null) => void;
  onChange: OnChange;
}) {
  const labels = useMemo(() => stepLabels(tokens.map((t) => shortName(t.name, prefix))), [tokens, prefix]);
  const at = tokens.findIndex((t) => t.name === picked);
  const token = tokens[at] ?? null;
  const overridden = tokens.filter((t) => t.overridden);
  return (
    <div className={s.family} role="group" aria-label={group}>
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
        <Reset
          name={group}
          onPress={() => {
            for (const t of overridden) onChange(t.name, null);
          }}
        />
      ) : null}
      {token ? (
        <TokenRow token={token} label={familyStepName(shortName(group, prefix), shortName(token.name, prefix), labels[at] ?? '')} onChange={onChange} />
      ) : null}
    </div>
  );
}

function Section({
  id,
  title,
  open,
  onToggle,
  tokens,
  familySize,
  scales,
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
  /** Every token in the panel, by group, for a scale whose steps other sections hold too. */
  byGroup: ReadonlyMap<string, readonly TokenEntry[]>;
  onChange: OnChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
  drag: ScaleDragCallbacks;
}) {
  const items = useMemo(() => itemsOf(tokens, familySize, scales), [tokens, familySize, scales]);
  const runs = useMemo(() => rowRuns(items, prefix), [items, prefix]);
  const [picked, setPicked] = useState<ReadonlyMap<string, string>>(new Map());
  const pick = useCallback((group: string, name: string | null) => {
    setPicked((was) => {
      const next = new Map(was);
      if (name === null) next.delete(group);
      else next.set(group, name);
      return next;
    });
  }, []);
  return (
    <section className={s.section} aria-label={title} data-token-category={id}>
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
                panelTokens={byGroup.get(item.group)}
                generator={scales && getOwn(scales, item.group)}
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
  const byCategory = useMemo(() => {
    const sections = new Map<TokenCategory, TokenEntry[]>();
    for (const token of tokens) {
      const category = categorize(token);
      const section = sections.get(category);
      if (section) section.push(token);
      else sections.set(category, [token]);
    }
    return sections;
  }, [tokens, categorize]);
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
  const change = useCallback<OnChange>((name, value) => { if (!held) onChange(name, value); }, [held, onChange]);
  const scaleChange = useMemo(
    () => onScaleChange && ((group: string, scale: TokenScale) => { if (!held) onScaleChange(group, scale); }),
    [held, onScaleChange],
  );
  const drag = useMemo<ScaleDragCallbacks>(
    () => ({
      onInput: onInput && ((name, value) => { if (!held) onInput(name, value); }),
      onScaleInput: onScaleInput && ((group, scale) => { if (!held) onScaleInput(group, scale); }),
      onCancel: onCancel && (() => { if (!held) onCancel(); }),
    }),
    [held, onInput, onScaleInput, onCancel],
  );

  return (
    <div className={[s.panel, className].filter(Boolean).join(' ')} data-held={held ? access.state : undefined}>
      {TOKEN_CATEGORIES.map(({ id, title }) => {
        const inSection = byCategory.get(id);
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
            byGroup={byGroup}
            prefix={namePrefix}
            onChange={change}
            onScaleChange={scaleChange}
            drag={drag}
          />
        );
      })}
    </div>
  );
}
