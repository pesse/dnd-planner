<script lang="ts">
  /** Die Spickkarte einer Figur am Tisch: wer, wie, was sie will und was sie weiß. */
  import Markdown from '../ui/Markdown.svelte';
  import { recordTold, writeNpc, type NpcEntry } from '../../services/npcs';
  import type { Npc } from '../../schemas/npc';

  let { entry, campaignDir, open = false }: { entry: NpcEntry; campaignDir: string; open?: boolean } = $props();

  let changed = $state<Npc | null>(null);
  const npc = $derived(changed ?? entry.npc);
  const untold = $derived(npc.knowledge.filter((k) => !k.told).length);

  $effect(() => {
    void entry;
    changed = null;
  });

  async function toggleTold(id: string, told: boolean) {
    const item = npc.knowledge.find((k) => k.id === id);
    if (!item) return;
    const next = { ...$state.snapshot(npc), knowledge: npc.knowledge.map((k) => (k.id === id ? { ...k, told } : k)) };
    changed = next;
    await writeNpc(entry.path, next);
    if (told) await recordTold(campaignDir, entry.ref, next, item.text);
  }
</script>

<details class="cheat" {open}>
  <summary>
    <span class="name">{npc.name}</span>
    {#if npc.role}<span class="role">{npc.role}</span>{/if}
    {#if npc.status !== 'lebendig'}<span class="status">{npc.status}</span>{/if}
    {#if untold}<span class="count" title="Noch nicht erzählt">{untold}</span>{/if}
  </summary>
  <dl>
    {#if npc.appearance}<dt>Aussehen</dt><dd>{npc.appearance}</dd>{/if}
    {#if npc.voice}<dt>Auftreten</dt><dd>{npc.voice}</dd>{/if}
    {#if npc.motivation}<dt>Will</dt><dd>{npc.motivation}</dd>{/if}
    {#if npc.secret}<dt>Geheimnis</dt><dd class="secret">{npc.secret}</dd>{/if}
  </dl>
  {#if npc.knowledge.length}
    <ul class="knowledge" aria-label="Weiß">
      {#each npc.knowledge as k (k.id)}
        <li class:told={k.told}>
          <label>
            <input type="checkbox" checked={k.told} onchange={(e) => toggleTold(k.id, e.currentTarget.checked)} title="Der Gruppe erzählt" />
            <Markdown source={k.text} inline />
          </label>
        </li>
      {/each}
    </ul>
  {/if}
</details>

<style>
  .cheat {
    border: 1px solid var(--border);
    border-radius: 4px;
    background: var(--surface);
    font-size: 0.82rem;
  }
  summary {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: baseline;
    padding: 0.3rem 0.5rem;
    cursor: pointer;
  }
  .name {
    font-family: var(--font-display);
    font-weight: 600;
  }
  .role,
  .status {
    color: var(--ink-muted);
    font-size: 0.75rem;
  }
  .status {
    font-style: italic;
  }
  .count {
    margin-left: auto;
    min-width: 1.1rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: var(--red);
    color: var(--bg);
    font-size: 0.7rem;
    text-align: center;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.15rem 0.5rem;
    margin: 0;
    padding: 0 0.5rem 0.3rem;
  }
  dt {
    color: var(--ink-muted);
    font-size: 0.75rem;
  }
  dd {
    margin: 0;
  }
  .secret {
    color: var(--red);
  }
  .knowledge {
    margin: 0;
    padding: 0 0.5rem 0.4rem;
    list-style: none;
  }
  .knowledge label {
    display: flex;
    gap: 0.35rem;
    align-items: baseline;
    cursor: pointer;
  }
  .told {
    color: var(--ink-muted);
    text-decoration: line-through;
  }
</style>
