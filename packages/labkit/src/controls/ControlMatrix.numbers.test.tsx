import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { compact } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlMatrix, type ControlMatrixColumn } from './ControlMatrix';

const column = () => ({
  timeout: f.number(100).range(0, 5000).endless('never').label('Timeout'),
  budget: f.number(0).display(compact()).label('Budget'),
  gap: f.number(0).suffix('px').label('Gap'),
  turn: f
    .number(0)
    .unit({ scale: Math.PI / 180, places: 0, suffix: '°' })
    .label('Turn'),
});
const schema = resolveConfigSchema(f.schema({ a: f.group(column()) }), []);
const columns: ControlMatrixColumn[] = [{ key: 'a', label: 'A' }];

describe('<ControlMatrix> number cells', () => {
  it('show a number as its row would: its infinity word and its display', () => {
    render(
      <ControlMatrix
        schema={schema}
        columns={columns}
        rows={[{ key: 'timeout' }, { key: 'budget' }]}
        config={{ a: { timeout: Infinity, budget: 2_000_000 } }}
        auto={new Set()}
        setConfig={() => {}}
      />,
    );
    expect(screen.getByLabelText('A Timeout', { exact: false })).toHaveTextContent('never');
    expect(screen.getByLabelText('A Budget', { exact: false })).toHaveTextContent('2.00M');
  });

  it("show a number with its suffix or its unit's, as its row's summary does", () => {
    render(
      <ControlMatrix
        schema={schema}
        columns={columns}
        rows={[{ key: 'gap' }, { key: 'turn' }]}
        config={{ a: { gap: 12, turn: Math.PI } }}
        auto={new Set()}
        setConfig={() => {}}
      />,
    );
    expect(screen.getByLabelText('A Gap', { exact: false })).toHaveTextContent('12px');
    expect(screen.getByLabelText('A Turn', { exact: false })).toHaveTextContent('180°');
  });

  it('read a number whole in its tooltip, however narrow its column', async () => {
    render(
      <ControlMatrix
        schema={schema}
        columns={columns}
        rows={[{ key: 'gap' }]}
        config={{ a: { gap: 12345.67 } }}
        auto={new Set()}
        setConfig={() => {}}
      />,
    );
    const cell = screen.getByLabelText('A Gap', { exact: false });
    await userEvent.tab();
    expect(cell).toHaveFocus();
    expect(cell.textContent).toMatch(/^12,?345\.67/);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(cell.textContent ?? '');
  });
});
