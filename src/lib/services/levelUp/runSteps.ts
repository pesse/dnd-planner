/**
 * Die Schritte eines Aufstiegs, die Eingaben VORBELEGEN. Was die Eingaben bewirken, leitet
 * `effects.svelte.ts` ab.
 */
import { levelUpPools } from './pools';
import { presetOptionPicks } from './inputs';
import { getItemsByDir } from '../../libraries/itemLibrary';
import type { LevelUpQuestion } from '../../schemas/levelUp';
import { spellInfoByKey } from '../../domain/spells';
import type { Character } from '../../schemas/characterSchema';
import type { LevelUpChoices } from './choices.svelte';
import type { LevelUpEffects } from './effects.svelte';
import type { LevelUpRunState } from './runState';
import type { RulesContext } from '../../domain/rulesContext';

export interface RunStepsDeps {
  st: LevelUpRunState;
  choices: LevelUpChoices;
  effects: LevelUpEffects;
  character: Character;
  /** Der Stand, gegen den dieser Lauf rechnet. */
  rules: () => Promise<RulesContext>;
}

export function createRunSteps(ctx: RunStepsDeps) {
  const { st, choices, effects } = ctx;

  const spellOf = (key: string) => spellInfoByKey(st.spellLib, key);

  function initDecisions() {
    // Bestehende Antworten ERHALTEN; nur für neue Fragen Defaults setzen.
    const a: Record<string, string | string[]> = { ...st.answers };
    for (const q of effects.decisions) {
      if (q.id in a) continue;
      if (q.type === 'multiselect' || q.type === 'spell-picker') a[q.id] = [];
      else if (q.type === 'choice') a[q.id] = q.defaultValue || q.options[0]?.value || '';
      else a[q.id] = q.defaultValue ?? '';
    }
    st.answers = a;
  }

  /**
   * Bewusst LEER vorbelegen statt auf die erste Option: der Spieler soll jede Wahl aktiv
   * treffen, sonst stünde etwa eine folgenreiche Landart stillschweigend fest.
   */
  function initFeatureChoices(questions: LevelUpQuestion[]) {
    const a: Record<string, string | string[]> = { ...st.answers };
    for (const q of questions) {
      if (q.id in a) continue;
      a[q.id] = q.type === 'multiselect' || q.type === 'spell-picker' ? [] : '';
    }
    st.answers = a;
  }

  /**
   * Die deklarierten Wahlen der Basis-Merkmale leer vorbelegen und die Options-Pools lesen.
   * Die Pools hängen an der Subklasse, also erst hier: eine JETZT gewählte steht davor noch
   * nicht am Charakter.
   */
  async function runDeclaredChoices() {
    // VOR `initFeatureChoices`: die Werkzeug-Wahl ist mit Optionen ein `multiselect` und ohne
    // ein Freitext — die Vorbelegung unterscheidet [] von ''.
    if (!st.toolLib.length) st.toolLib = await getItemsByDir('tools').catch(() => []);
    initFeatureChoices(choices.baseChoiceQs);

    const d = st.delta!;
    st.optionPicks = [...(ctx.character.optionPicks ?? [])];
    st.optionPools = levelUpPools(
      {
        sourceKey: d.sourceKey,
        subclassKey: st.chosenSubclass?.key || d.subclassKey,
        name: d.klasseName,
      },
      st.optionPicks,
      d.fromLevel,
      d.toLevel,
      await ctx.rules(),
    );
    if (st.preset) st.optionPicks = presetOptionPicks(st.preset, st.optionPools, st.optionPicks);
  }

  function gatherLearned(): { key: string; name: string; level: number }[] {
    if (!effects.decisions.some((d) => d.id === 'learned_spells')) return [];
    return ((st.answers['learned_spells'] as string[]) ?? [])
      .map((key) => { const info = spellOf(key); return info ? { key, name: info.name, level: info.level } : null; })
      .filter((x): x is { key: string; name: string; level: number } => !!x);
  }
  function gatherCantrips(): { key: string; name: string }[] {
    return ((st.answers['cantrips'] as string[]) ?? [])
      .map((key) => { const info = spellOf(key); return info ? { key, name: info.name } : null; })
      .filter((x): x is { key: string; name: string } => !!x);
  }

  return { initDecisions, initFeatureChoices, runDeclaredChoices, gatherLearned, gatherCantrips, spellOf };
}
