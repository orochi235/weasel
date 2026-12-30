import type { LensSampler, LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import { delegateRequest, type RoutedDelegate } from './routedSpace';

/** One lens cell: its slot, its latest request, the source it was handed to, and that source's handle. */
interface RoutedCell<C> {
  slot: HTMLElement;
  request: LensSourceRequest<C>;
  chosen: RoutedDelegate<C> | null;
  handle: LensSourceHandle<C> | null;
  placing: boolean;
  pending: boolean;
}

function takeHandle<C>(cell: RoutedCell<C>): LensSourceHandle<C> | null {
  const handle = cell.handle;
  cell.handle = null;
  cell.chosen = null;
  return handle;
}

export function reportDelegateError(error: unknown): void {
  console.error('weasel: a lens source threw', error);
}

function detachDelegate<C>(handle: LensSourceHandle<C> | null): void {
  try {
    handle?.detach();
  } catch (error) {
    reportDelegateError(error);
  }
}

function detachCell<C>(cell: RoutedCell<C>): void {
  detachDelegate(takeHandle(cell));
}

export function createRoutedCells<C>(
  choose: (slot: HTMLElement, at: LensSampler) => RoutedDelegate<C> | null,
  changedCells: () => void,
  movedCell: () => void,
) {
  const cells = new Set<RoutedCell<C>>();
  const cellOf = (lensId: string) => {
    for (const cell of cells) if (cell.request.lensId === lensId) return cell;
    return null;
  };
  const resolveAt = <T extends LensSampler>(at: T, slot = cellOf(at.lensId)?.slot): T => ({
    ...at,
    doc: slot?.ownerDocument ?? at.doc ?? document,
  });

  const place = (cell: RoutedCell<C>, isolate = false): boolean => {
    if (cell.placing) {
      cell.pending = true;
      return false;
    }
    cell.placing = true;
    let changed = false;
    let sent: LensSourceRequest<C> | undefined;
    try {
      do {
        cell.pending = false;
        const current = cell.request;
        const request = resolveAt(current, cell.slot);
        const next = choose(cell.slot, request);
        if (!cells.has(cell)) break;
        const mapped = delegateRequest(request, next?.space ?? null);
        if (next?.source === cell.chosen?.source) {
          changed ||= next?.space?.doc !== cell.chosen?.space?.doc;
          cell.chosen = next;
          if (sent !== current) cell.handle?.update(mapped);
        } else {
          changed = true;
          detachCell(cell);
          if (!cells.has(cell)) break;
          const handle = next?.source.attach(cell.slot, mapped) ?? null;
          if (!cells.has(cell)) {
            detachDelegate(handle);
            break;
          }
          cell.handle = handle;
          cell.chosen = next;
        }
        sent = current;
      } while (cells.has(cell) && cell.pending);
      return changed;
    } catch (error) {
      if (!isolate) throw error;
      const wasAttached = cell.handle !== null;
      detachCell(cell);
      reportDelegateError(error);
      return changed || wasAttached;
    } finally {
      cell.placing = false;
    }
  };
  const placeAll = () => {
    let changed = false;
    for (const cell of [...cells]) {
      if (!cells.has(cell)) continue;
      changed = place(cell, true) || changed;
    }
    return changed;
  };
  return {
    cells,
    cellOf,
    resolveAt,
    placeAll,
    attach(slot: HTMLElement, request: LensSourceRequest<C>): LensSourceHandle<C> {
      const cell: RoutedCell<C> = {
        slot,
        request,
        chosen: null,
        handle: null,
        placing: false,
        pending: false,
      };
      cells.add(cell);
      try {
        place(cell);
      } catch (error) {
        // The caller gets no handle to detach, so nothing of this cell may stay behind.
        cells.delete(cell);
        detachCell(cell);
        changedCells();
        throw error;
      }
      changedCells();
      return {
        update(next) {
          // A detached handle is done: a late update attaches nothing.
          if (!cells.has(cell)) return;
          cell.request = next;
          const moved = place(cell);
          changedCells();
          if (moved) movedCell();
        },
        detach() {
          if (!cells.delete(cell)) return;
          try {
            takeHandle(cell)?.detach();
          } finally {
            changedCells();
          }
        },
      };
    },
  };
}
