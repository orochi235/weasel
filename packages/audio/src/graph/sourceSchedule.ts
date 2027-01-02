import { writeParam } from '../param';

type ScheduledNode = AudioBufferSourceNode | OscillatorNode;

export interface SourceRun<Node extends ScheduledNode, Data> {
  node: Node;
  readonly start: number;
  stop: number;
  readonly ended: (() => void) | undefined;
  data: Data;
}

/** The ordered runs behind a stable source output. A stop truncates all overlapping runs. */
export function sourceSchedule<Node extends ScheduledNode, Data>(
  ctx: BaseAudioContext,
  make: () => Node,
  setup: (node: Node, data: Data) => number | undefined,
  retired?: (run: SourceRun<Node, Data>, natural: boolean) => void,
) {
  const output = ctx.createGain();
  const runs: SourceRun<Node, Data>[] = [];

  const drop = (node: Node): void => {
    node.onended = null;
    node.stop();
    node.disconnect();
  };

  const wire = (run: SourceRun<Node, Data>): void => {
    const { node } = run;
    const offset = setup(node, run.data);
    node.connect(output);
    node.onended = () => {
      runs.splice(runs.indexOf(run), 1);
      node.onended = null;
      node.disconnect();
      const natural = ctx.currentTime < run.stop;
      retired?.(run, natural);
      if (run.stop === Infinity) run.ended?.();
    };
    if (offset === undefined) node.start(run.start);
    else (node as AudioBufferSourceNode).start(run.start, offset);
    if (run.stop < Infinity) node.stop(run.stop);
  };

  const end = (when: number): void => {
    const now = ctx.currentTime;
    const at = Math.max(when, now);
    for (let i = runs.length - 1; i >= 0; i -= 1) {
      const run = runs[i];
      if (run.start >= at && run.start > now) {
        runs.splice(i, 1);
        drop(run.node);
      } else if (run.stop > at) {
        run.stop = at;
        run.node.stop(at);
      }
    }
  };

  return {
    output,
    runs: runs as readonly SourceRun<Node, Data>[],
    live: (): boolean => runs.at(-1)?.stop === Infinity,
    begin(when: number, data: Data, ended?: () => void): void {
      const start = Math.max(when, ctx.currentTime);
      end(start);
      const run = { node: make(), start, stop: Infinity, ended, data };
      wire(run);
      runs.push(run);
    },
    rebook(run: SourceRun<Node, Data>, data: Data): void {
      drop(run.node);
      run.node = make();
      run.data = data;
      wire(run);
    },
    end,
    dispose(): void {
      for (const run of runs.splice(0)) drop(run.node);
      output.disconnect();
    },
    level: (value: number, rampMs: number): void => writeParam(ctx, output.gain, value, rampMs),
  };
}
