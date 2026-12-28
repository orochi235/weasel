import { receiveFrameMessages } from '../receiveFrameMessages';
import { f } from '@weasel-js/labkit/config';
import { Component, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createKitRoot } from '../../kitIcons';
import type { Channel } from '../../protocol/channel';
import type { FromFrame, StoryGlobals, ToFrame } from '../../protocol/messages';
import { describeSchema } from '../../protocol/schema';
import type { IndexBundle } from '../../story/indexBundle';
import { auditElement } from '../a11y';
import { afterPaint } from '../afterPaint';
import type { FrameSetup } from '../FrameController';
import { fault } from '../fault';
import { frameDecorators } from '../frameDecorators';
import { startFrameServices } from '../frameServices';
import { createGlobalsTarget } from '../globalsTarget';
import { releaseAll } from '../releaseAll';
import { indexEnvOf } from './indexEnv';
import { IndexPage } from './IndexPage';

export interface StartIndexOptions {
  bundle: IndexBundle;
  channel: Channel<ToFrame, FromFrame>;
  container: HTMLElement;
  setup?: FrameSetup;
}

/** Faults the frame when the page itself throws. A single story's throw stays in its own cell. */
class PageBoundary extends Component<{ onError: (error: unknown) => void; children: ReactNode; resetKey: number }, { failed: boolean; resetKey: number }> {
  override state = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromProps(props: { resetKey: number }, state: { resetKey: number }) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError(error);
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Sends `ready` for a page with no controls, then renders the component's index on `init` and follows the lab's
 * globals. Returns a stop function.
 */
export function startIndex(options: StartIndexOptions): () => void {
  const { channel, container, setup = {} } = options;
  const { send } = channel;
  const inbox = receiveFrameMessages(channel);
  send({ type: 'ready', schema: describeSchema(f.schema({})), layout: 'fullscreen', viewport: null });

  const doc = container.ownerDocument;
  const wrapper = doc.createElement('div');
  wrapper.className = 'fg-frame fg-frame--fullscreen';
  container.append(wrapper);
  const root = createKitRoot(wrapper, setup.icons);
  const globalsTarget = createGlobalsTarget(doc.documentElement, ':root');
  const auditRoot = doc.documentElement;
  const services = startFrameServices(auditRoot, send, setup.cssVarsScope);
  let globals: StoryGlobals | null = null;
  let cancelAnnounce: (() => void) | undefined;
  /** `init` and `inputs` messages received, as the shell counts them for a fault's `seq`. */
  let seq = 0;
  let revision = 0;
  let failed = false;
  let announced = false;

  const reportFault = (error: unknown) => {
    failed = true;
    cancelAnnounce?.();
    cancelAnnounce = undefined;
    send(fault('render', error, seq));
  };

  const render = (): void => {
    if (!globals) return;
    const env = indexEnvOf(options.bundle, {
      graph: null,
      globals,
      decorators: frameDecorators(setup),
      workshopUrl: () => doc.defaultView!.parent.location.href,
      open: (id) => send({ type: 'open', id }),
    });
    root.render(
      <PageBoundary resetKey={revision} onError={reportFault}>
        <IndexPage env={env} render={options.bundle.render} />
      </PageBoundary>,
    );
  };

  let stopped = false;
  inbox.handle((msg) => {
    if (services.handle(msg)) return;
    switch (msg.type) {
      case 'init':
      case 'inputs':
        seq += 1;
        // A throw faults the frame as a story's input does; otherwise the trial would wait on a frame that never answers.
        try {
          globals = msg.globals ?? globals;
          if (!globals) break;
          setup.applyGlobals?.(globals, globalsTarget);
          failed = false;
          revision += 1;
          flushSync(render);
        } catch (error) {
          reportFault(error);
          break;
        }
        if (failed) break;
        services.vars.scan();
        if (!announced) {
          cancelAnnounce ??= afterPaint(wrapper, () => {
            announced = true;
            send({ type: 'rendered' });
          });
        }
        break;
      case 'a11y.run':
        void auditElement(auditRoot).then((outcome) => {
          if (!stopped) send({ type: 'a11y', id: msg.id, ...outcome });
        });
        break;
      default:
        break;
    }
  });

  return () => {
    stopped = true;
    releaseAll(
      [inbox.dispose, () => cancelAnnounce?.(), globalsTarget.dispose, services.dispose, () => root.unmount(), () => wrapper.remove()],
      'Index disposal failed',
    );
  };
}
