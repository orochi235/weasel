/** Reading the gradients a text holds in the document's space (`SvgTextNode.held`). */
import type { Paint } from '@weasel-js/core';
import { documentPaintThrough } from '../geometry/paintThroughMatrix';
import { mapTextPaints, someTextPaint } from '../geometry/textPaints';
import { gradientAt, gradientsHeld, type GradientTable } from '../paint/readGradients';
import type { Matrix, SvgTextNode } from '../types';

const HELD = Symbol('held text gradient');
type MappedPaint = Paint & { [HELD]?: Matrix; units?: string };

class HeldTextTable extends Map<string, Paint> {
  constructor(private readonly table: GradientTable) { super(); }

  override get(id: string): Paint | undefined {
    const { paint, held } = gradientAt(this.table, id) ?? {};
    return paint && held ? ({ ...paint, [HELD]: held } as MappedPaint) : paint;
  }

  settle(node: SvgTextNode, onWarn: (message: string) => void): void {
    let held: Matrix | undefined;
    someTextPaint(node, (paint) => ((held = (paint as MappedPaint)[HELD]) !== undefined));
    if (!held) return;
    const frame = held;
    Object.assign(node, mapTextPaints(node, (paint) => {
      const marked = paint as MappedPaint;
      const map = marked[HELD];
      if (!map) {
        return marked.units === 'world' ? { ...paint, units: 'local' } as Paint : paint;
      }
      const { [HELD]: _map, ...clean } = marked;
      if (frame.every((v, i) => v === map[i])) return { ...clean, units: 'world' } as Paint;
      return { ...documentPaintThrough(clean as Paint, map, onWarn), units: 'local' } as Paint;
    }), { held: frame });
  }
}

/** The table used while reading one text, and the final placement of the paints the text retained. */
export function heldTextTable(table: GradientTable, onWarn: (message: string) => void): { gradients: GradientTable; settle: (node: SvgTextNode) => void } {
  if (!gradientsHeld(table)) return { gradients: table, settle: () => {} };
  const own = new HeldTextTable(table);
  return { gradients: own, settle: (node) => own.settle(node, onWarn) };
}
