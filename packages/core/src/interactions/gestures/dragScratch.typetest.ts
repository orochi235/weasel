// Checked by the typecheck, never run: a drag hook asks for `initScratch` exactly where `{}` is not the scratch it names.
import { useDragGesture, useDragRadial, useDragRect } from '@weasel-js/core';

interface Trace { points: number[] }
interface Loose { hits?: number }

export function useNeedsInit(): void {
  // @ts-expect-error `{}` has no points
  useDragGesture<Trace>({ onMove: (ctx) => { ctx.scratch.points.push(1); } });
  // @ts-expect-error `{}` has no points
  useDragRect<Trace>({ onMove: (ctx) => { ctx.scratch.points.push(1); } });
  // @ts-expect-error `{}` has no points
  useDragRadial<Trace>({ onMove: (ctx) => { ctx.scratch.points.push(1); } });
  // @ts-expect-error nor may the options be left out
  useDragGesture<Trace>();
  // @ts-expect-error nor may the options be left out
  useDragRect<Trace>();
  // @ts-expect-error nor may the options be left out
  useDragRadial<Trace>();
  // @ts-expect-error an initializer that may be missing is no initializer
  useDragGesture<Trace>({ initScratch: undefined });
}

export function useHasInit(): void {
  const initScratch = (): Trace => ({ points: [] });
  useDragGesture<Trace>({ initScratch });
  useDragRect<Trace>({ initScratch });
  useDragRadial<Trace>({ initScratch });
  // The scratch type is read off the initializer.
  useDragGesture({ initScratch, onMove: (ctx) => { ctx.scratch.points.push(1); } });
  useDragRect({ initScratch, onMove: (ctx) => { ctx.scratch.points.push(1); } });
  useDragRadial({ initScratch, onMove: (ctx) => { ctx.scratch.points.push(1); } });
}

export function useNeedsNone(): void {
  useDragGesture();
  useDragRect();
  useDragRadial();
  useDragGesture({ onMove: (ctx) => { void ctx.current.worldX; } });
  useDragRect({ onMove: (ctx) => { void ctx.bounds.width; } });
  useDragRadial({ onMove: (ctx) => { void ctx.radius; } });
  useDragGesture<Loose>({ onMove: (ctx) => { ctx.scratch.hits = 1; } });
  useDragRect<Loose>({ onMove: (ctx) => { ctx.scratch.hits = 1; } });
  useDragRadial<Loose>({ onMove: (ctx) => { ctx.scratch.hits = 1; } });
  useDragGesture<Loose>();
  useDragRect<Record<string, unknown>>({ onMove: (ctx) => { ctx.scratch.hits = 1; } });
  useDragRadial<Record<string, unknown>>();
}
