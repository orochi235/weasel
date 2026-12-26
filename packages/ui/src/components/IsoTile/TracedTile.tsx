import { type ReactElement, type ReactNode, useLayoutEffect, useRef } from 'react';
import { IsoTile, type TileItem } from './IsoTile';
import type { IsoBox } from './isoGeometry';
import type { TileTrace, TileTraceSource } from './tileTrace';
import { usableText } from './usableText';

/** A chart's tile for `item`, claiming its key on `trace` while hovered or focused. */
export function TracedTile({ item, trace, traced, onPick, children, ...box }: IsoBox & {
  item: TileItem;
  trace: TileTrace;
  /** The key the chart shows traced. */
  traced: string | null;
  onPick?: (key: string) => void;
  children?: ReactNode;
}): ReactElement {
  const { key, tone, title } = item;
  const held = useRef<{ [source in TileTraceSource]?: () => void }>({});
  useLayoutEffect(() => {
    const claims = held.current;
    if (claims.focus) claims.focus = trace.claim('focus', key);
    if (claims.hover) claims.hover = trace.claim('hover', key);
    return () => {
      claims.focus?.();
      claims.hover?.();
    };
  }, [trace, key]);
  const claim = (source: TileTraceSource) => () => {
    const last = held.current[source];
    held.current[source] = trace.claim(source, key);
    last?.();
  };
  const release = (source: TileTraceSource) => () => {
    held.current[source]?.();
    held.current[source] = undefined;
  };
  return (
    <IsoTile {...box} tone={tone} title={title} name={usableText(title) ?? key} traced={key === traced}
      onPointerEnter={claim('hover')} onPointerLeave={release('hover')}
      onFocus={claim('focus')} onBlur={release('focus')}
      onClick={onPick ? () => onPick(key) : undefined}>
      {children}
    </IsoTile>
  );
}
