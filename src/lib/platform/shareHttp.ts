/**
 * HTTP zum Gruppenserver. In der App über `http_request` in Rust, weil die Server-URL frei
 * eingetragen wird und der Scope des HTTP-Plugins nur feste Hosts kennt.
 */
import { invoke } from '@tauri-apps/api/core';
import { isTauri } from './httpFetch';

export interface ShareRequest {
  url: string;
  method: 'GET' | 'PUT' | 'DELETE';
  headers: Record<string, string>;
  body?: string;
}

export class ShareHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function shareRequest(req: ShareRequest): Promise<string> {
  if (isTauri()) {
    try {
      return await invoke<string>('http_request', { req: { ...req, body: req.body ?? '' } });
    } catch (e) {
      const m = String(e).match(/^HTTP (\d+): ([\s\S]*)$/);
      throw m ? new ShareHttpError(Number(m[1]), m[2]) : new ShareHttpError(0, String(e));
    }
  }
  let res: Response;
  try {
    res = await globalThis.fetch(req.url, { method: req.method, headers: req.headers, body: req.body });
  } catch (e) {
    throw new ShareHttpError(0, `Netzwerkfehler: ${e}`);
  }
  const text = await res.text();
  if (!res.ok) throw new ShareHttpError(res.status, text);
  return text;
}
