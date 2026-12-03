<script lang="ts">
  import { SKILL_DEFS, skillSheetKey } from '../schemas/skills';
import { mod } from '../schemas/abilities';
  import type { Character } from '../schemas/characterSchema';
  import type { SkillName } from '../schemas/vocabulary';
  import type { PendingCharacterUpgrade } from '../schemas/characterUpgrades';
  import {
    collectLegacyFixes,
    type LegacyFix, type LegacyFixKind, type LegacyLinkTarget, type LegacyLinkLibraries,
  } from '../services/characterLegacyLinks';
  import { collectGrants, type CollectedGrants } from '../domain/core/proficiencyGrants';
  import { loadRulesContext } from '../libraries/loadRulesContext';
  import { masteryOffer, type MasteryOffer } from '../services/weaponMastery';
  import { attunementLimit } from '../domain/core/wornItems';
  import { optionPoolOffers, type OptionPoolOffer } from '../domain/declaration/optionPool';
  import { matchItem } from '../domain/items';
  import { abilityMods, attackContext, computeSkills } from '../services/characterFormFields';
  import { createHpBasis } from '../services/hitPointBasis.svelte';
  import { hpDerivation } from '../services/hitPointDerivation';
  import { combatTips, hpTip } from '../services/characterSheetTips';
  import { abilityKeyOf, abilityRecordOf } from '../schemas/abilities';
  import { createCharacterFormState } from '../services/characterFormState.svelte';
  import { characterAssetUrl } from '../services/characterSideFiles.svelte';
  import { createCharacterAbilities } from '../services/characterAbilities.svelte';
  import { createArmorClassTip } from '../services/armorClassTip.svelte';
  import { combatFallbacks } from '../services/combatFallbacks';
  import { armorClassHints, combatOverrides, storedCombatValues } from '../services/combatOverrides';
  import { hpMaxTotal } from '../services/hitPoints';
  import { effectiveProficiencyBonus } from '../domain/core/classProgression';
  import { characterDefenses } from '../services/defenses';
  import { wornItemsIn } from '../domain/core/wornItems';
  import { createOwnedGrantFeatures } from '../services/ownedGrantFeatures.svelte';
  import { attackFootnoteLines, declaredAttackEffects } from '../services/attackEffects';
  import { spellAttackOptions, spellAttackSourceOf, spellRiderOptions, spellRiderSources } from '../services/spellAttacks';
  import { checkSources } from '../services/abilityChecks';
  import { castingInput, createFormCasting } from '../services/characterFormCasting.svelte';
  import type { FormLibraries } from '../services/characterFormLibraries.svelte';
  import { classifyChange, diffMark, type DiffDir } from '../utils/diffHighlight';
  import WeaponMasteryPicker from './pickers/WeaponMasteryPicker.svelte';
  import OptionPoolPicker from './pickers/OptionPoolPicker.svelte';
  import UpgradeBanner from './characterForm/UpgradeBanner.svelte';
  import GeneralSection from './characterForm/GeneralSection.svelte';
  import AbilityTable from './characterForm/AbilityTable.svelte';
  import CombatFields from './characterForm/CombatFields.svelte';
  import CombatOverrides from './characterForm/CombatOverrides.svelte';
  import SkillGrid from './characterForm/SkillGrid.svelte';
  import AttackTable from './characterForm/AttackTable.svelte';
  import DefenseFields from './characterForm/DefenseFields.svelte';
  import FeatureTextFields from './characterForm/FeatureTextFields.svelte';
  import PinnedFeatureList from './characterForm/PinnedFeatureList.svelte';
  import ImageField from './characterForm/ImageField.svelte';
  import PersonalFields from './characterForm/PersonalFields.svelte';
  import TagEditor from './characterForm/TagEditor.svelte';
  import { suggestLanguages, suggestTools, toolSuggestions } from '../services/characterTagSuggestions';
  import ProficiencyFields from './characterForm/ProficiencyFields.svelte';
  import CurrencyRow from './characterForm/CurrencyRow.svelte';
  import InventoryTable from './characterForm/InventoryTable.svelte';
  import { itemTrainingNote } from '../services/itemProficiency';
  import EquipmentFigure from './character/EquipmentFigure.svelte';
  import SpellBlock from './characterForm/SpellBlock.svelte';
  import ResourcePools from './characterForm/ResourcePools.svelte';
  import EditSectionTabs from './characterForm/EditSectionTabs.svelte';
  import { changedSections, type EditSectionId } from '../services/characterEditSections';
  import './characterForm/form.css';

  // `character.features` spiegelt das Formular NICHT zurück: das Ledger gehört der
  // Merkmals-Seitenleiste. Genau ein Schreiber — sonst überschriebe der nächste
  // Tastendruck hier jede Leisten-Änderung.
  let { character = $bindable(), section = $bindable('general'), dirPath, libs, saved, pendingUpgrade, upgradeAccepted = false, onAcceptUpgrade }: {
    character: Character;
    /** Vom Bogen gehalten: übersteht den Remount bei `editor.apply`. */
    section?: EditSectionId;
    dirPath: string;
    /** Vom Bogen gehalten, nicht hier erzeugt: das Formular wird bei jedem Draft-Swap neu montiert. */
    libs: FormLibraries;
    saved?: Character | null;
    /** Schema-Rückstand der DATEI, nicht des Drafts. */
    pendingUpgrade?: PendingCharacterUpgrade | null;
    upgradeAccepted?: boolean;
    onAcceptUpgrade?: () => void;
  } = $props();

  const mirror = createCharacterFormState(() => character, () =>
    abilities.loadedEffects && declared ? { worn: abilities.loadedEffects, declared, checks, spellOf } : null);
  const form = mirror.fields;
  const figureUrl = characterAssetUrl(() => dirPath, () => form.figureFile);

  const abilities = createCharacterAbilities(() => form, () => libs);
  const owned = createOwnedGrantFeatures(() => ({ species: form.species, classes: form.classes, features: character.features, backgroundRef: form.backgroundRef, optionPicks: form.optionPicks }));
  const toolTags = $derived(toolSuggestions(libs.itemsByDir.tools ?? []));
  // Der Zauberblock UND der Umzug der Altform lesen dieselbe Auflösung.
  const casting = createFormCasting(() => castingInput(form, character.features ?? [], character.spells, abilities.effects));
  const spellRiders = $derived(casting.current ? spellRiderSources(casting.current.state, libs.spellIndex, form.attackRiderSpells) : []);
  const derivedDefenses = $derived(characterDefenses(owned.current ?? [], effectiveProficiencyBonus(form), wornItemsIn(libs.itemIndex, form.inventory)));
  const attackNotes = $derived(attackFootnoteLines(wornItemsIn(libs.itemIndex, form.inventory), owned.current ?? [], spellRiders));
  const riderChoices = $derived(casting.current ? spellRiderOptions(casting.current.state, libs.spellIndex) : []);
  const spellAttackChoices = $derived(casting.current ? spellAttackOptions(casting.current.state, libs.spellIndex) : []);
  // Scheitert das Laden der Merkmale, rechnen die Angriffe ohne sie, statt den Draft nie zu füllen.
  const declared = $derived(libs.itemsLoaded && (owned.current || owned.failed)
    ? declaredAttackEffects(libs.itemIndex, form.inventory, owned.current ?? [], spellRiders)
    : null);
  const spellOf = $derived(spellAttackSourceOf(libs.spellIndex));
  const mods = $derived(abilityMods(form, abilities.effects));
  const checks = $derived(checkSources(owned.current ?? []));
  const skills = $derived(computeSkills(form, abilities.effects, checks));

  // Angriffe entstehen an zwei Stellen: im Waffen-Picker der Angriffstabelle und am ⚔ einer
  // Inventarzeile — beide rechnen mit demselben Kontext.
  const weaponCtx = $derived({
    ...attackContext(form, abilities.effects, declared ?? undefined, spellOf),
    proficiencies: form.proficiencies,
    weaponByName: (n: string) => matchItem(libs.itemIndex, { name: n }),
  });

  const dirOf = (o: unknown, n: unknown): DiffDir => (saved ? classifyChange(o, n) : 'none');
  const changed = $derived(changedSections(saved, $state.snapshot(character) as Character));

  // Der offene Klassen-Picker liegt in GeneralSection, nicht hier — `applyFix` schließt ihn
  // über dasselbe `$bindable`-Feld.
  let editingClassRow = $state(-1);

  // Im Editor NUR Herkunfts-ANZEIGE (◆) — das aktive „Übernehmen" gehört in
  // Erstellung und Level-Up.
  let grants = $state<CollectedGrants | null>(null);

  // Nur die LINKS sind Abhängigkeit — nicht die Häkchen, sonst lüde es bei jedem Klick neu.
  // Die Talent-Links kommen aus dem Draft, damit die ◆-Marker nachziehen, sobald die
  // Seitenleiste ein Talent ergänzt; kein Read-after-Write, sie schreibt hier nichts.
  const grantLinks = $derived.by(() => ({
    classes: form.classes.map((c) => ({ sourceKey: c.sourceKey, name: c.name, subclassKey: c.subclassKey })),
    species: { sourceKey: form.species.sourceKey, subspeciesKey: form.species.subspeciesKey },
    backgroundRef: { sourceKey: form.backgroundRef.sourceKey },
    features: character.features.filter((e) => !e.choice.trim()).map((f) => ({ sourceKey: f.sourceKey, name: f.name })),
  }));

  $effect(() => {
    const input = grantLinks;
    let cancelled = false;
    void loadRulesContext()
      .then((ctx) => collectGrants(input, ctx))
      .then((g) => { if (!cancelled) grants = g; })
      .catch(() => { if (!cancelled) grants = null; });
    return () => { cancelled = true; };
  });

  const grantMarks = $derived.by(() => {
    const marks = new Map<string, string[]>();
    const add = (en: SkillName, label: string) => {
      const key = skillSheetKey(en);
      marks.set(key, [...(marks.get(key) ?? []), label]);
    };
    for (const g of grants?.skills ?? []) add(g.value, g.source.label);
    for (const c of grants?.choices ?? []) {
      const options = c.from.length ? c.from : SKILL_DEFS.map((d) => d.en);
      for (const en of options) add(en, `${c.source.label} (Wahl)`);
    }
    return marks;
  });

  function grantSourcesFor(entries: { value: string; source: { label: string } }[] | undefined, value: string): string {
    return (entries ?? []).filter((e) => e.value === value).map((e) => e.source.label).join(' · ');
  }

  // Anders als beim Grant-Panel sind die Übungs-Häkchen hier EINGABE: ein Klick auf
  // „Kriegswaffen" ändert die wählbaren Waffen sofort.
  let mastery = $state<MasteryOffer | null>(null);

  const masteryInput = $derived.by(() => ({
    classes: form.classes.map((c) => ({ sourceKey: c.sourceKey, name: c.name, level: c.level })),
    features: character.features.map((f) => ({ sourceKey: f.sourceKey })),
    proficiencies: {
      simpleWeapons: form.proficiencies.simpleWeapons,
      martialWeapons: form.proficiencies.martialWeapons,
      individualWeapons: [...form.proficiencies.individualWeapons],
    },
  }));

  $effect(() => {
    const input = masteryInput;
    let cancelled = false;
    void masteryOffer(input)
      .then((o) => { if (!cancelled) mastery = o; })
      .catch(() => { if (!cancelled) mastery = null; });
    return () => { cancelled = true; };
  });

  let pools = $state<OptionPoolOffer[]>([]);

  const poolInput = $derived.by(() => ({
    classes: form.classes.map((c) => ({
      sourceKey: c.sourceKey, subclassKey: c.subclassKey, name: c.name, level: c.level,
    })),
  }));

  $effect(() => {
    const input = poolInput;
    let cancelled = false;
    void loadRulesContext()
      .then((rules) => optionPoolOffers(input, rules))
      .then((o) => { if (!cancelled) pools = o; })
      .catch(() => { if (!cancelled) pools = []; });
    return () => { cancelled = true; };
  });

  const hpBasis = createHpBasis(
    () => ({ species: form.species, classes: form.classes, features: character.features, backgroundRef: form.backgroundRef }),
    () => abilities.resolved.con,
  );
  const hpInput = $derived({ hpMax: form.hpMax, hpDiceTotal: form.hpDiceTotal ?? undefined, combatAdjustments: form.combatAdjustments });
  const hpTipHtml = $derived(
    hpBasis.current ? hpTip(hpDerivation(hpInput, hpBasis.current, abilities.resolved.con, hpBasis.sources)) : '',
  );

  const acTip = createArmorClassTip(
    () => ({ ac: form.ac, inventory: form.inventory, combatAdjustments: form.combatAdjustments }),
    () => libs,
    () => abilities.resolved,
    () => owned.current,
  );
  const fallbacks = $derived(combatFallbacks({
    ...form,
    acTotal: acTip.total,
    hpTotal: hpBasis.current && hpMaxTotal(hpInput, hpBasis.current),
    features: owned.current,
    mods: abilityRecordOf((k) => mod(abilities.resolved[k].score)),
  }));
  const tips = $derived(combatTips(form, fallbacks));
  // Erst mit allen Bibliotheken: ein halb gerechneter Wert böte die falsche Abweichung an.
  const overrides = $derived(libs.itemsLoaded && owned.current && hpBasis.current
    ? combatOverrides({
      stored: storedCombatValues(form),
      fb: fallbacks,
      hpDiceTotal: form.hpDiceTotal ?? undefined,
      acHints: armorClassHints(libs.itemIndex, form.inventory),
    })
    : []);


  // Erkennung UND Verlinkung liegen in `services/characterLegacyLinks.ts`; hier bleiben
  // nur der mutierte Zustand und der UI-Nachlauf.
  const legacyTarget = $derived<LegacyLinkTarget>({
    classes: form.classes,
    legacyClassLevel: mirror.legacyClassLevel,
    species: form.species,
    backgroundRef: form.backgroundRef,
    inventory: form.inventory,
    features: character.features,
    optionPicks: form.optionPicks,
    spells: character.spells,
    dropSpells: () => { delete character.spells; },
    spellcasting: form.spellcasting,
    proficiencies: form.proficiencies,
    attacks: form.attacks,
    weaponCtx,
    hpMax: form.hpMax,
    hpDiceTotal: form.hpDiceTotal ?? undefined,
    combatAdjustments: form.combatAdjustments,
    splitHitPoints: (total) => { form.hpDiceTotal = total; form.hpMax = ''; },
  });
  const legacyLibraries = $derived<LegacyLinkLibraries>({
    classes: libs.classes, species: libs.species, backgrounds: libs.backgrounds,
    items: libs.itemIndex, casting: casting.current, spells: libs.spellIndex, pools,
    hpBasis: hpBasis.current,
  });
  const legacyFixes = $derived(collectLegacyFixes(legacyTarget, legacyLibraries));
  const fixOf = (kind: LegacyFixKind) => legacyFixes.find((f) => f.kind === kind);
  // Verknüpfen zuerst: es schreibt das Gewicht schon in kg, die Umrechnung bliebe dann leer.
  const inventoryFix = $derived(fixOf('inventory') ?? fixOf('inventoryWeight'));
  const attackFixes = $derived(legacyFixes.filter((f) => f.kind === 'attacks' || f.kind === 'spellAttacks' || f.kind === 'attackMagic'));

  /** `race`/`background` sind abgeleitete Anzeige-Strings — auch fürs PDF. */
  function applyFix(fix: LegacyFix | undefined) {
    if (!fix) return;
    fix.apply();
    switch (fix.kind) {
      case 'classes': editingClassRow = -1; break;
      case 'species': form.race = form.species.name; break;
      case 'background': form.background = form.backgroundRef.name; break;
      case 'spells': form.spellcasting = { ...form.spellcasting }; break;
    }
  }

  /**
   * Der Schema-Stempel der DATEI fasst den Draft nicht an und läuft darum über
   * `onAcceptUpgrade`, sonst bliebe die Speichern-Leiste unerreichbar.
   */
  function applyAllFixes() {
    for (const fix of legacyFixes) applyFix(fix);
    if (pendingUpgrade) onAcceptUpgrade?.();
  }
