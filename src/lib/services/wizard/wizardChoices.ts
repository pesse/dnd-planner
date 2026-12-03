/**
 * Deterministische Merkmalswahlen und ihre Rider — reine Ableitungen über den Wizard-Zustand,
 * frei von `$state` und damit unverändert aus reaktiven Gettern aufrufbar.
 */
import {
  spellAccessChoices, spellAccessGrantOf, spellAccessPartChoice, spellAccessParts, spellListChoiceId,
  type SpellAccessGrant,
} from '../../domain/spellcasting/access';
import { isSpellAccessFeature } from '../../domain/declaration/casting';
import { expertiseChoices, expertiseRiders } from '../../domain/declaration/expertise';
import { skillProficiencyChoices, skillProficiencyRiders } from '../../domain/declaration/skillProficiency';
import { savingThrowProficiencyChoices, savingThrowProficiencyRiders } from '../../domain/declaration/savingThrowProficiency';
import { languageChoices, languageRiders } from '../../domain/declaration/languages';
import { toolProficiencyChoices, toolProficiencyRiders, type ToolItem } from '../../domain/declaration/toolProficiency';
import { abilityIncreaseChoices, abilityIncreaseRiders } from '../../domain/declaration/abilityIncrease';
import { optionListChoices, optionListRiders } from '../../domain/declaration/optionList';
import { declaredGrantRiders } from '../../domain/declaration/grants';
import { characterPropertyChoices } from '../../domain/core/characterProperties';
import type { AnalysisChoice } from '../../domain/core/analysisTypes';
import type { DeclaredAnswer } from '../../domain/core/declaredChoice';
import type { DeclaredFeature } from '../../domain/declaredFeature';
import type { FeatureRider } from '$lib/schemas/levelUp';

/**
 * Liste und Attribut eines Merkmals, das zaubern lässt, ohne Talent-Zugang zu sein
 * (Elfen-, Gnomenabstammung). Dieselbe Herleitung wie die Plätze der Merkmalsleiste
 * (`collectChoiceSlots`) — sonst bliebe dort nach dem Wizard eine Wahl offen.
 */
function castingPartChoices(declared: DeclaredFeature[]): AnalysisChoice[] {
  return declared
    .filter((f) => !isSpellAccessFeature(f))
    .flatMap((f) => {
      const grant = spellAccessGrantOf(f);
      return grant ? spellAccessParts(grant).map((part) => spellAccessPartChoice(grant, part)) : [];
    });
}

/**
 * Hängt reaktiv an `declaredAnswers`: erst die beantwortete Zauberliste macht aus dem
 * Kontingent eine benutzbare Zauber-Wahl (der Bibliotheks-Filter hängt daran).
 */
export function wizardDeclaredChoices(params: {
  spellAccess: SpellAccessGrant[];
  declaredAnswers: DeclaredAnswer[];
  declared: DeclaredFeature[];
  proficientSkills: string[];
  /** Fest gewährte Rettungswurf-Übungen (Klasse), englische SRD-Namen. */
  proficientSaves: string[];
  sizeChoice: AnalysisChoice | null;
  /** Optionen der Werkzeug-Wahl, aus `items/tools/`; leer = Freitext. */
  tools: ToolItem[];
}): AnalysisChoice[] {
  const { spellAccess, declaredAnswers, declared, proficientSkills, sizeChoice } = params;
  const spells = spellAccess.flatMap((grant) => {
    const answer = declaredAnswers.find((a) => a.id === spellListChoiceId(grant))?.choice ?? '';
    return spellAccessChoices(grant, answer);
  });
  // EIN Durchgang über alle Herkünfte: beide Builder liefern `null` für Merkmale des
  // jeweils anderen `kind`, ein Vorsortieren wäre ein zweiter Filter.
  const branches = optionListChoices(declared);
  // Auf Stufe 1 hat nichts Expertise — der dritte Parameter ist bewusst leer.
  const expertise = expertiseChoices(declared, proficientSkills, []);
  // Gegenschnitt; die andere Form (`skills.choose`) führt daneben der Fertigkeitsschritt.
  const skillProf = skillProficiencyChoices(declared, proficientSkills);
  const saves = savingThrowProficiencyChoices(declared, params.proficientSaves);
  const languages = languageChoices(declared);
  const tools = toolProficiencyChoices(declared, params.tools);
  const abilities = abilityIncreaseChoices(declared);
  // Deklarierte Grundeigenschaften; `sizeChoice` daneben ist der Parser-Fallback für
  // Spezies ohne Deklaration und liefert für eine redigierte nichts mehr.
  const properties = characterPropertyChoices(declared);
  return [
    ...(sizeChoice ? [sizeChoice] : []), ...properties, ...branches, ...castingPartChoices(declared),
    ...expertise, ...skillProf, ...saves, ...languages, ...tools, ...abilities, ...spells,
  ];
}

/**
 * `declaredGrantRiders` steht getrennt neben den Wahl-Ridern, weil die Rider einer Zweigwahl
 * die Grants der GEWÄHLTEN OPTION tragen und das unbedingte `grants` des Merkmals nicht
 * ersetzen dürfen.
 */
export function wizardRiders(params: {
  declared: DeclaredFeature[];
  declaredAnswers: DeclaredAnswer[];
}): FeatureRider[] {
  const { declared, declaredAnswers } = params;
  const answerOf = (id: string): string => declaredAnswers.find((a) => a.id === id)?.choice ?? '';
  return [
    ...declaredGrantRiders(declared),
    // Stufe 1: nur die erste Zeile einer Options-Zauberliste greift (Elfenabstammung).
    ...optionListRiders(declared, answerOf, 1),
    ...expertiseRiders(declared, answerOf),
    ...skillProficiencyRiders(declared, answerOf),
    ...savingThrowProficiencyRiders(declared, answerOf),
    ...languageRiders(declared, answerOf),
    ...toolProficiencyRiders(declared, answerOf),
    ...abilityIncreaseRiders(declared, answerOf),
  ];
}

/**
 * Die Antworten, die in den Charakter gehen: nur auf Wahlen, die es gerade gibt, und nur
 * Optionen, die sie gerade anbieten. Eine Antwort auf eine verschwundene Wahl bleibt im
 * Wizard stehen, falls der Spieler die Grundwahl zurückdreht.
 */
export function wizardAnswers(
  choices: AnalysisChoice[],
  raw: Record<string, string[]>,
  /** Antworttext einer `spell-pick`-Wahl; leer, wenn ein Zauber-Block sie führt. */
  spellPickText: (choice: AnalysisChoice) => string,
): DeclaredAnswer[] {
  return choices
    .map((ch) => ({
      id: ch.id,
      choice: ch.type === 'spell-pick' ? spellPickText(ch) : validAnswer(ch, raw[ch.id] ?? []).join(', '),
    }))
    .filter((a) => a.choice.trim());
}

function validAnswer(ch: AnalysisChoice, values: string[]): string[] {
  // Ohne Optionsliste ist die Wahl Freitext (Werkzeug ohne Bibliothek).
  if (ch.type === 'text' || !ch.options.length) return values;
  const offered = values.filter((v) => ch.options.includes(v));
  if (ch.type === 'choice') return offered.slice(0, 1);
  return ch.max > 0 ? offered.slice(0, ch.max) : offered;
}
