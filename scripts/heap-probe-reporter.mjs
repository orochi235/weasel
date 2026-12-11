/**
 * A vitest reporter measuring the main process's heap as a run goes: a line per file to `$HEAP_OUT/heap.log` with
 * heapUsed, the project and the file, and a snapshot (`snap-<files>.heapsnapshot`) after each count `HEAP_SNAP_AT`
 * names. Read two snapshots with `scripts/heap-retainers.mjs <later> --top 30 --base <earlier> --largest 12`.
 * A snapshot is about the heap's size on disk; delete them once read.
 *
 *   HEAP_OUT=<dir> HEAP_SNAP_AT=500,2500 node --max-old-space-size=8192 <vitest> run --project=… \
 *     --reporter=default --reporter=./scripts/heap-probe-reporter.mjs
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { writeHeapSnapshot } from 'node:v8';

const out = process.env.HEAP_OUT ?? 'heap-probe';
const at = new Set((process.env.HEAP_SNAP_AT ?? '').split(',').filter(Boolean).map(Number));
const mb = (n) => (n / 2 ** 20).toFixed(0).padStart(6);

export default class HeapProbeReporter {
  files = 0;
  t0 = Date.now();

  onInit() {
    mkdirSync(out, { recursive: true });
  }

  onTestModuleEnd(mod) {
    this.files++;
    const used = process.memoryUsage().heapUsed;
    const t = ((Date.now() - this.t0) / 1000).toFixed(1).padStart(7);
    appendFileSync(join(out, 'heap.log'), `${String(this.files).padStart(6)} ${t}s ${mb(used)} MB  ${mod.project.name} ${mod.moduleId}\n`);
    if (!at.has(this.files)) return;
    const file = writeHeapSnapshot(join(out, `snap-${this.files}.heapsnapshot`));
    appendFileSync(join(out, 'heap.log'), `snapshot ${file}, heap after its GC ${mb(process.memoryUsage().heapUsed).trim()} MB\n`);
  }
}
