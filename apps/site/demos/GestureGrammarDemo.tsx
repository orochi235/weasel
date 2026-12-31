import { useEffect, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import {
  describeRouteParts,
  formatPhaseAtom,
  formatRoute,
  getGestureDescriptor,
  isApplePlatform,
  keyRouteToSpec,
  matchSpec,
  parseKeyRoute,
  parseRoute,
  pastDragThreshold,
  ROUTE_FIELD_DEFINITIONS,
  routeToSpec,
  specificity,
  type BodyTarget,
  type GestureSpec,
  type InputEvent,
  type ParsedRoute,
  type PhaseContext,
} from '@weasel-js/gestures';
import { Button } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import s from './GestureGrammarDemo.module.css';
import { fixedText } from './fixedText';

const PRESETS = [
  '[initial] click => empty +shift',
  '[engaged] wheel(up) ?shift',
  '[*:engaged] keyDown(Escape)',
  '[initial,engaged] contextMenu => kind:rect',
  '[rect:initial] drag +mod +alt',
  '[*] multiTouchTap(3)',
];

function attempt<T>(f: () => T): { ok: T } | { error: string } {
  try {
    return { ok: f() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const undo = keyRouteToSpec(parseKeyRoute('z?shift'));

const SPECS: GestureSpec[] = [
  { kind: 'pointerDown', target: 'unselected-body' },
  { kind: 'click', target: 'empty' },
  { kind: 'click', target: 'kind:rect', mods: { shift: true } },
  { kind: 'doubleClick' },
  { kind: 'drag', target: 'kind:rect:selected' },
  { kind: 'drag', mods: { alt: true, shift: 'optional' } },
  { kind: 'contextMenu', target: 'selected-body' },
  { kind: 'wheel', direction: 'up', mods: { mod: true } },
  { kind: 'wheel', phase: 'engaged' },
  { kind: 'key', key: ['Delete', 'Backspace'] },
  { ...undo, mods: { ...undo.mods, mod: true } },
  { kind: 'key', key: 'Escape', phase: [{ channel: '*', phase: 'engaged' }] },
];

const specText = ({ kind, ...rest }: GestureSpec) =>
  `${kind} ${JSON.stringify(rest)}`.replace(/ \{\}$/, '');

const IS_MAC = isApplePlatform();
const SELF = 'pad';
const MODIFIER_KEYS = new Set(['Shift', 'Alt', 'Control', 'Meta']);

const phaseCtx = (engaged: boolean): PhaseContext => ({
  selfChannel: SELF,
  engagedChannels: new Set(engaged ? [SELF] : []),
});

function modsOf(e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) {
  return { altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey };
}

// Hit-test by point: pointer capture retargets up, click and dblclick to the pad itself.
function bodyAt(x: number, y: number): { bodyTarget: BodyTarget; bodyKind?: string } {
  const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-body]');
  if (!hit) return { bodyTarget: 'empty' };
  return { bodyTarget: hit.dataset.body as BodyTarget, bodyKind: hit.dataset.kind };
}

function summarize(e: InputEvent): string {
  const held = [
    'metaKey' in e && e.metaKey && 'meta',
    'ctrlKey' in e && e.ctrlKey && 'ctrl',
    'altKey' in e && e.altKey && 'alt',
    'shiftKey' in e && e.shiftKey && 'shift',
  ].filter(Boolean);
  const bits: string[] = [e.kind];
  if (e.kind === 'pointerdown' && e.stage) bits.push(`stage=${e.stage}`);
  if (e.kind === 'key') bits.push(`key=${e.key}`);
  if (e.kind === 'wheel') bits.push(`deltaY=${fixedText(e.deltaY)}`);
  if ('bodyTarget' in e && e.bodyTarget) bits.push(e.bodyTarget);
  if ('bodyKind' in e && e.bodyKind) bits.push(`kind=${e.bodyKind}`);
  if (held.length) bits.push(`+${held.join('+')}`);
  return bits.join(' ');
}

interface Logged {
  n: number;
  event: InputEvent;
  engaged: boolean;
  matched: number;
}

export function GestureGrammarDemo() {
  const [route, setRoute] = useState(PRESETS[0]!);
  const result = attempt(() => parseRoute(route));
  const typed = 'ok' in result ? attempt(() => routeToSpec(result.ok)) : undefined;
  const specs = typed && 'ok' in typed ? [typed.ok, ...SPECS] : SPECS;
  const specsRef = useLatest(specs);

  const [log, setLog] = useState<Logged[]>([]);
  const [engaged, setEngaged] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; mods: ReturnType<typeof modsOf>; dragging: boolean } | null>(null);
  const engagedRef = useRef(false);
  // Whether each of the last two presses ended without a click: the native dblclick after them is then no double click.
  const releases = useRef<[boolean, boolean]>([false, false]);
  const counter = useRef(0);

  const emit = (event: InputEvent) => {
    const ctx = phaseCtx(engagedRef.current);
    const matched = specsRef.current.filter((spec) => matchSpec(event, spec, IS_MAC, ctx)).length;
    const entry = { n: ++counter.current, event, engaged: engagedRef.current, matched };
    setLog((prev) => [entry, ...prev].slice(0, 8));
  };
  const emitRef = useLatest(emit);

  const setEngagedBoth = (v: boolean) => {
    engagedRef.current = v;
    setEngaged(v);
  };

  // A cancel, or capture lost with no release (the press ended in another app), ends the press unlogged.
  const endPress = (pointerId: number) => {
    if (press.current?.id !== pointerId) return;
    press.current = null;
    releases.current = [releases.current[1], true];
    setEngagedBoth(false);
  };

  useEffect(() => {
    const pad = padRef.current;
    if (!pad) return;
    // React's onWheel is passive, so it cannot stop the page scrolling.
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      emitRef.current({
        kind: 'wheel', deltaX: e.deltaX, deltaY: e.deltaY, clientX: e.clientX, clientY: e.clientY,
        ...modsOf(e), ...bodyAt(e.clientX, e.clientY),
      });
    };
    pad.addEventListener('wheel', onWheel, { passive: false });
    return () => pad.removeEventListener('wheel', onWheel);
  }, [emitRef]);

  const latest = log[0];

  return (
    <div className={s.demo}>
      <section className={s.section}>
        <h3 className={s.heading}>A route string, parsed</h3>
        <Input
          className={s.route}
          value={route}
          onChange={setRoute}
          spellCheck={false}
          aria-label="Route"
          invalid={'error' in result}
          errorMessage={'error' in result ? result.error : undefined}
        />
        <div className={s.presets}>
          {PRESETS.map((p) => (
            <Button key={p} onClick={() => setRoute(p)}><code>{p}</code></Button>
          ))}
        </div>
        {'ok' in result && <ParsedView parsed={result.ok} />}
        {typed && ('ok' in typed
          ? <p className={s.prose}>As a spec, first in the table below: <code>{specText(typed.ok)}</code></p>
          : <p className={s.error}>{typed.error}</p>)}
      </section>

      <section className={s.section}>
        <h3 className={s.heading}>Specs matched against what you do</h3>
        <div
          ref={padRef}
          className={`${s.pad} ${engaged ? s.engaged : ''}`}
          tabIndex={0}
          role="application"
          aria-label="Gesture pad"
          onPointerDown={(e) => {
            // A second button or finger mid-press is not a new press.
            if (e.button !== 0 || press.current) return;
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
            press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, mods: modsOf(e), dragging: false };
            emit({ kind: 'pointerdown', stage: 'press', ...modsOf(e), ...bodyAt(e.clientX, e.clientY) });
          }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p || p.id !== e.pointerId || p.dragging) return;
            if (!pastDragThreshold({ clientX: p.x, clientY: p.y }, e)) return;
            p.dragging = true;
            emit({ kind: 'pointerdown', ...p.mods, ...bodyAt(p.x, p.y) });
            setEngagedBoth(true);
          }}
          onPointerUp={(e) => {
            const p = press.current;
            if (!p || p.id !== e.pointerId) return;
            press.current = null;
            releases.current = [releases.current[1], p.dragging];
            if (p.dragging) setEngagedBoth(false);
            else emit({ kind: 'click', ...modsOf(e), ...bodyAt(e.clientX, e.clientY) });
          }}
          onPointerCancel={(e) => endPress(e.pointerId)}
          onLostPointerCapture={(e) => endPress(e.pointerId)}
          onDoubleClick={(e) => {
            if (releases.current[0] || releases.current[1]) return;
            emit({ kind: 'doubleclick', ...modsOf(e), ...bodyAt(e.clientX, e.clientY) });
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            emit({ kind: 'contextmenu', ...modsOf(e), ...bodyAt(e.clientX, e.clientY) });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab' || MODIFIER_KEYS.has(e.key)) return;
            e.preventDefault();
            emit({ kind: 'key', key: e.key, repeat: e.repeat, ...modsOf(e) });
          }}
        >
          <div className={`${s.body} ${s.selected}`} data-body="selected-body" data-kind="rect">
            rect, selected
          </div>
          <div className={s.body} data-body="unselected-body" data-kind="rect">
            rect
          </div>
          <div className={`${s.body} ${s.ellipse}`} data-body="unselected-body" data-kind="ellipse">
            ellipse
          </div>
          <span className={s.padNote}>
            {engaged ? 'engaged — mid-drag' : 'initial'} · mod = {IS_MAC ? 'meta' : 'ctrl'}
          </span>
        </div>

        <table className={s.table}>
          <thead>
            <tr><th>spec</th><th title="target, modifiers, phase, exact">specificity</th><th>last event</th></tr>
          </thead>
          <tbody>
            {specs.map((spec, i) => {
              const hit = latest ? matchSpec(latest.event, spec, IS_MAC, phaseCtx(latest.engaged)) : false;
              return (
                <tr key={i} className={hit ? s.hit : undefined}>
                  <td className={s.code}>{specText(spec)}</td>
                  <td className={s.code}>{specificity(spec).join(' ')}</td>
                  <td className={s.mark}>{latest ? (hit ? 'match' : '—') : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <ol className={s.log}>
          {log.map((l) => (
            <li key={l.n}>
              <span className={s.num}>{String(l.n).padStart(3, '\u2007')}</span>
              <span className={s.code}>{summarize(l.event)}</span>
              <span className={s.muted}>
                {l.engaged ? ' · engaged' : ''} · {l.matched} matched
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** What an arg slot accepts, as the parsed view's arg row names it. */
function argValues(values: readonly string[] | 'free' | 'count'): string {
  if (values === 'free') return 'any string';
  return values === 'count' ? 'a count of 2 or more' : values.join(' | ');
}

function ParsedView({ parsed }: { parsed: ParsedRoute }) {
  const desc = getGestureDescriptor(parsed.gesture);
  const mods = Object.entries(parsed.modifiers).map(([k, v]) => `${k}: ${v}`);
  const rows: [keyof typeof ROUTE_FIELD_DEFINITIONS, string][] = [
    ['phases', parsed.phases.map((a) => `${formatPhaseAtom(a)}  (channel ${a.channel}, phase ${a.phase})`).join(' | ')],
    ['gesture', parsed.gesture],
    [
      'arg',
      desc.arg
        ? `${parsed.arg ?? '—'}  (${desc.arg.name}: ${argValues(desc.arg.values)})`
        : 'no arg slot',
    ],
    ['target', desc.hasTarget ? parsed.target ?? '—' : 'no target slot'],
    ['modifiers', mods.length ? mods.join(', ') : 'none held; anything unlisted must not be'],
  ];
  return (
    <>
      <table className={s.table}>
        <tbody>
          {rows.map(([field, value]) => (
            <tr key={field}>
              <th scope="row" title={ROUTE_FIELD_DEFINITIONS[field]}>{field}</th>
              <td className={s.code}>{value}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">canonical</th>
            <td className={s.code}>{formatRoute(parsed)}</td>
          </tr>
        </tbody>
      </table>
      <p className={s.prose}>
        {describeRouteParts(parsed).map((part, i) =>
          typeof part === 'string'
            ? part
            : <abbr key={i} title={part.definition}>{part.label}</abbr>,
        )}
      </p>
    </>
  );
}
