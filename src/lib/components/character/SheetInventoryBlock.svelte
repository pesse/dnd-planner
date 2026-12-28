<script lang="ts">
  import './sheet.css';
  import { openItemPage } from '../../app/vaultLinks';
  import { structuralType } from '../../libraries/itemLibrary';
  import { displayName, matchItem, type ItemIndex } from '../../domain/items';
  import { CATEGORY_COLORS } from '../../domain/core/itemLabels';
  import { formatRarity, weaponDamageLine } from '../../libraries/itemFormat';
  import { lineWeightKg, totalWeightKg, formatKg } from '../../utils/inventoryWeight';
  import { createItemHover } from '../ui/itemHover.svelte';
  import ItemTooltip from '../tooltips/ItemTooltip.svelte';
  import EquipmentFigure from './EquipmentFigure.svelte';
  import type { PlayPatch } from '../../domain/derived/playState';
  import SheetBox from './SheetBox.svelte';
  import SheetNumber from './SheetNumber.svelte';
  import { textTip } from '../ui/textTip.svelte';
  import { itemTrainingNote, type ItemTrainingNote } from '../../services/itemProficiency';
  import type { Character } from '../../schemas/characterSchema';
  import type { ItemInfo } from '../../domain/items';

  let { character, itemIndex, figureUrl, dexMod, onPlay }: {
    character: Character; itemIndex: ItemIndex; figureUrl: string; dexMod: number; onPlay: (patch: PlayPatch) => void;
  } = $props();

  const trainingOf = (lib: ItemInfo) =>
    itemTrainingNote(lib, character.proficiencies, dexMod, (n) => matchItem(itemIndex, { name: n }));
  let hoverTraining = $state<ItemTrainingNote | undefined>();

  const COINS = [
    ['km', 'Kupfer', 'Kupfermünzen: 100 sind ein Gold'],
    ['sm', 'Silber', 'Silbermünzen: 10 sind ein Gold'],
    ['em', 'Elektrum', 'Elektrummünzen: 2 sind ein Gold'],
    ['gm', 'Gold', 'Goldmünzen'],
    ['pm', 'Platin', 'Platinmünzen: 1 ist 10 Gold wert'],
  ] as const;

  const load = $derived(totalWeightKg(character.inventory));

  const libOf = (line: { name: string; sourceKey?: string }) => matchItem(itemIndex, line);

  // Volldaten vorab laden: der Tooltip soll ohne Verzögerung erscheinen, und die
  // Waffen-/Rüstungszeile in der Tabelle hängt an denselben Daten.
  const hover = createItemHover(() =>
    character.inventory.map((i) => libOf(i)?.path).filter((p): p is string => !!p),
  );
</script>

<SheetBox title="Ausrüstung &amp; Geldmittel" hint={load > 0 ? `Gesamtlast ${formatKg(load)} kg` : ''}>
  <div class="layout">
    {#if character.inventory.some((i) => i.equipped)}
      <EquipmentFigure inventory={character.inventory} {itemIndex}
        speciesKey={character.species.sourceKey} presentation={character.presentation}
        ownSrc={character.figureFile ? figureUrl : undefined} {trainingOf} />
    {/if}
    <div class="items">
      {#each character.inventory as item}
        {@const libItem = libOf(item)}
        {@const fullItem = libItem ? hover.data(libItem.path) : null}
        {@const weight = lineWeightKg(item)}
        <div class="item">
          <span class="count" use:textTip={'Anzahl'}>{item.count || '1'}×</span>
          <span class="item-name" class:linked={!!libItem} role="button" tabindex="0"
            onclick={() => libItem && openItemPage(libItem)}
            onkeydown={(e) => e.key === 'Enter' && libItem && openItemPage(libItem)}
            onmouseenter={(e) => {
              if (!libItem) return;
              hoverTraining = trainingOf(libItem);
              hover.show(e, libItem.path, item.resistance);
            }}
            onmousemove={(e) => hover.move(e)}
            onmouseleave={() => hover.hide()}
          >
            {#if libItem}<span class="inv-dot" style="background:{CATEGORY_COLORS[libItem.category] ?? 'var(--border-strong)'}"></span>{/if}{libItem ? displayName(libItem) : item.name}
            {#if fullItem && structuralType(fullItem) === 'weapon' && fullItem.damage}
              <span class="info">{weaponDamageLine(fullItem, true)}</span>
            {:else if fullItem && structuralType(fullItem) === 'armor' && fullItem.armor_class}
              <span class="info">Rüstungsklasse {fullItem.armor_class.base}{fullItem.armor_class.dex_bonus ? ' + Geschicklichkeit' : ''}</span>
            {:else if fullItem?.rarity}
              <span class="info">{formatRarity(fullItem.rarity)}</span>
            {/if}
          </span>
          <span class="weight">{weight > 0 ? `${formatKg(weight)} kg` : ''}</span>
        </div>
      {:else}
        <p class="note">Kein Inventar eingetragen</p>
      {/each}
      {#if character.inventoryNotes}<p class="preformatted">{character.inventoryNotes}</p>{/if}
    </div>
    <div class="money">
      {#each COINS as [key, label, tip] (key)}
        <div class="coin" class:empty={!character.currency[key]}>
          <span class="lbl" use:textTip={tip}>{label}</span><strong>
            <SheetNumber {label} value={character.currency[key]} size="100%"
              onchange={(v) => onPlay({ currency: { ...character.currency, [key]: v } })} /></strong>
        </div>
      {/each}
    </div>
  </div>
</SheetBox>

<ItemTooltip item={hover.item} x={hover.x} y={hover.y} training={hoverTraining} />

<style>
  .layout { display: flex; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
  .items { flex: 1 1 18rem; min-width: 0; columns: 15rem 2; column-gap: 1.4rem; }
  .item {
    display: grid;
    grid-template-columns: 2rem 1fr auto;
    gap: 0.4rem;
    padding: 0.2rem 0;
    border-bottom: 1px dotted var(--border-strong);
    break-inside: avoid;
    font-size: 0.84rem;
  }
  .count, .weight { color: var(--ink-soft); font-size: 0.78rem; }
  .count { text-align: right; cursor: help; }
  .weight { white-space: nowrap; }
  .item-name { min-width: 0; }
  .item-name.linked { cursor: pointer; }
  .item-name.linked:hover { color: var(--red); }
  .info { display: block; font-size: 0.72rem; font-style: italic; color: var(--ink-muted); }

  .money {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    width: 5.5rem;
    padding-left: 0.9rem;
    border-left: 1px dotted var(--border-strong);
  }
  .coin { border: 1px solid var(--ink-soft); border-radius: 5px; padding: 0.1rem 0.3rem 0.2rem; text-align: center; }
  .coin .lbl { display: block; cursor: help; letter-spacing: 0; }
  .coin strong { color: var(--gold); }
  .coin.empty { border-color: var(--border-strong); }
  .coin.empty strong { color: var(--ink-faint); }

  @container card (max-width: 640px) {
    .money { flex-direction: row; width: 100%; padding: 0; border: none; }
    .coin { flex: 1; }
  }
</style>
