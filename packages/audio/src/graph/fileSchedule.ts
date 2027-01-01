import { lerp } from '../lerp';
import { checkParam } from '../param';
import { sourceSchedule } from './sourceSchedule';

interface Rate {
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly end: number;
}

interface FileRun {
  offset: number;
  position: number;
  anchored: number;
  rate: Rate;
}

const rateAt = (r: Rate, at: number): number =>
  at >= r.end ? r.to : lerp(r.from, r.to, (at - r.start) / (r.end - r.start));

function writeRate(param: AudioParam, rate: Rate): void {
  param.cancelScheduledValues(rate.start);
  if (rate.start === rate.end) {
    param.value = rate.to;
    param.setValueAtTime(rate.to, rate.start);
  } else {
    param.setValueAtTime(rate.from, rate.start);
    param.linearRampToValueAtTime(rate.to, rate.end);
  }
}

function distance(r: Rate, start: number, end: number): number {
  const cut = Math.min(end, Math.max(start, r.end));
  return ((cut - start) * (rateAt(r, start) + rateAt(r, cut))) / 2 + (end - cut) * r.to;
}

export function fileSchedule(ctx: BaseAudioContext, buffer: AudioBuffer, loop: boolean) {
  const duration = buffer.duration;
  let targetRate = 1;
  let checkpoint = { start: -Infinity, position: 0 };
  const wrap = (p: number): number =>
    loop ? ((p % duration) + duration) % duration : Math.min(Math.max(p, 0), duration);
  const resume = (p: number): number => (!loop && p >= duration ? 0 : p);
  const positionAt = (run: FileRun, at: number): number =>
    at <= run.anchored
      ? run.position
      : wrap(run.position + distance(run.rate, run.anchored, at));

  const schedule = sourceSchedule<AudioBufferSourceNode, FileRun>(
    ctx,
    () => ctx.createBufferSource(),
    (node, run) => {
      node.buffer = buffer;
      node.loop = loop;
      writeRate(node.playbackRate, run.rate);
      return run.offset;
    },
    (run, natural) => {
      if (run.start < checkpoint.start) return;
      checkpoint = {
        start: run.start,
        position: natural ? 0 : positionAt(run.data, run.stop),
      };
    },
  );

  return {
    output: schedule.output,
    level: schedule.level,
    stop: schedule.end,
    dispose: schedule.dispose,
    start(when: number, ended?: () => void): void {
      if (schedule.live()) return;
      const now = ctx.currentTime;
      const at = Math.max(when, now);
      let prior: (typeof schedule.runs)[number] | undefined;
      for (const run of schedule.runs) {
        if (run.start >= at && run.start !== now) break;
        prior = run;
      }
      const offset = resume(
        prior && prior.start >= checkpoint.start
          ? positionAt(prior.data, Math.min(prior.stop, at))
          : checkpoint.position,
      );
      schedule.begin(at, {
        offset,
        position: offset,
        anchored: at,
        rate: { from: targetRate, to: targetRate, start: now, end: now },
      }, ended);
    },
    rate(value: number, rampMs: number): void {
      checkParam(value, rampMs);
      const now = ctx.currentTime;
      let position = checkpoint.position;
      for (const run of schedule.runs) {
        const { data } = run;
        const anchored = Math.max(now, run.start);
        if (run.stop <= now) {
          if (run.start >= checkpoint.start) position = positionAt(data, run.stop);
          continue;
        }
        const next = run.start > now ? resume(position) : positionAt(data, now);
        const rate = {
          from: rateAt(data.rate, now),
          to: value,
          start: now,
          end: now + Math.max(0, rampMs) / 1000,
        };
        if (run.start > now && next !== data.offset) {
          schedule.rebook(run, { offset: next, position: next, anchored, rate });
        } else {
          data.position = next;
          data.anchored = anchored;
          data.rate = rate;
          writeRate(run.node.playbackRate, rate);
        }
        if (run.stop < Infinity) position = positionAt(run.data, run.stop);
      }
      targetRate = value;
    },
  };
}
