/**
 * The params the page commands read under their default ids (`PAGE_COMMANDS`), merged into routing's
 * `ActionParamSchema` so a binding or a trigger naming them is typed. An app registering them under a prefix of its
 * own declares its ids the same way.
 */
import type {} from '@weasel-js/routing';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** The page's id; the shown page when absent. */
    'page.delete': { page?: string };
    /** The page's id; the shown page when absent. */
    'page.setup': { page?: string };
  }
}

export {};
