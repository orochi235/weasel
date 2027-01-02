/** A stable role installs once per host, and moves when the host's API or dep registry is replaced. */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { DepRegistryProvider, Yoke, useOptionalDepRegistry, useYoke } from '@weasel-js/routing/react';
import { useContributionRoles } from './useContributionRoles';
import type { ToolsApi } from '../../tools/overlayBinding';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { SurfaceContribution } from '../extension/surfaceContribution';

function fakeApi(name: string): CanvasExtensionApi {
  return { name, registerLayer: vi.fn(() => vi.fn()), requestRedraw: vi.fn() } as unknown as CanvasExtensionApi;
}

function toolsOf(ambient: readonly SurfaceContribution[]): ToolsApi {
  return { registry: {}, ambient } as unknown as ToolsApi;
}

/** Records every live installation as `role@host`, so a duplicate or a leak shows in the list. */
function recorder() {
  const live: string[] = [];
  const hostOf = new WeakMap<object, string>();
  let regs = 0;
  const label = (o: object | null) => {
    if (!o) return 'none';
    if (!hostOf.has(o)) hostOf.set(o, (o as { name?: string }).name ?? `reg${++regs}`);
    return hostOf.get(o)!;
  };
  const track = (tag: string) => {
    live.push(tag);
    return vi.fn(() => { live.splice(live.indexOf(tag), 1); });
  };
  return { live, label, track };
}

function Roles({ entries, api }: { entries: readonly SurfaceContribution[]; api: CanvasExtensionApi | null }) {
  useContributionRoles(toolsOf(entries), api, 'off');
  return null;
}

