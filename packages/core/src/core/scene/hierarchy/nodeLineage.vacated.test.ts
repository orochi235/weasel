import { expect, it } from 'vitest';
import { createHistory, type Op } from '@weasel-js/history';
import { heldNodeIds } from '../undo/historyFacade';
import { createNodeLineage } from './nodeLineage';
import { asNodeId } from '../types';
import type { NodeId } from '@weasel-js/routing';

it('releases vacated IDs evicted from a capped history but detects reuse of a held ID', () => {
  const nodes = new Map<NodeId, object>();
  const lineage = createNodeLineage(nodes);
  const kept = asNodeId('kept');
  const held = new Set<string>([kept]);
  const remove = (id: NodeId) => {
    nodes.delete(id);
    lineage.unrecorded([{ id }], () => held);
  };
  nodes.set(kept, {});
  lineage.made(kept, undefined);
  remove(kept);
  for (let i = 0; i < 400; i++) {
    const id = asNodeId(String(i));
    nodes.set(id, {});
    lineage.made(id, undefined);
    held.add(id);
    if (i >= 3) held.delete(String(i - 3));
    remove(id);
  }
  expect(lineage.vacatedSize()).toBeLessThan(70);
  nodes.set(kept, {});
  lineage.made(kept, undefined);
  expect(lineage.mixed()).toBe(true);
});

it('counts a branch, suspended journals, journal redo, and pending batch ops as held', () => {
  const history = createHistory({}, { branching: true, historyLimit: 3 });
  const add = (id: string): Op => ({
    name: 'kit:add', args: { id }, apply() {}, invert: () => add(id),
  });
  history.recordEntry([add('branch')], 'Branch');
  history.undo();
  history.recordEntry([add('current')], 'Current');
  const journal = history.beginJournal({ label: 'Outer' });
  journal.recordEntry([add('journal')], 'Journal');
  const nested = journal.beginJournal({ label: 'Inner' });
  nested.recordEntry([add('journal-redo')], 'Journal redo');
  nested.undo();
  nested.suspend();
  journal.suspend();
  expect(heldNodeIds(history, [add('batch')])).toEqual(new Set(['branch', 'current', 'journal', 'journal-redo', 'batch']));
});
