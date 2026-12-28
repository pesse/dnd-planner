<script lang="ts">
  import './sheet.css';
  import { int, withSign } from '../../utils/num';
  import { MASTERY_INFO, masteryLabel } from '../../domain/core/itemLabels';
  import { textTip } from '../ui/textTip.svelte';
  import GlossaryTerm from '../ui/GlossaryTerm.svelte';
  import SheetBox from './SheetBox.svelte';
  import {
    attackBonusPartsTip, attackBonusTip, attackDamagePartsTip, attackDamageTip,
  } from '../../services/characterSheetTips';
  import { attackBaseDice, attackBonusParts, attackDamageParts, computeAttackBonus, computeAttackDamage } from '../../services/attackCalc';
  import { rollDamage } from '../../services/dice/diceTray.svelte';
  import { isRollable } from '../../services/dice/rollMath';
  import { rollSheetCheck } from '../../services/sheetRolls';
  import type { AttackCalcContext } from '../../services/attackContext';
  import type { WeaponMastery } from '../../schemas/vocabulary';
  import type { Character } from '../../schemas/characterSchema';
  import { attackCountOf, attackCountTip, ownWeaponNotes, type AttackFootnote } from '../../domain/derived/attackEffects';
  import { attackFootnoteHtml, attackOriginIcon, attackOriginOf } from '../../services/attackOrigin';

  let { character, masteryOf, attackCtx, attackNotes }: {
    character: Character;
    masteryOf: (name: string) => WeaponMastery | undefined;
    /** null, solange Bibliotheken und Merkmale laden — dann stehen die gespeicherten Werte. */
    attackCtx: AttackCalcContext | null;
    /** Leer ohne erweiterten Bereich. */
    attackNotes: AttackFootnote[];
  } = $props();

  /** Zauber mit „SG 15“ haben keinen Angriffswurf, dort würfelt das Ziel. */
  const hits = (bonus: string): boolean => /^[+-]?\d+$/.test(bonus.trim());
  const attack = (name: string, bonus: string) => rollSheetCheck(character, { title: name, attack: name, bonus: int(bonus) });

  const ownNotes = $derived(character.attacks.map((a) => ownWeaponNotes(a, attackCtx?.declared)));
</script>

<SheetBox title="Waffen &amp; Angriffszauber">
  {#if character.attacks.length}
    <table class="attack-table">
      <thead><tr><th>Angriff</th><th>Reichweite</th><th>Bonus</th><th>Schaden</th></tr></thead>
      <tbody>
        {#each character.attacks as atk, i}
          {@const atkMastery = masteryOf(atk.name)}
          {@const calc = atk.auto && attackCtx}
          {@const bonus = calc ? computeAttackBonus(atk, calc) : atk.bonus}
          {@const damage = calc ? computeAttackDamage(atk, calc) : atk.damage}
          {@const dice = calc ? attackBaseDice(atk, calc) : ''}
          {@const origin = attackOriginOf(atk)}
          {@const count = attackCountOf(atk, attackCtx?.declared)}
          <tr>
            <td>
              {#if origin}{@html attackOriginIcon(origin)}{/if}{#if hits(bonus)}<button type="button" class="roll-btn" title="Angriffswurf" onclick={() => attack(atk.name, bonus)}>{atk.name}</button>{:else}{atk.name}{/if}
              {#if atkMastery}
                <span class="mastery-tag" use:textTip={MASTERY_INFO[atkMastery].descDe}>{masteryLabel(atkMastery)}</span>
              {/if}
              {#if atk.note?.trim()}
                <span class="attack-note">{atk.note}</span>
              {/if}
              {#each ownNotes[i] ?? [] as n (n.text)}
                <span class="attack-note">{@html attackFootnoteHtml(n)}</span>
              {/each}
            </td>
            <td>{#if atk.range === 'Nah'}<GlossaryTerm term="Nahkampfreichweite">Nah</GlossaryTerm>{:else}{atk.range || '—'}{/if}</td>
            <td class="has-tip">
              {#if hits(bonus)}<button type="button" class="roll-btn num" aria-label="{atk.name}: Angriffswurf" onclick={() => attack(atk.name, bonus)}>{withSign(bonus)}</button>{:else}{bonus}{/if}{#if count}<span class="attack-count" use:textTip={attackCountTip(count)}>{count.count}×</span>{/if}
              <span class="tip tip-right">{@html calc
                ? attackBonusPartsTip(attackBonusParts(atk, calc), bonus)
                : attackBonusTip(atk.bonus)}</span>
            </td>
            <td class="has-tip">
              {#if isRollable(damage)}<button type="button" class="roll-btn num" aria-label="{atk.name}: Schaden würfeln" onclick={() => rollDamage(atk.name, damage)}>{damage}</button>{:else}{damage}{/if} {atk.type}
              <span class="tip tip-right">{@html calc && dice
                ? attackDamagePartsTip(attackDamageParts(atk, calc), dice, damage, atk.type)
                : attackDamageTip(damage, atk.type)}</span>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#each attackNotes as note (note.text)}<p class="attack-footnote">{@html attackFootnoteHtml(note)}</p>{/each}
  {:else}
    <p class="note">Keine Angriffe eingetragen</p>
  {/if}
</SheetBox>

<style>
  .attack-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
  }
  .attack-table th {
    text-align: left;
    color: var(--ink-muted);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 0 0.3rem 0.15rem;
    border-bottom: 1px solid var(--border-strong);
  }
  .attack-table td { padding: 0.25rem 0.3rem; color: var(--ink); border-bottom: 1px dotted var(--border-strong); }
  .attack-footnote { margin: 0.3rem 0.3rem 0; font-size: 0.75rem; color: var(--ink-muted); }
  .attack-footnote :global(b) { color: var(--ink-soft); }
  .attack-footnote :global(.atk-origin), table :global(.atk-origin) { display: inline-block; width: 0.9em; margin-right: 0.3rem; vertical-align: -0.1em; color: var(--ink-muted); }
  .attack-footnote :global(.atk-origin svg), table :global(.atk-origin svg) { display: block; }
  table :global(.atk-origin-spell) { color: var(--arcane); }

  .attack-table .roll-btn { padding: 0.1rem 0.2rem; margin: -0.1rem -0.2rem; }
  .attack-table .num { font-weight: 700; }
  .attack-count { margin-left: 0.3rem; font-size: 0.7rem; font-weight: 600; color: var(--copper); cursor: help; }

  .attack-note {
    display: block;
    font-size: 0.68rem;
    font-style: italic;
    color: var(--ink-muted);
  }

  /* Waffenbeherrschung: kleine Pille hinter dem Angriffsnamen. */
  .mastery-tag {
    display: inline-block; margin-left: 0.3rem;
    border: 1px solid color-mix(in srgb, var(--copper) 45%, transparent);
    border-radius: 99px; padding: 0 0.35rem;
    font-size: 0.65rem; color: var(--copper); cursor: help; vertical-align: middle;
  }
</style>
