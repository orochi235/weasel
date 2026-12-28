/** Reading the gradients a text holds in the document's space (`SvgTextNode.held`). */
import type { Paint } from '@weasel-js/core';
import { documentPaintThrough } from '../geometry/paintThroughMatrix';
import { mapTextPaints } from '../geometry/textPaints';
import { gradientsHeld, heldMapOf, type GradientTable } from '../paint/readGradients';
import type { Matrix, SvgTextNode } from '../types';

type Units = { units?: string };
const withUnits = (p: Paint, units: string | undefined): Paint => {
  const { units: _u, ...rest } = p as Paint & Units;
  return (units === undefined ? rest : { ...rest, units }) as Paint;
};

/** A table as one text reads it. A gradient held under the first map the text names is given as it is, with no `units`
 *  to tell it by until {@link HeldTextTable.settle}; one held under another is placed in the element's coordinates. */
class HeldTextTable extends Map<string, Paint> {
  private held: Matrix | undefined;
  constructor(private readonly table: GradientTable) { super(); }

  override get(id: string): Paint | undefined {
    const paint = this.table.get(id);
    const map = paint && heldMapOf(this.table, id);
    if (!paint || !map) return paint;
    this.held ??= map;
    return this.held.every((v, i) => v === map[i]) ? withUnits(paint, undefined) : documentPaintThrough(paint, map);
  }

  /** Say on `node`, read through this table, which of its paints are the document's and which the element's. */
  settle(node: SvgTextNode): void {
    if (!this.held) return;
    Object.assign(node, mapTextPaints(node, (p) => {
      if (!('stops' in p) && !('units' in p)) return p;
      return (p as Units).units === undefined ? withUnits(p, 'world') : (p as Units).units === 'world' ? withUnits(p, 'local') : p;
    }), { held: this.held });
  }
}

/** `table` for one text to read its paints from, and what puts the held ones on the node read. */
export function heldTextTable(table: GradientTable): { gradients: GradientTable; settle: (node: SvgTextNode) => void } {
  if (!gradientsHeld(table)) return { gradients: table, settle: () => {} };
  const own = new HeldTextTable(table);
  return { gradients: own, settle: (node) => own.settle(node) };
}
