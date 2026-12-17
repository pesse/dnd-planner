/** Hilfethemen: Titel plus Markdown-Text aus einer Datei neben dieser. */
import { Marked } from 'marked';
import cloudflarePortrait from './cloudflarePortrait.md?raw';
import shareServer from './shareServer.md?raw';
import shareWorkerCode from './shareWorker.js.txt?raw';

export const HELP_TOPICS = {
  cloudflarePortrait: { title: 'Cloudflare für Portraits einrichten', body: cloudflarePortrait },
  shareServer: { title: 'Gruppenserver auf Cloudflare einrichten', body: shareServer },
} as const satisfies Record<string, { title: string; body: string }>;

/** Zum Einfügen im Cloudflare-Dashboard; erzeugt von `npm run share:worker`. */
export const SHARE_WORKER_CODE: string = shareWorkerCode;

export type HelpTopicId = keyof typeof HELP_TOPICS;

// Nur `target="_blank"` lässt das Opener-Plugin den Link im Browser öffnen statt in der App-Webview.
const md = new Marked({
  async: false,
  renderer: {
    link({ href, tokens }) {
      return `<a href="${href}" target="_blank" rel="noreferrer">${this.parser.parseInline(tokens)}</a>`;
    },
  },
});

export const renderHelp = (id: HelpTopicId): string => md.parse(HELP_TOPICS[id].body) as string;
