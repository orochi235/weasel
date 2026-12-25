import { inertOutside } from '@weasel-js/react';
import { type Claim, createClaims, createPart } from '@weasel-js/registry';

/** One open lightbox, as its document's order knows it. */
export interface OpenLightbox {
  readonly root: HTMLElement;
  /** What it keeps live while it is on top: itself and its layers. Its lift sets this. */
  keep: readonly Element[];
  /** Puts it, the layers above it and its surface scope back over the rest. Its lift sets this. */
  raise: () => void;
  /** Where focus goes when one above it closes and focus has nowhere live to return to. */
  readonly focusTarget: () => HTMLElement | null;
  /** Where focus returns when it closes. */
  returnTo: Element | null;
}

/** The open lightboxes of one document, lowest first. */
export interface LightboxOrder {
  /** Adds `entry` on top, below any already open inside it, and returns its release. */
  open(entry: OpenLightbox): { release(): void };
  /** The one on top: it hears Escape, takes focus, and decides what is inert. */
  top(): OpenLightbox | undefined;
  /** Every open one, lowest first. */
  all(): readonly OpenLightbox[];
  /** The ones above `entry`, lowest first. */
  above(entry: OpenLightbox): readonly OpenLightbox[];
  /** Applies the top one's inert set, after its `keep` changes. */
  settle(): void;
}

function createOrder(): LightboxOrder {
  const claims = createClaims<OpenLightbox>();
  const handles = new Map<OpenLightbox, Claim<OpenLightbox>>();
  let applied: { entry: OpenLightbox; keep: readonly Element[]; release: () => void } | null = null;
  const settle = (): void => {
    const top = claims.current();
    if (applied && top ? applied.entry === top && applied.keep === top.keep : !applied && !top)
      return;
    // Mark the new set before freeing the old, so what both hold never flickers live.
    const next = top ? { entry: top, keep: top.keep, release: inertOutside(top.keep) } : null;
    applied?.release();
    applied = next;
  };
  return {
    open(entry) {
      handles.set(entry, claims.claim(entry));
      // A lightbox ranks above one whose root holds it, however their effects ran.
      for (const other of claims.all()) {
        if (other !== entry && entry.root.contains(other.root)) handles.get(other)?.raise();
      }
      settle();
      return {
        release() {
          handles.get(entry)?.release();
          handles.delete(entry);
          settle();
        },
      };
    },
    top: () => claims.current(),
    all: () => claims.all(),
    above(entry) {
      const all = claims.all();
      const at = all.indexOf(entry);
      return at < 0 ? [] : all.slice(at + 1);
    },
    settle,
  };
}

/** The order of open lightboxes in each document. A lightbox in a frame is its own document's. */
export const openOrderOf = createPart((_doc: Document) => createOrder());
