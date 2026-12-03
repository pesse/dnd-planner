/** Die noch offenen Zauberwahlen eines Zustands, je Quelle und Quota. */
import type { ResolvedPool } from '../../src/lib/domain/spellcasting/quota';
import type { SpellcastingState } from '../../src/lib/domain/spellcasting/state';

export interface OpenQuota {
  sourceId: string;
  quotaId: string;
  open: number;
  levels: number[];
  lists: string[];
  from: ResolvedPool['from'] | null;
}

export const openQuotas = (state: SpellcastingState): OpenQuota[] =>
  state.sources.flatMap((s) =>
    s.quotas
      .filter((q) => q.open > 0)
      .map((q) => ({
        sourceId: s.source.id,
        quotaId: q.view.quotaId,
        open: q.open,
        levels: q.view.levels,
        lists: q.view.pool.lists,
        from: q.view.pool.from ?? null,
      })),
  );