describe('contribution roles rebind to their host', () => {
  it('keeps dependency precedence equal to a fresh mount after ordered updates', () => {
    const entry = (id: string, value: number) => ({ id, deps: { probe: () => value } } as unknown as SurfaceContribution);
    const a = entry('a', 1);
    const b = entry('b', 2);
    const rebuilt = entry('a', 3);
    const c = entry('c', 4);
    const tree = (entries: readonly SurfaceContribution[], key: number, read: (value: unknown) => void) => {
      function Probe() {
        const registry = useOptionalDepRegistry()!;
        read(() => registry.get('probe' as never));
        return null;
      }
      return <DepRegistryProvider key={key}><Roles entries={entries} api={null} /><Probe /></DepRegistryProvider>;
    };
    let current: unknown;
    let fresh: unknown;
    const view = render(tree([a, b], 0, (read) => { current = read; }));
    const reference = render(tree([], 0, (read) => { fresh = read; }));
    const orders = [[rebuilt, b], [b, rebuilt], [b, c, rebuilt], [b, c], [c, b], []];
    const actual = orders.map((order, index) => {
      view.rerender(tree(order, 0, (read) => { current = read; }));
      reference.rerender(tree(order, index + 1, (read) => { fresh = read; }));
      return [(current as () => unknown)(), (fresh as () => unknown)()];
    });
    expect(actual).toEqual(actual.map(([, expected]) => [expected, expected]));
  });

  it('attaches a stable attach once per API, and moves it when the API changes or goes null', () => {
    const rec = recorder();
    const attach = vi.fn((api: CanvasExtensionApi) => rec.track(`attach@${rec.label(api)}`));
    const entry = { id: 'f', attach } as unknown as SurfaceContribution;
    const a = fakeApi('A');
    const b = fakeApi('B');

    const view = render(<Roles entries={[entry]} api={null} />);
    expect(rec.live).toEqual([]);
    view.rerender(<Roles entries={[entry]} api={a} />);
    view.rerender(<Roles entries={[{ ...entry }]} api={a} />);
    expect(attach).toHaveBeenCalledTimes(1);
    expect(rec.live).toEqual(['attach@A']);

    view.rerender(<Roles entries={[entry]} api={b} />);
    expect(rec.live).toEqual(['attach@B']);
    view.rerender(<Roles entries={[entry]} api={null} />);
    expect(rec.live).toEqual([]);
    view.rerender(<Roles entries={[entry]} api={a} />);
    expect(rec.live).toEqual(['attach@A']);
    view.unmount();
    expect(rec.live).toEqual([]);
    expect(attach).toHaveBeenCalledTimes(3);
  });

  it('moves deps, watch and attach to a replacement dep registry', () => {
    const rec = recorder();
    const reads: unknown[] = [];
    const attach = vi.fn((api: CanvasExtensionApi, deps: { get(n: string): unknown }) => {
      reads.push(deps.get('probe' as never));
      return rec.track(`attach@${rec.label(api)}`);
    });
    const watch = vi.fn(() => rec.track('watch'));
    const deps = { probe: () => 1 } as never;
    const entry = { id: 'f', deps, watch, attach } as unknown as SurfaceContribution;
    const api = fakeApi('A');

    function Host({ generation }: { generation: number }) {
      return <DepRegistryProvider key={generation}><Roles entries={[entry]} api={api} /></DepRegistryProvider>;
    }
    const view = render(<Host generation={0} />);
    expect(rec.live.sort()).toEqual(['attach@A', 'watch']);
    expect(reads).toEqual([1]);
    view.rerender(<Host generation={1} />);
    expect(rec.live.sort()).toEqual(['attach@A', 'watch']);
    expect(reads).toEqual([1, 1]);
    expect(watch).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(rec.live).toEqual([]);
  });

  it('moves roles when one mounted provider hands the hook a different registry', () => {
    const rec = recorder();
    const attach = vi.fn((api: CanvasExtensionApi) => rec.track(`attach@${rec.label(api)}`));
    const watch = vi.fn(() => rec.track('watch'));
    const deps = { probe: () => 1 } as never;
    const entry = { id: 'f', watch, attach, deps } as unknown as SurfaceContribution;
    const api = fakeApi('A');
    const seen = new Set<unknown>();
    function Probe() {
      seen.add(useOptionalDepRegistry());
      return null;
    }
    // The `<Yoke>` stays mounted and only its value changes, so nothing below remounts.
    function Host({ second }: { second: boolean }) {
      const one = useYoke();
      const two = useYoke();
      return <Yoke value={second ? two : one}><Probe /><Roles entries={[entry]} api={api} /></Yoke>;
    }
    const view = render(<Host second={false} />);
    expect(rec.live.sort()).toEqual(['attach@A', 'watch']);
    view.rerender(<Host second />);
    expect(seen.size).toBe(2);
    expect(rec.live.sort()).toEqual(['attach@A', 'watch']);
    expect(attach).toHaveBeenCalledTimes(2);
    expect(watch).toHaveBeenCalledTimes(2);
    expect([...seen].map((r) => (r as { get(n: string): unknown }).get('probe'))).toEqual([undefined, 1]);
    view.unmount();
    expect(rec.live).toEqual([]);
  });

  it('leaves one installation under StrictMode, and none after unmount', () => {
    const rec = recorder();
    const attach = vi.fn((api: CanvasExtensionApi) => rec.track(`attach@${rec.label(api)}`));
    const watch = vi.fn(() => rec.track('watch'));
    const entry = { id: 'f', attach, watch, deps: {} } as unknown as SurfaceContribution;
    const a = fakeApi('A');
    const b = fakeApi('B');
    const tree = (api: CanvasExtensionApi) => (
      <StrictMode><DepRegistryProvider><Roles entries={[entry]} api={api} /></DepRegistryProvider></StrictMode>
    );
    const view = render(tree(a));
    expect(rec.live.sort()).toEqual(['attach@A', 'watch']);
    view.rerender(tree(b));
    expect(rec.live.sort()).toEqual(['attach@B', 'watch']);
    view.unmount();
    expect(rec.live).toEqual([]);
  });
});

it('installs shared callbacks once for each entry and role', () => {
  const releases = [vi.fn(), vi.fn(), vi.fn()];
  let next = 0;
  const subscribe = vi.fn(() => releases[next++]!);
  const a = { id: 'a', watch: subscribe, attach: subscribe, eligibility: { always: true } } satisfies SurfaceContribution;
  const b = { id: 'b', attach: subscribe, eligibility: a.eligibility };
  const api = fakeApi('A');
  const tree = (entries: readonly SurfaceContribution[]) => (
    <DepRegistryProvider><Roles entries={entries} api={api} /></DepRegistryProvider>
  );
  const view = render(tree([a, b]));
  expect(subscribe).toHaveBeenCalledTimes(3);
  view.rerender(tree([{ ...a }]));
  expect(subscribe).toHaveBeenCalledTimes(3);
  expect(releases.map((release) => release.mock.calls.length)).toEqual([0, 0, 1]);
  view.unmount();
  expect(releases.map((release) => release.mock.calls.length)).toEqual([1, 1, 1]);
});
