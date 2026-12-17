/** Charakter → Haupt-Datenblatt: was man ihm ansieht, ohne Werte, Angriffe oder Inventar. */
import type { Character } from '../../schemas/characterSchema';
import type { CharacterCard, SharedImage } from '../../schemas/sharing';
import { MONSTER_SIZES } from '../../schemas/vocabulary';

export function characterCard(character: Character, portrait?: SharedImage): CharacterCard {
  const p = character.personal;
  const classes = character.classes.map((c) => ({ name: c.name, subclassName: c.subclassName ?? '', level: c.level }));
  const species = [character.species.name || character.race, character.species.subspeciesName].filter(Boolean).join(' – ');
  return {
    uid: character.uid,
    name: character.name,
    playerName: character.playerName,
    species,
    background: character.backgroundRef.name || character.background,
    classes,
    totalLevel: classes.reduce((sum, c) => sum + c.level, 0),
    appearance: {
      description: p.aussehen,
      age: p.alter,
      size: MONSTER_SIZES[p.sizeCat as keyof typeof MONSTER_SIZES] ?? p.sizeCat,
      height: p.koerpergroesse,
      weight: p.gewicht,
      eyes: p.augenfarbe,
      hair: p.haarfarbe,
      skin: p.hautfarbe,
    },
    ...(portrait ? { portrait } : {}),
  };
}
