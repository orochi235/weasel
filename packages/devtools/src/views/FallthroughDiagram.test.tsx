import { afterEach, describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { DispatchRecord } from '@weasel-js/core/routing';
import { FallthroughDiagram } from './FallthroughDiagram';
import { gestureRouteSegments } from './GestureRoute';
import * as fixtures from './FallthroughDiagram.fixtures';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

const records: [string, DispatchRecord][] = Object.entries(fixtures);

const band = (name: string) => screen.getByRole('region', { name });
const rankedRows = (container: HTMLElement) => [...container.querySelectorAll('tr[data-walk]')];

describe('FallthroughDiagram fixtures', () => {
  it.each(records)('every route in %s parses', (_, record) => {
    for (const c of record.matched) for (const r of c.routes) expect(() => gestureRouteSegments(r)).not.toThrow();
  });

  it.each(records)('%s renders', (_, record) => {
    const { container } = renderWithIcons(<FallthroughDiagram record={record} />);
    expect(container.firstElementChild?.getAttribute('data-outcome')).toBe(record.outcome);
  });
});

describe('FallthroughDiagram', () => {
  it('marks the fired row, and only that row', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    const rows = rankedRows(container);
    expect(rows).toHaveLength(3);
    const winners = rows.filter((r) => r.hasAttribute('data-winner'));
    expect(winners).toHaveLength(1);
    expect(winners[0]!.textContent).toContain('leavePathEdit');
    expect(rows[0]!.textContent).toContain('declined: not-applicable');
    expect(rows[2]!.textContent).toContain('not asked');
  });

  it('marks every row a broadcast hover would fire, none of them as the current one', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.broadcastHover} />);
    const winners = rankedRows(container).filter((r) => r.hasAttribute('data-winner'));
    expect(winners.map((r) => r.querySelector('code')?.textContent)).toEqual(['snap.guides', 'hover.highlight']);
    expect(container.querySelector('[aria-current]')).toBeNull();
  });

  it('numbers ranked rows from 1 and prints the specificity tuple', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    const cells = rankedRows(container).map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent));
    expect(cells.map((c) => c[0])).toEqual(['1', '2', '3']);
    expect(cells[0]).toContain('0 0 1 1');
    expect(cells[1]).toContain('any(editingAnchors:true, mode:path-edit)');
  });

  it('numbers a keymap pass and the fallback pass after it each from 1, under headings of their own', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.cascadingKeymap} />);
    const numbers = (name: string) => within(band(name)).getAllByRole('row').slice(1).map((r) => r.querySelector('td')?.textContent);
    expect(numbers('Ranked in the keymap')).toEqual(['1']);
    expect(numbers('Ranked outside the keymap')).toEqual(['1']);
    expect(within(band('Ranked outside the keymap')).getByText('first')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Ranked' })).toBeNull();
  });

  it.each([
    [false, true, ['keymap'], fixtures.emptyKeymapPass],
    [true, false, ['outside'], fixtures.emptyOutsidePass],
    [false, false, ['keymap', 'outside'], fixtures.emptyKeymapAndOutsidePasses],
  ] as const)('keeps both passes when keymap eligibility is %s and outside eligibility is %s', (keymap, outside, dropped, record) => {
    expect(record.passes).toEqual(['keymap', 'outside']);
    expect(record.dropped.map((candidate) => candidate.pass)).toEqual(dropped);
    renderWithIcons(<FallthroughDiagram record={record} />);
    for (const [hasRows, heading] of [[keymap, 'Ranked in the keymap'], [outside, 'Ranked outside the keymap']] as const) {
      const stage = within(band(heading));
      if (hasRows) expect(stage.getAllByRole('row')).toHaveLength(2);
      else expect(stage.getByText('nothing survived the filters')).toBeTruthy();
    }
  });

  it('says the walk was skipped, not that the filters dropped everything, when a gesture in flight took the input', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.takenInFlight} />);
    expect(within(band('Ranked')).getByText('not walked: a gesture in flight took the input')).toBeTruthy();
    expect(screen.queryByText('nothing survived the filters')).toBeNull();
  });

  it('says the keymap settled an input it matched nothing on, not that nothing matched', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.closedKeymap} />);
    expect(fixtures.closedKeymap).toMatchObject({ matched: [], outcome: 'handled' });
    expect(screen.getByText('not walked: the open keymap settled the input')).toBeTruthy();
    expect(screen.queryByText('Nothing matched this input.')).toBeNull();
  });

  it('says an action that ran and passed was passed on, naming no gesture handle', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.passedOn} />);
    expect(container.querySelector('td[data-walk="empty-handle"]')?.textContent).toBe('passed on');
  });

  it('labels each row with the step that placed it', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    const text = rankedRows(container).map((r) => r.textContent ?? '');
    expect(text[0]).toContain('first');
    expect(text[1]).toContain('specificity · phase');
    expect(text[2]).toContain('context');

    const drag = renderWithIcons(<FallthroughDiagram record={fixtures.bareDragSelect} />);
    const dragText = rankedRows(drag.container).map((r) => r.textContent ?? '');
    expect(dragText[1]).toContain('tier');
    expect(dragText[1]).toContain('duplicate');
    expect(dragText[2]).toContain('specificity · target');
  });

  it('says when a filter dropped nothing', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    expect(band('Claim').getAttribute('data-filter')).toBe('claim');
    expect(within(band('Claim')).getByText('dropped nothing')).toBeTruthy();
    expect(within(band('Eligibility')).getByText('dropped nothing')).toBeTruthy();
  });

  it('names what the claim dropped and whose claim it was', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.claimDropped} />);
    const claim = band('Claim');
    const rows = within(claim).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.querySelector('td')?.textContent)).toEqual(['move', 'viewport.dragPan']);
    for (const r of rows) expect(r.textContent).toContain('barred by the exclusive claim of diagram-ports');
    expect(within(band('Eligibility')).getByText('dropped nothing')).toBeTruthy();
  });

  it('names the rule an ineligible binding failed', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.predictedHover} />);
    const elig = band('Eligibility');
    expect(elig.getAttribute('data-filter')).toBe('ineligible');
    expect(elig.textContent).toContain('move');
    expect(elig.textContent).toContain('capability:selection.transform does not hold');
  });

  it('marks a predicted record and its would-fire winner', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.predictedHover} />);
    expect(screen.getByText('predicted')).toBeTruthy();
    const winner = container.querySelector('tr[data-winner]');
    expect(winner?.getAttribute('data-walk')).toBe('would-fire');
    expect(winner?.textContent).toContain('would fire');
  });

  it('gives every term in the input list a name', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.predictedHover} />);
    for (const dd of container.querySelectorAll('dd')) {
      expect(dd.previousElementSibling?.tagName).toBe('DT');
    }
  });

  it('explains the specificity tuple in its column header, leaving the cell its own text', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    const ranked = band('Ranked');
    expect(within(ranked).getByRole('columnheader', { name: /Specificity.*target, modifiers, phase, exact/ })).toBeTruthy();
    expect(container.querySelector('td[aria-label]')).toBeNull();
  });

  it('draws every route of a candidate', () => {
    const routes = ['[*:*] keyDown(Delete)', '[*:*] keyDown(Backspace)'];
    const record = { ...fixtures.escapeInPathEdit, matched: [{ ...fixtures.escapeInPathEdit.matched[0]!, routes }] };
    renderWithIcons(<FallthroughDiagram record={record} />);
    for (const route of routes) expect(within(band('Matched')).getAllByLabelText(route)).toHaveLength(1);
  });

  it('shows the owning tool or contribution, or "action" for an action binding', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.bareDragSelect} />);
    const matched = screen.getByRole('region', { name: 'Matched' });
    const tools = within(matched).getAllByRole('row').slice(1).map((r) => r.querySelectorAll('td')[1]?.textContent);
    expect(tools).toEqual(['select', 'selection.areaSelect', 'viewport.dragPanBinding']);
  });

  it('names the owner of each ranked row, so the winning contribution of a shared action shows', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.bareDragSelect} />);
    const owners = rankedRows(container).map((r) => [r.querySelectorAll('td')[2]?.textContent, r.getAttribute('data-walk')]);
    expect(owners).toEqual([['select', 'fired'], ['selection.areaSelect', 'duplicate'], ['viewport.dragPanBinding', 'not-asked']]);
  });

  it('names the owner of each dropped row', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.claimDropped} />);
    const owners = within(band('Claim')).getAllByRole('row').slice(1).map((r) => r.querySelectorAll('td')[1]?.textContent);
    expect(owners).toEqual(['selection.move', 'viewport.dragPanBinding']);
    expect(within(band('Claim')).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Action', 'Owner', 'Route', 'Why']);
  });

  it('puts every stage in the tab order, so the keyboard can scroll one that overflows', () => {
    renderWithIcons(<FallthroughDiagram record={fixtures.escapeInPathEdit} />);
    for (const name of ['Matched', 'Claim', 'Eligibility', 'Ranked']) expect(band(name)).toHaveAttribute('tabindex', '0');
  });

  it('draws one line when nothing matched', () => {
    const { container } = renderWithIcons(<FallthroughDiagram record={fixtures.nothingMatched} />);
    expect(screen.getByText('Nothing matched this input.')).toBeTruthy();
    expect(screen.queryByRole('region')).toBeNull();
    expect(container.querySelector('[data-key=" "]')?.textContent).toBe('Space');
  });
});

