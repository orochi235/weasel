import { createEmitter, createPart } from '@weasel-js/registry';
import { contentBoxOf } from '@weasel-js/routing';
import { type CSSProperties, type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { labZoomAt } from '../../canvas/camera';
import type { WorldFrame } from '../../canvas/worldSpec';
import type { ViewTransform2D } from '../../instrument/types';
import type { LoupeRenderArgs } from '../lite/types';
import { lensAimIn, mirrorTransform } from './lensAim';
import type { LensSource, LensSourceRequest } from './lensSource';

/** A Live source whose content is React, rendered into each lens slot by a `<RenderSourcePortals>` the host mounts. */
export interface RenderSource<C> extends Extract<LensSource<C>, { produces: 'dom' }> {
  /** The slots attached now, each with its latest request. */
  cells(): ReadonlyMap<HTMLElement, LensSourceRequest<C>>;
  /** What one slot shows for its request. */
  content(request: LensSourceRequest<C>): ReactNode;
  /** Bumped on every attach, update, detach and {@link refresh}; what the portals re-render on. */
  version(): number;
  /** Re-renders every slot, for content that read something other than its request, a camera say, that changed. */
  refresh(): void;
}

/** A Live source drawing `content(request)` into each lens slot, inside the React tree `<RenderSourcePortals>` is
 *  mounted in, so the content reads that tree's contexts. */
export function createRenderSource<C>(
  content: (request: LensSourceRequest<C>) => ReactNode,
): RenderSource<C> {
  const cells = new Map<HTMLElement, LensSourceRequest<C>>();
  // The attachment holding each slot: a handle detached, or replaced by a later attach, no longer writes it.
  const owners = new Map<HTMLElement, object>();
  const changes = createEmitter();
  let version = 0;
  const bump = () => {
    version++;
    changes.emit();
  };
  return {
    kind: 'live',
    produces: 'dom',
    label: () => 'Live',
    status: () => true,
    subscribe: (fn) => changes.subscribe(fn),
    attach(slot, request) {
      const mine = {};
      owners.set(slot, mine);
      cells.set(slot, request);
      bump();
      return {
        update: (next) => {
          if (owners.get(slot) !== mine) return;
          cells.set(slot, next);
          bump();
        },
        detach: () => {
          if (owners.get(slot) !== mine) return;
          owners.delete(slot);
          cells.delete(slot);
          bump();
        },
      };
    },
    cells: () => cells,
    content,
    version: () => version,
    refresh: bump,
  };
}

let nextSlotKey = 0;

/** A key of `slot`'s own for its portal, the same for as long as it lives: a Split lens's two slots share a lens id. */
const slotKeyOf = createPart((_slot: HTMLElement): string => `slot-${nextSlotKey++}`);

/** Mounted once by whatever owns a render source, inside the tree whose contexts its content needs: portals each
 *  attached slot's content into that slot. */
export function RenderSourcePortals<C>({ source }: { source: RenderSource<C> }) {
  useSyncExternalStore(source.subscribe, source.version, source.version);
  return (
    <>
      {[...source.cells()].map(([slot, r]) =>
        createPortal(source.content(r), slot, slotKeyOf(slot)),
      )}
    </>
  );
}

/** What {@link domLensContent} redraws: the host the content is laid out in, its camera, and the content itself. */
export interface DomLensOptions {
  /** The element the content fills, which the lens's copy of it reproduces. */
  host: () => HTMLElement | null;
  /** The host's own camera, read at each render. */
  view: () => ViewTransform2D;
  frame?: () => WorldFrame | undefined;
  render: (args: LoupeRenderArgs) => ReactNode;
}

/**
 * A render source's content for DOM a host draws through a camera: `render` again at the host's camera zoomed by the
 * lens's factor about the reticle, on a stage the host's size, slid so the reticle sits in the middle of the lens. A
 * camera zooms both axes alike, so where they are drawn at different scales the stage is stretched down by the rest.
 */
export function domLensContent<C>({
  host,
  view,
  frame,
  render,
}: DomLensOptions): (request: LensSourceRequest<C>) => ReactNode {
  return (request) => {
    const el = host();
    if (!el) return null;
    const box = contentBoxOf(el);
    const { aim, factor, mirrored } = lensAimIn(el, request);
    const stretch = factor.y / factor.x;
    const slide = `translate(${request.size.width / 2 - aim.x}px, ${request.size.height / 2 - aim.y * stretch}px)`;
    // The stage scales about its own corner, so a mirrored one is first moved over by the lens it is mirrored in.
    const { width: w, height: h } = request.size;
    const flip = mirrorTransform(mirrored);
    const over = flip && `translate(${mirrored.x ? w : 0}px, ${mirrored.y ? h : 0}px) ${flip} `;
    const size = { width: box.width, height: box.height };
    const style: CSSProperties = {
      width: `${size.width}px`,
      height: `${size.height}px`,
      transform: `${over}${slide}${stretch === 1 ? '' : ` scale(1, ${stretch})`}`,
    };
    return (
      <div className="lk-loupe__stage" style={style}>
        {render({
          view: labZoomAt(view(), factor.x, aim, { frame: frame?.() }),
          factor: factor.x,
          mode: 'vector',
          size,
        })}
      </div>
    );
  };
}
