<script lang="ts">
  /** Das Zauberblatt auf der Karte: ein Kasten je Satz Zauberwerte. */
  import './sheet.css';
  import { navigateTo } from '../../app/navigation';
  import { SCHOOL_COLORS } from '../../libraries/spellLibrary';
  import { matchSpell, type SpellIndex, type SpellInfo } from '../../domain/spells';
  import { prepareMultiSpellPrint } from '../../print/printSpell';
  import { createSpellHover, loadSpellCached } from '../ui/spellHover.svelte';
  import { groupedSpellcasting, groupedSpellOf } from '../../domain/spellcasting/grouped';
  import { asListedSpells, mergedSpells, spellSourceGroups, type ListedSpell } from '../../domain/spellcasting/sheetSpells';
  import { castTimeOf } from '../../domain/spellcasting/spellTraits';
  import type { LoadedSpellcasting } from '../../domain/spellcasting/project';
  import SheetSpellGroup from './SheetSpellGroup.svelte';
  import SpellTooltip from '../tooltips/SpellTooltip.svelte';
  import type { Spell } from '../../schemas/types';

  let { characterName, casting, spellIndex }: {
    characterName: string;
    casting: LoadedSpellcasting | null;
    spellIndex: SpellIndex;
  } = $props();

  interface CardSpell {
    key: string;
    label: string;
  }

  const view = $derived(casting ? groupedSpellcasting(casting.state, casting.lookup) : null);
  /** Noch nicht umgezogene Dateien: Kopfzeile und Zauber stehen im alten Block (`spellsFix`). */
  const legacy = $derived(casting?.legacy ?? { row: null, spells: [] });

  const groups = $derived(spellSourceGroups(view?.sources ?? []).map((g) => {
    const quotas = g.sources.flatMap((s) => s.quotas);
    return { ...g, quotas, spells: mergedSpells(quotas) };
  }));
  const loose = $derived.by<ListedSpell[]>(() => {
    if (!casting || !view) return [];
    const placed = new Set(groups.flatMap((g) => g.spells.map((s) => s.spell.key)));
    const extra = asListedSpells(view.extra.filter((s) => !placed.has(s.key)));
    const old = legacy.spells.map((s) => {
      const key = s.key || infoOf(s)?.key || '';
      return { ...asListedSpells([{ ...groupedSpellOf(key, casting.lookup), label: s.label }])[0], prepared: s.prepared };
    });
    return [...extra, ...old];
  });
  const spells = $derived<CardSpell[]>([...groups.flatMap((g) => g.spells), ...loose].map((s) => s.spell));

  const infoOf = (s: CardSpell): SpellInfo | undefined =>
    matchSpell(spellIndex, { sourceKey: s.key || undefined, name: s.label });
  const colorOf = (s: CardSpell): string => SCHOOL_COLORS[infoOf(s)?.school ?? ''] ?? '';

  const byLabel = $derived(
    new Map(
      spells
        .map((s) => [s.label, infoOf(s)] as const)
        .filter((e): e is [string, SpellInfo] => !!e[1]),
    ),
  );
  const hover = createSpellHover(() => byLabel, () => byLabel.keys());
  let hoverNote = $state<string | undefined>();

  /** Woher der Zauber kommt und wie er gewirkt wird; je Kontingent eine Angabe. */
  const originOf = (s: ListedSpell): string | undefined =>
    [...new Set(s.quotas.map((q) => `${q.label}, ${q.castNote}`))].join(' · ') || undefined;

  async function openSpellPage(s: CardSpell) {
    const info = infoOf(s);
    if (!info?.path) return;
    const name = info.path.split('/').pop()?.replace('.json', '') ?? s.label;
    await navigateTo({ name, path: info.path, type: 'spell' });
  }

  let printingSpells = $state(false);

  async function printSpellList() {
    printingSpells = true;
    try {
      const spellObjects: Spell[] = [];
      for (const s of spells) {
        const info = infoOf(s);
        const data = info?.path ? await loadSpellCached(s.label, info.path) : null;
        if (data) spellObjects.push(data);
      }
      if (!spellObjects.length) return;

      const html = prepareMultiSpellPrint(spellObjects, document);
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;border:none;visibility:hidden;';
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument!;
      doc.open(); doc.write(html); doc.close();
      setTimeout(() => {
        const prev = document.title;
        document.title = `${characterName || 'Charakter'} – Zauberkarten`;
        iframe.contentWindow!.focus();
        iframe.contentWindow!.print();
        document.title = prev;
        setTimeout(() => document.body.removeChild(iframe), 2000);
      }, 0);
    } finally {
      printingSpells = false;
    }
  }
</script>

{#snippet name(s: ListedSpell)}
  {@const info = infoOf(s.spell)}
  <span class="spell-name" class:linked={!!info?.path} style="--school:{colorOf(s.spell) || 'var(--ink)'}"
    role="button" tabindex="0"
    onclick={() => openSpellPage(s.spell)}
    onkeydown={(e) => e.key === 'Enter' && openSpellPage(s.spell)}
    onmouseenter={(e) => { hoverNote = originOf(s); hover.show(e, s.spell.label); }}
    onmousemove={(e) => hover.move(e)}
    onmouseleave={() => hover.hide()}>{s.spell.label}</span>
{/snippet}

{#each view?.issues ?? [] as issue (issue.kind + issue.text)}
  <p class="casting-issue">{issue.text}</p>
{/each}

{#each groups as g (g.id)}
  <SheetSpellGroup title={g.label} hint={g.hint} values={g.sources[0]} spells={g.spells} quotas={g.quotas}
    blocks={view?.blocks ?? []} {name} />
{/each}
{#if loose.length || legacy.row}
  <SheetSpellGroup title={legacy.row?.label || 'Weitere Zauber'} values={legacy.row}
    hint={legacy.row ? 'aus dem alten Zauberblock' : 'keiner Quelle zugeordnet'} spells={loose} {name} />
{/if}

{#if spells.length}
  <button class="btn-spell-pdf" onclick={printSpellList} disabled={printingSpells}
    title="Alle Zauber als druckbare Karten (A6, 9 je Seite)">
    {printingSpells ? '…' : '🖨 Zauberkarten drucken'}
  </button>
{/if}

<SpellTooltip spell={hover.spell} x={hover.x} y={hover.y} note={hoverNote} />

<style>
  .casting-issue {
    font-size: 0.75rem;
    color: var(--danger);
    margin: 0 0 0.4rem;
    padding-left: 0.55rem;
    border-left: 2px solid var(--danger);
  }
  .spell-name { color: var(--school); cursor: help; }
  .spell-name.linked { cursor: pointer; }
  .spell-name.linked:hover { text-decoration: underline; }

  .btn-spell-pdf {
    align-self: flex-end;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--ink-soft);
    border-radius: 5px;
    padding: 0.2rem 0.6rem;
    font-size: 0.75rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn-spell-pdf:hover:not(:disabled) { color: var(--red); border-color: var(--red); }
  .btn-spell-pdf:disabled { opacity: 0.5; cursor: default; }
</style>
