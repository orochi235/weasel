import { receiveFrameMessages } from './receiveFrameMessages';
import type { IconTable } from '@weasel-js/icons';
import { createKitRoot } from '../kitIcons';
import type { Channel } from '../protocol/channel';
import type { FromFrame, StoryGlobals, ToFrame } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import type { Decorator, LoadedStory } from '../story/types';
import { auditElement } from './a11y';
import { fault } from './fault';
import { followFrameGlobals, type GlobalsTarget } from './globalsTarget';
import { frameDecorators } from './frameDecorators';
import { startFrameServices } from './frameServices';
import { releaseAll } from './releaseAll';
import { createStorySession } from './storySession';

/** The frame config: what `defineFrameConfig` returns and the `frameConfig` module default-exports. */
export interface FrameSetup {
  /** Wraps every story, outermost; receives the globals. From the frame config (`frameConfig`). */
  decorators?: Decorator[];
  /** Applies globals to a target: theme mode, fonts. The target is a frame document's root, or one story's host in
   *  the workshop document, so a rule the setup writes goes through `target.style` under `target.scope`, and what it
   *  does to `target.root` itself is undone through `target.onDispose`. */
  applyGlobals?: (globals: StoryGlobals, target: GlobalsTarget) => void;
  /**
   * The elements a CSS variable override is declared on. Defaults to `:root`, represented by the story host
   * in the workshop document. Match the element that declares the token itself to override its value.
   * The panel reads values at the story root if it matches, or at the first match inside it.
   */
  cssVarsScope?: string;
  /** Project-wide CSF parameters, Storybook's preview `parameters`: under each meta's and story's. */
  parameters?: Record<string, unknown>;
  /**
   * Awaited once a story is loaded and before it first renders — the place to import what only some stories
   * need, so the rest never load it.
   */
  prepare?: (story: LoadedStory) => void | Promise<void>;
  /** Icon tables registered beside the kit's in every frame: an app's own, for its stories' glyphs. */
  icons?: readonly IconTable[];
  /**
   * Register each story's canvases with the devtools hook, as `<Lab devtools>` does: by default in a development
   * build only, unless a `devtools` entry provided above the story says otherwise. `false` withholds it; `true` mounts
   * it in a production build too.
   */
  devtools?: boolean;
}

/** Inputs to `startFrame`: the story, the channel to the shell, and the element to render into. */
export interface StartFrameOptions {
  story: LoadedStory;
  channel: Channel<ToFrame, FromFrame>;
  container: HTMLElement;
  setup?: FrameSetup;
}

/** Sends `ready`, then renders the story on `init` and keeps it in step. Returns a stop function. */
export function startFrame({ story, channel, container, setup = {} }: StartFrameOptions): () => void {
  const { send } = channel;
  const declared = story.globals && Object.keys(story.globals).length > 0 ? { globals: story.globals } : {};
  const inbox = receiveFrameMessages(channel);
  send({ type: 'ready', schema: describeSchema(story.config), layout: story.layout, viewport: story.viewport, ...declared });

  const doc = container.ownerDocument;
  const wrapper = doc.createElement('div');
  wrapper.className = `fg-frame fg-frame--${story.layout}`;
  container.append(wrapper);
  const root = createKitRoot(wrapper, setup.icons);

  const globalsTarget = followFrameGlobals(doc.documentElement, setup.applyGlobals);
  const auditRoot = doc.documentElement;
  const services = startFrameServices(auditRoot, send, setup.cssVarsScope);
  const session = createStorySession({
    story,
    root,
    decorators: frameDecorators(setup),
    send,
    applyGlobals: globalsTarget.apply,
    onCommit: () => services.vars.scan(),
  });

  let stopped = false;
  const audit = async (id: string) => {
    const outcome = await auditElement(auditRoot);
    if (!stopped) send({ type: 'a11y', id, ...outcome });
  };

  inbox.handle((msg) => {
    if (services.handle(msg)) return;
    switch (msg.type) {
      case 'init':
        session.init(msg);
        break;
      case 'inputs':
        session.update(msg);
        break;
      case 'writes':
        session.takeWrites(msg.taken);
        break;
      case 'a11y.run':
        void audit(msg.id);
        break;
      case 'action':
        session.runAction(msg.path);
        break;
    }
  });

  return () => {
    stopped = true;
    releaseAll(
      [inbox.dispose, session.dispose, globalsTarget.dispose, services.dispose, () => root.unmount(), () => wrapper.remove()],
      'Frame disposal failed',
    );
  };
}

/** Reports an import failure — there is no story to start. */
export function reportImportFault(channel: Channel<ToFrame, FromFrame>, error: unknown): void {
  channel.send(fault('import', error));
}