</script>

<div class="edit-form">
  <UpgradeBanner {pendingUpgrade} {upgradeAccepted} fixLabels={legacyFixes.map((f) => f.label)} onapply={applyAllFixes} />

  <EditSectionTabs bind:active={section} {changed} />

  {#if section === 'general'}
    <GeneralSection
      {form} {saved} {dirOf} {libs} {fixOf} onApplyFix={applyFix}
      bind:editingClassRow
    />

    <div class="stats-cols">
      <section>
        <h3>Attribute &amp; Rettungswürfe</h3>
        <AbilityTable
          bind:abilities={form.abilities}
          bind:saveProfs={form.saveProfs}
          resolved={abilities.resolved}
          {mods}
          proficiencyBonus={effectiveProficiencyBonus(form)}
          saveSourceOf={(key) => grantSourcesFor(
            grants?.savingThrows?.map((g) => ({ ...g, value: abilityKeyOf(g.value) ?? g.value })),
            key,
          )}
          scoreDirOf={(key, value) => dirOf(saved?.abilities?.[key], value)}
          saveDirOf={(key, value) => dirOf(saved?.saveProfs?.[key], value)}
        />
      </section>

      <section>
        <h3>Kampfwerte</h3>
        <CombatFields {form} {fallbacks} {tips} {saved} {dirOf} {hpTipHtml} acTipHtml={acTip.html} />
        <CombatOverrides {form} {overrides} {saved} {dirOf} />
      </section>
    </div>

    <section>
      <h3>Fertigkeiten</h3>
      <SkillGrid
        skillFlags={form.skillFlags}
        bind:alleskoenner={form.alleskoenner}
        computed={skills}
        {grantMarks}
        {saved}
        {dirOf}
      />
    </section>

    <div class="stats-cols">
      <section>
        <h3>Sprachen</h3>
        <TagEditor values={form.languages} placeholder="Sprache…" savedValues={saved?.languages}
          suggest={(q) => suggestLanguages(q)} />
      </section>
      <section>
        <h3>Werkzeuge &amp; Fahrzeuge</h3>
        <TagEditor values={form.tools} placeholder="Werkzeug…" savedValues={saved?.tools}
          suggest={(q) => suggestTools(toolTags, q)} />
      </section>
    </div>

    <section>
      <h3>Übungen &amp; Rüstungsausbildung</h3>
      <ProficiencyFields
        proficiencies={form.proficiencies}
        savedProficiencies={saved?.proficiencies}
        weaponItems={libs.weapons}
        itemIndex={libs.itemIndex}
        sourceOf={(kind, value) => grantSourcesFor(kind === 'weapons' ? grants?.weapons : grants?.armor, value)}
        {dirOf}
      />
    </section>

    <section>
      <h3>Resistenzen &amp; Immunitäten</h3>
      <DefenseFields derived={derivedDefenses} entries={form.manualDefenses} />
    </section>

  {:else if section === 'attacks'}
    <section>
      <h3>Angriffe</h3>
      <AttackTable attacks={form.attacks} ctx={weaponCtx} {saved} notes={attackNotes}
        fixes={attackFixes.map((f) => ({ label: f.label, onfix: () => applyFix(f) }))}
      />
    </section>

    <!-- Direkt bei den Angriffen, weil die Wahl nach jeder langen Rast wechseln kann —
         kein Vorschlag wie im Grant-Panel: das hier IST die Wahl. -->
    {#if mastery && mastery.allowance > 0}
      <section>
        <WeaponMasteryPicker
          offer={mastery}
          bind:masteries={form.masteries}
          diff={dirOf(saved?.masteries, $state.snapshot(form.masteries))}
        />
      </section>
    {/if}

  {:else if section === 'features'}
    <!-- Wie die Waffenbeherrschung eine Wahl des Editors: der Anker (das Merkmal) steht fest,
         tauschbar ist nur der Inhalt — bei Metamagie mit jeder Zaubererstufe. -->
    {#each pools as pool (pool.featureKey)}
      <section>
        <OptionPoolPicker
          offer={pool}
          bind:picks={form.optionPicks}
          diff={dirOf(saved?.optionPicks, $state.snapshot(form.optionPicks))}
        />
      </section>
    {/each}

    <section>
      <FeatureTextFields
        {character}
        bind:classFeatures={form.classFeatures}
        bind:speciesTraits={form.personal.rassenmerkmale}
        {saved} {dirOf}
      />
    </section>

    <section>
      <PinnedFeatureList {character} />
    </section>

  {:else if section === 'spells'}
    <section>
      <h3>Zauberwirken</h3>
      <SpellBlock
        {form}
        casting={casting.current}
        castingError={casting.error}
        spellLibrary={libs.spells}
        {saved}
        fixLabel={fixOf('spells')?.label}
        onfix={() => applyFix(fixOf('spells'))}
        onlibraryreload={() => libs.reloadSpells()}
        attacks={form.attacks}
        attackCtx={weaponCtx}
        spellAttacks={spellAttackChoices}
        riderSpells={riderChoices}
        bind:chosenRiders={form.attackRiderSpells}
      />
    </section>

    <section>
      <h3>Vorräte</h3>
      <ResourcePools {form} casting={casting.current} />
    </section>
  {:else if section === 'inventory'}
    <section>
      <h3>Währung</h3>
      <CurrencyRow currency={form.currency} savedCurrency={saved?.currency} {dirOf} />
    </section>

    <section>
      <h3>Inventar</h3>
      <div class="inv-layout">
        <EquipmentFigure inventory={form.inventory} itemIndex={libs.itemIndex}
          speciesKey={form.species.sourceKey} presentation={form.presentation || undefined}
          ownSrc={form.figureFile ? figureUrl() : undefined}
          trainingOf={(lib) => itemTrainingNote(lib, form.proficiencies, weaponCtx.mods.dex, weaponCtx.weaponByName)} />
        <div class="inv-main">
          <InventoryTable
            inventory={form.inventory}
            bind:inventoryNotes={form.inventoryNotes}
            itemIndex={libs.itemIndex}
            itemsByDir={libs.itemsByDir}
            attacks={form.attacks}
            attackCtx={weaponCtx}
            attunement={attunementLimit(owned.current ?? [])}
            proficiencies={form.proficiencies}
            {saved}
            fixLabel={inventoryFix?.label}
            onfix={() => applyFix(inventoryFix)}
            {dirOf}
          />
        </div>
      </div>
    </section>

  {:else}
    <section>
      <h3>Persönlichkeit</h3>
      <div class="grid-2">
        <label use:diffMark={dirOf(saved?.traits, form.traits)}>Persönlichkeitsmerkmale<textarea bind:value={form.traits}></textarea></label>
        <label use:diffMark={dirOf(saved?.ideals, form.ideals)}>Ideale<textarea bind:value={form.ideals}></textarea></label>
        <label use:diffMark={dirOf(saved?.bonds, form.bonds)}>Bindungen<textarea bind:value={form.bonds}></textarea></label>
        <label use:diffMark={dirOf(saved?.flaws, form.flaws)}>Makel<textarea bind:value={form.flaws}></textarea></label>
      </div>
    </section>

    <section>
      <h3>Persönliches</h3>
      <div class="personal-grid">
        <ImageField bind:file={form.portraitFile} bind:figureFile={form.figureFile} bind:gallery={character.gallery} {dirPath} baseName="portrait" label="Portrait"
          diff={dirOf(saved?.portraitFile, form.portraitFile)} portrait={form} />
        <PersonalFields personal={form.personal} savedPersonal={saved?.personal}
          bind:presentation={form.presentation} savedPresentation={saved?.presentation} {dirOf} />
      </div>
      <label class="block-label" use:diffMark={dirOf(saved?.personal?.aussehen, form.personal.aussehen)}>
        Aussehen
        <textarea class="ta-small" bind:value={form.personal.aussehen} placeholder="Auffällige Merkmale, Kleidung, Statur…"></textarea>
      </label>
    </section>

    <section>
      <h3>Gefährte</h3>
      <div class="personal-grid companion-grid">
        <ImageField bind:file={form.companion.imageFile} bind:gallery={character.gallery} {dirPath} baseName="companion" label="Bild"
          diff={dirOf(saved?.companion?.imageFile, form.companion.imageFile)} />
        <label use:diffMark={dirOf(saved?.companion?.text, form.companion.text)}>
          Gefährte, Vertrauter oder Reittier
          <textarea bind:value={form.companion.text}
            placeholder="Name, Art, Werte, Besonderheiten…"></textarea>
        </label>
      </div>
    </section>

  {/if}
</div>