describe('FallthroughDiagram routes', () => {
  it('says so in the Route cell of a binding whose spec has no route form, rather than leaving it blank', () => {
    const record = fixtures.escapeInPathEdit;
    const noRoute: DispatchRecord = {
      ...record,
      matched: record.matched.map((c) => ({ ...c, routes: [] })),
      ranked: record.ranked.map((r) => ({ ...r, candidate: { ...r.candidate, routes: [] } })),
    };
    renderWithIcons(<FallthroughDiagram record={noRoute} />);
    const matched = within(band('Matched'));
    expect(matched.getAllByText('no route form')).toHaveLength(record.matched.length);
  });
});

describe('FallthroughDiagram input line', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  const held = (modifiers: Partial<DispatchRecord['input']['modifiers']>): DispatchRecord => ({
    ...fixtures.nothingMatched,
    input: { ...fixtures.nothingMatched.input, modifiers: { alt: false, ctrl: false, meta: false, shift: false, ...modifiers } },
  });

  it("draws held modifiers in a route's order, the platform's mod key first", () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    renderWithIcons(<FallthroughDiagram record={held({ meta: true, shift: true })} />);
    const text = screen.getByLabelText('Input').textContent!;
    expect(text.indexOf('⌘')).toBeGreaterThan(-1);
    expect(text.indexOf('⌘')).toBeLessThan(text.indexOf('⇧'));
  });

  it('names Ctrl as the mod key off an Apple platform', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Linux x86_64');
    renderWithIcons(<FallthroughDiagram record={held({ ctrl: true, shift: true })} />);
    const text = screen.getByLabelText('Input').textContent!;
    expect(text.indexOf('Ctrl')).toBeGreaterThan(-1);
    expect(text.indexOf('Ctrl')).toBeLessThan(text.indexOf('⇧'));
  });
});
