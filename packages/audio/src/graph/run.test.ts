import { describe, expect, it } from 'vitest';
import { harness, testNode, type TestNode } from '../testing/graphHarness';

// Each case runs at a zero fade (a suspended context, where every edit lands at once) and with a fade.
const modes = [{ name: 'at a zero fade', running: false }, { name: 'with a fade', running: true }] as const;

/** A source that records the order of its hooks into `log`, under `name`. */
function source(h: ReturnType<typeof harness>, name: string, log: string[]): TestNode {
  const n = testNode(h.ctx, [], true);
  n.start.mockImplementation(() => { log.push(`${name}.start`); });
  n.stop.mockImplementation(() => { log.push(`${name}.stop`); });
  n.dispose.mockImplementation(() => { log.push(`${name}.dispose`); });
  return n;
}

describe.each(modes)('a source whose hooks change the graph, $name', ({ running }) => {
  it('an ended from a stopped start does not clear the restarted source', () => {
    const h = harness({ running });
    const n = testNode(h.ctx, [], true);
    const endeds: (() => void)[] = [];
    n.start.mockImplementation((_when: number, ended: () => void) => { endeds.push(ended); });
    h.graph.add('s', n.def);
    h.graph.start();
    h.graph.stop();
    h.settle();
    h.graph.start();
    endeds[0]();
    h.graph.stop();
    h.settle();
    expect(n.stop).toHaveBeenCalledTimes(2);
    h.graph.start();
    expect(n.start).toHaveBeenCalledTimes(3);
  });

  it('a source removed inside its own start hook is stopped, then disposed, once start returns', () => {
    const h = harness({ running });
    const log: string[] = [];
    const n = source(h, 's', log);
    n.start.mockImplementation(() => { log.push('s.start'); h.graph.remove('s'); });
    h.graph.add('s', n.def);
    h.graph.connect('s', { output: true });
    h.graph.start();
    h.settle();
    expect(log).toEqual(['s.start', 's.stop', 's.dispose']);
  });

  it('a source removed inside a start hook that then throws is disposed and not stopped', () => {
    const h = harness({ running });
    const log: string[] = [];
    const n = source(h, 's', log);
    n.start.mockImplementation(() => { h.graph.remove('s'); throw new Error('boom'); });
    h.graph.add('s', n.def);
    expect(() => h.graph.start()).toThrow('boom');
    h.settle();
    expect(log).toEqual(['s.dispose']);
  });

  it('a source removed by an earlier source\'s start hook is not started', () => {
    const h = harness({ running });
    const log: string[] = [];
    const a = source(h, 'a', log);
    const b = source(h, 'b', log);
    a.start.mockImplementation(() => { log.push('a.start'); h.graph.remove('b'); });
    h.graph.add('a', a.def);
    h.graph.add('b', b.def);
    h.graph.connect('b', { output: true });
    h.graph.start();
    h.settle();
    expect(log).toEqual(['a.start', 'b.dispose']);
  });

  it('a start hook that stops the graph ends the start pass, and every source ends stopped', () => {
    const h = harness({ running });
    const log: string[] = [];
    const a = source(h, 'a', log);
    const b = source(h, 'b', log);
    a.start.mockImplementation(() => { log.push('a.start'); h.graph.stop(); });
    h.graph.add('a', a.def);
    h.graph.add('b', b.def);
    h.graph.start();
    h.settle();
    expect(h.graph.isPlaying()).toBe(false);
    expect(log).toEqual(['a.start', 'a.stop']);
    h.graph.start();
    h.settle();
    expect(log.slice(2)).toEqual(['a.start', 'a.stop']);
  });

  it('a stop hook that starts the graph again leaves every source running', () => {
    const h = harness({ running });
    const log: string[] = [];
    const a = source(h, 'a', log);
    const b = source(h, 'b', log);
    let restart = true;
    a.stop.mockImplementation(() => {
      log.push('a.stop');
      if (restart) {
        restart = false;
        h.graph.start();
      }
    });
    h.graph.add('a', a.def);
    h.graph.add('b', b.def);
    h.graph.start();
    h.graph.stop();
    h.settle();
    expect(h.graph.isPlaying()).toBe(true);
    expect(log).toEqual(['a.start', 'b.start', 'a.stop', 'a.start']);
    h.graph.stop();
    h.settle();
    expect(log.slice(4)).toEqual(['a.stop', 'b.stop']);
  });

  it('a source that ends while a replace fades it out is not stopped again on release', () => {
    const h = harness({ running });
    const log: string[] = [];
    const old = source(h, 'old', log);
    let ended: (() => void) | undefined;
    old.start.mockImplementation((_when: number, e: () => void) => { log.push('old.start'); ended = e; });
    h.graph.add('s', old.def);
    h.graph.connect('s', { output: true });
    h.graph.start();
    // At a zero fade the old def leaves at once; with a fade it is still leaving when it ends.
    if (running) {
      h.graph.replace('s', source(h, 'next', log).def);
      ended!();
    } else {
      ended!();
      h.graph.replace('s', source(h, 'next', log).def);
    }
    h.settle();
    expect(log).toEqual(['old.start', ...(running ? ['next.start'] : []), 'old.dispose', ...(running ? [] : ['next.start'])]);
  });
});
