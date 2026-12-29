import { useInsertionEffect, useRef, useState } from 'react';
import { hexAlpha, withAlpha01 } from '@weasel-js/paint';
import { readHex8 } from './readHex8';

interface ColorDraftProps {
  value?: string;
  mixed: boolean;
  unset: boolean;
  alpha: boolean;
  onInput?: (color: string) => void;
  onCancel?: () => void;
}

function readColor({ value, mixed, unset }: ColorDraftProps) {
  const parsed = value === undefined ? null : readHex8(value);
  const blank = unset || value === undefined;
  const placeholder = mixed || blank || parsed === null;
  const identity = mixed ? 'mixed' : blank ? 'unset' : parsed ?? `unreadable:${value}`;
  const hex = parsed ?? '#000000ff';
  return { blank, placeholder, identity, rgb: hex.slice(0, 7), opacity: hexAlpha(hex) };
}

export function useColorDraft(props: ColorDraftProps) {
  const { blank, placeholder, identity, rgb, opacity } = readColor(props);
  const [owner, setOwner] = useState({ identity, revision: 0 });
  const replaced = owner.identity !== identity;
  const pickOwner = owner.revision + Number(replaced && placeholder);
  if (replaced) setOwner({ identity, revision: pickOwner });
  // Child controls cancel in layout effects, using the old pick's callbacks when its owner changed.
  const activeOwner = useRef(pickOwner);
  useInsertionEffect(() => { activeOwner.current = pickOwner; });

  const [pick, setPick] = useState<{ rgb: string; over: string } | null>(null);
  const [alpha, setAlpha] = useState<{ value: number; over: string } | null>(null);
  const overRgb = placeholder ? identity : rgb;
  const overAlpha = placeholder ? identity : identity.slice(7);
  if (pick !== null && pick.over !== overRgb) setPick(null);
  if (alpha !== null && alpha.over !== overAlpha) setAlpha(null);
  const picked = pick?.over === overRgb ? pick.rgb : null;
  const alphaDraft = alpha?.over === overAlpha ? alpha.value : null;
  const visibleRgb = picked ?? rgb;
  const visibleAlpha = alphaDraft ?? opacity;
  const alphaLocked = placeholder && picked === null;

  const compose = (color: string, a01: number): string =>
    props.alpha || a01 < 1 ? withAlpha01(color, a01) : color;

  const start = useRef<{ value: string | undefined; owner: number } | null>(null);
  const pickBegan = useRef<boolean | null>(null);
  const pickRgb = (color: string): string => {
    pickBegan.current ??= props.mixed || blank;
    return pickBegan.current && alphaDraft === null ? color : compose(color, visibleAlpha);
  };
  const canPreview = (): boolean => start.current === null || start.current.owner === activeOwner.current;
  const preview = (next: string): void => {
    start.current ??= { value: props.mixed || blank ? undefined : props.value, owner: pickOwner };
    const from = start.current.value;
    props.onInput?.(from !== undefined && readHex8(from) === readHex8(next) ? from : next);
  };
  const settle = (): void => { start.current = null; };
  const cancel = (): void => {
    const from = canPreview() ? start.current?.value : undefined;
    settle();
    if (from !== undefined && readHex8(from) === null) props.onInput?.(from);
    props.onCancel?.();
  };

  return {
    blank, placeholder, picked, visibleRgb, visibleAlpha, alphaLocked, pickOwner,
    previewPick(color: string) {
      if (!canPreview()) return;
      setPick({ rgb: color, over: overRgb });
      preview(pickRgb(color));
    },
    previewAlpha(value: number) {
      if (!canPreview()) return;
      setAlpha({ value, over: overAlpha });
      preview(compose(visibleRgb, value));
    },
    commitPick(color: string) {
      const next = pickRgb(color);
      pickBegan.current = null;
      settle();
      setPick(null);
      setAlpha(null);
      return next;
    },
    commitAlpha(value: number) {
      settle();
      setAlpha(null);
      setPick(null);
      return compose(visibleRgb, value);
    },
    cancelPick() {
      pickBegan.current = null;
      setPick(null);
      cancel();
    },
    cancelAlpha() {
      setAlpha(null);
      cancel();
    },
  };
}
