/** Zahlenformate der Gegenstands-Anzeige: Münzen, Seltenheit, Schaden, Einstimmung. */
import { COST_UNIT_LABELS, DAMAGE_TYPE_LABELS, RARITY_LABELS } from '../domain/core/itemLabels';
import { formatDamageDice } from '$lib/utils/dice';

type DamageRef = { damage_dice: string; damage_type: { index: string; name: string } };

export function formatCost(cost: { quantity: number; unit: string }): string {
  return `${cost.quantity} ${COST_UNIT_LABELS[cost.unit] ?? cost.unit}`;
}

export function formatRarity(rarity: { name: string } | undefined): string {
  if (!rarity) return '—';
  return RARITY_LABELS[rarity.name] ?? rarity.name;
}

/**
 * Kurze Schadenszeile einer Waffe („1W8 Stich"), wie sie neben dem Inventareintrag steht.
 * `twoHanded` hängt den zweihändigen Würfel an — der NPC-Bogen zeigt ihn bewusst nicht.
 */
export function weaponDamageLine(
  item: { damage?: DamageRef; two_handed_damage?: DamageRef },
  twoHanded = false,
): string {
  if (!item.damage) return '';
  const typeKey = item.damage.damage_type.index;
  const typeLabel = (DAMAGE_TYPE_LABELS[typeKey] ?? item.damage.damage_type.name).replace('schaden', '');
  let out = `${formatDamageDice(item.damage.damage_dice)} ${typeLabel}`;
  if (twoHanded && item.two_handed_damage) out += ` / ${formatDamageDice(item.two_handed_damage.damage_dice)}`;
  return out;
}

/** Wirkung des `magic_bonus`: bei Waffen auf Angriff und Schaden, bei Rüstung und Schild auf die RK. */
export function magicBonusText(item: { magic_bonus?: number }, kind: 'weapon' | 'armor'): string | null {
  if (!item.magic_bonus) return null;
  const sign = item.magic_bonus > 0 ? '+' : '−';
  return `${sign}${Math.abs(item.magic_bonus)} ${kind === 'weapon' ? 'auf Angriff & Schaden' : 'auf die RK'}`;
}

/** „Einstimmung durch einen Paladin"; das englische `attunement_by` nur, solange die Übersetzung fehlt. */
export function attunementText(item: { attunement?: boolean; attunement_by?: string | null; attunement_by_de?: string }): string {
  if (!item.attunement) return '';
  if (item.attunement_by_de) return `Einstimmung ${item.attunement_by_de}`;
  return item.attunement_by ? `Einstimmung (${item.attunement_by})` : 'Einstimmung';
}
