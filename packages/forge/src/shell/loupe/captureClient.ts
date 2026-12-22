import { messageOf } from '../../messageOf';
import type { LensSourceStatus } from '@weasel-js/labkit/loupe';
import { createEmitter } from '@weasel-js/registry';
import { CAPTURE_PATH, type CapturePayload } from '../../vite/capture/payload';

export const CHECKING = 'checking for a capture browser';
const UNAVAILABLE = 'captures are unavailable';
/** A built workshop, served without the dev server, has no endpoint to ask. */
export const NO_ENDPOINT = 'this server takes no captures';
/** How long a status ask waits for its whole answer before it gives up and frees the way for the next. */
export const POLL_DEADLINE_MS = 10_000;
const NO_ANSWER = `no answer within ${POLL_DEADLINE_MS / 1000} s`;

/** Rejects once `signal` aborts. */
const aborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error(NO_ANSWER)), { once: true }));

/** The dev server's capture endpoint as a Pixels source talks to it. */
export interface CaptureClient {
  /** `true`, or why no capture can be taken, as the endpoint last said. */
  status(): LensSourceStatus;
  /** Also asks the endpoint again. */
  subscribe(listener: () => void): () => void;
  /** Asks the endpoint whether it can take captures, unless an ask is already out. */
  poll(): void;
  /** A capture of `payload`, or null when the endpoint answers that it cannot take one; throws on any other failure. */
  take(payload: CapturePayload): Promise<ImageBitmap | null>;
}

/** What the endpoint's JSON body says, each field kept only where it has the type the endpoint sends. */
interface Answer {
  available: boolean;
  reason: string | undefined;
  error: string | undefined;
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

function answerOf(body: unknown): Answer {
  const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  return { available: fields.available === true, reason: text(fields.reason), error: text(fields.error) };
}

/** An error answer's body, or nothing where a proxy or a restarting server answered with something other than JSON. */
const errorBody = (res: Response): Promise<Answer> => res.json().then(answerOf, () => answerOf(null));

export function createCaptureClient(base: string, send: typeof fetch): CaptureClient {
  const url = `${base}${CAPTURE_PATH}`;
  const listeners = createEmitter();
  let status: LensSourceStatus = CHECKING;
  let polling: Promise<void> | null = null;
  // Requests are numbered as they go out: an answer to one older than the last answered says nothing new.
  let asked = 0;
  let answered = 0;
  /** Sets the status from the answer to request `at`, unless a later request has answered already. */
  const answer = (at: number, next: LensSourceStatus) => {
    if (at < answered) return;
    answered = at;
    if (next === status) return;
    status = next;
    listeners.emit();
  };
  const ask = async (signal: AbortSignal): Promise<LensSourceStatus> => {
    const res = await send(url, { signal });
    if (!res.ok) return NO_ENDPOINT;
    const body = answerOf(await res.json());
    return body.available ? true : (body.reason ?? UNAVAILABLE);
  };
  const poll = () => {
    polling ??= (async () => {
      const at = ++asked;
      const deadline = new AbortController();
      const timer = setTimeout(() => deadline.abort(), POLL_DEADLINE_MS);
      try {
        // Raced as well as aborted: a stalled body, or a `send` that ignores the signal, still frees the slot.
        answer(at, await Promise.race([ask(deadline.signal), aborted(deadline.signal)]));
      } catch (err) {
        answer(at, `${NO_ENDPOINT}: ${deadline.signal.aborted ? NO_ANSWER : messageOf(err)}`);
      } finally {
        clearTimeout(timer);
        polling = null;
      }
    })();
  };
  return {
    status: () => status,
    subscribe(listener) {
      const off = listeners.subscribe(listener);
      poll();
      return off;
    },
    poll,
    async take(payload) {
      const at = ++asked;
      const res = await send(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (res.status === 503) {
        answer(at, (await errorBody(res)).reason ?? UNAVAILABLE);
        return null;
      }
      if (!res.ok) {
        throw new Error((await errorBody(res)).error ?? `capture failed: ${res.status}`);
      }
      const bitmap = await createImageBitmap(await res.blob());
      answer(at, true);
      return bitmap;
    },
  };
}
