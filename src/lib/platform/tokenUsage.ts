/** Token-Zähler der LLM-Aufrufe: die Transporte schreiben, das LLM-Panel zeigt sie an. */
import { writable } from 'svelte/store';

export interface TokenUsage { sent: number; received: number; }

export const tokenStats = writable<{ last: TokenUsage; session: TokenUsage }>({
  last:    { sent: 0, received: 0 },
  session: { sent: 0, received: 0 },
});

export function addTokenUsage(usage: TokenUsage): void {
  tokenStats.update((s) => ({
    last: usage,
    session: { sent: s.session.sent + usage.sent, received: s.session.received + usage.received },
  }));
}

export function resetTokenStats(): void {
  tokenStats.set({ last: { sent: 0, received: 0 }, session: { sent: 0, received: 0 } });
}
