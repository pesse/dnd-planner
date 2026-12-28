/**
 * Single Source of Truth für Charaktere: Zod-Schema → TS-Type + Runtime-Validator +
 * LLM-JSON-Schema.
 */
import { z } from 'zod';
import { ABILITY_KEYS, abilityFlagsSchema, abilityModsSchema, abilityScoresSchema } from './abilities';
import { characterSpellcastingSchema, emptyCharacterSpellcasting } from './spellcasting';
import { EQUIPMENT_SLOTS } from './equipmentSlot';
import { DAMAGE_TYPES } from './vocabulary';
import { resourceAdjustmentSchema } from './resource';
import { combatAdjustmentsSchema } from './combatAdjustment';
import { manualDefenseSchema } from './defense';

export const CHARACTER_VERSION = 11;

// Getrennte Boni für Angriff und Schaden, weil die Effekte genau so wirken: Kampfstil
// „Bogenschießen" nur auf den Wurf, „Duellieren"/Wut nur auf den Schaden. Ein einzelner
// Wert wie `magicBonus` (zählt auf beides) wäre für diese Fälle falsch.
const attackModifierSchema = z.object({
  label: z.string().default(''),
  attackBonus: z.number().int().default(0),
  damageBonus: z.number().int().default(0),
});

const attackSchema = z.object({
  name: z.string().default(''),
  sourceKey: z.string().optional()
    .describe('Bibliotheks-Link auf item.key wie bei inventory[]; fehlt er, identifiziert der Name.'),
  bonus: z.string().default(''),
  damage: z.string().default(''),
  type: z.string().default(''),
  range: z.string().default(''),
  auto: z.boolean().optional().describe('true = bonus/damage werden aus den Feldern berechnet.'),
  ability: z.enum(['str', 'dex', 'finesse']).optional().describe('Welcher Attributsmodifikator zählt.'),
  proficient: z.boolean().optional().describe('Übungsbonus auf den Angriffswurf addieren?'),
  pactWeapon: z.boolean().optional()
    .describe('Die gebundene Paktwaffe (Pakt der Klinge): nur hier wirken Merkmals-Effekte mit `pactWeapon`.'),
  baseDamage: z.string().optional().describe('Schadenswürfel ohne Modifikator, z.B. "1W8".'),
  magicBonus: z.number().int().optional().describe('Magischer Bonus (+X) auf Angriff UND Schaden.'),
  modifiers: z.array(attackModifierSchema).optional()
    .describe('Benannte nicht-magische Zusatzeffekte im Auto-Modus (Kampfstil, Segen …), je mit eigenem Angriffs- und Schadensbonus. Magie gehört in magicBonus.'),
  note: z.string().optional()
    .describe('Handnotiz zum Angriff, erscheint auch im Druckbogen, z.B. "+1W6 jede lange Rast".'),
  spell: z
    .object({
      key: z.string().describe('Bibliotheks-Link auf `spell.key`.'),
      ability: z.enum(ABILITY_KEYS).describe('Zauberattribut der Quelle, aus der der Zauber kommt.'),
      slotLevel: z.number().int().min(1).max(9).optional().describe('Gewirkt auf diesem Grad; fehlt = Grad des Zaubers.'),
    })
    .optional()
    .describe('Zauberzeile: Bonus bzw. SG und Schaden kommen aus `spell.attack` der Bibliothek; ability/proficient/baseDamage gelten nicht.'),
});

// Altform des Zauber-Blocks: der NAME identifiziert. Sie steht noch in Dateien, die nie neu
// gespeichert wurden; Wahrheit ist `spellcasting`.
const spellRefSchema = z.object({
  name: z.string(),
  sourceKey: z.string().optional(),
});

const spellEntrySchema = spellRefSchema.extend({
  prepared: z.boolean().default(false),
});

export const characterSpellsSchema = z.object({
  spellcastingClass: z.string().default(''),
  spellcastingAbility: z.string().default(''),
  saveDC: z.number().int().default(0),
  attackBonus: z.number().int().default(0),
  autoCalc: z.boolean().default(true),
  slots: z
    .array(z.object({ total: z.number().int(), used: z.number().int() }))
    .default(() => Array.from({ length: 9 }, () => ({ total: 0, used: 0 })))
    .describe('Index 0 = Stufe 1 … Index 8 = Stufe 9.'),
  cantrips: z.array(spellRefSchema).default([]),
  byLevel: z.record(z.string(), z.array(spellEntrySchema)).default({}),
});

export const proficiencyFlagsSchema = z.object({
  simpleWeapons: z.boolean().default(false),
  martialWeapons: z.boolean().default(false),
  /**
   * Einzeln erklärte Waffen — Anzeigenamen wie bei `masteries`, aufgelöst über `matchItem`.
   * Die zwei Kategorie-Häkchen können „nur einfache Waffen, dazu das Kurzschwert" nicht
   * ausdrücken; diese Liste WIRKT (Auswahl der Waffenbeherrschung, Übungsbonus am Angriff),
   * anders als der Freitext daneben.
   */
  individualWeapons: z
    .array(z.string())
    .default([])
    .describe('Namen einzelner Waffen, mit denen der Charakter geübt ist.'),
  otherWeapons: z
    .string()
    .default('')
    .describe('Freitext: Waffenübungen ohne Bibliotheks-Entsprechung, ohne mechanische Wirkung.'),
  lightArmor: z.boolean().default(false),
  mediumArmor: z.boolean().default(false),
  heavyArmor: z.boolean().default(false),
  shields: z.boolean().default(false),
});

export const emptyProficiencies = (): ProficiencyFlags => ({
  simpleWeapons: false, martialWeapons: false, individualWeapons: [], otherWeapons: '',
  lightArmor: false, mediumArmor: false, heavyArmor: false, shields: false,
});

/**
 * Ein Eintrag des Merkmals-Ledgers. Zwei Arten, unterschieden ALLEIN am `sourceKey`:
 * trifft er ein aus `classes[]`/`species`/`backgroundRef` abgeleitetes Merkmal, ANNOTIERT
 * der Eintrag es mit der Wahl; trifft er nichts, IST er der Grund (Talent-Link).
 * `name`/`desc` überleben nur für Altbestand ohne `sourceKey` und werden nicht gepflegt.
 */
const characterFeatureSchema = z.object({
  sourceKey: z.string().default(''), // z.B. "srd-2024_healer" oder "srd-2024_druid_primal-order"
  name: z.string().default(''),
  /**
   * Die Wahl als ENGLISCHES kanonisches Label, weil sie in dieser Sprache als
   * `<past_choices>` wieder hereinkommt; die WIRKUNG steht anderswo (Übungen, Zauber,
   * Attribute), das hier ist Provenienz. Altbestand trägt Deutsch — bewusst gelassen,
   * das Feld ist zugleich der Diskriminator „Wahl-Eintrag vs. Talent-Link".
   */
  choice: z.string().default(''),
  /**
   * Anzeige-Fassung, wörtlich aus `descDe` zitiert. Bei Altbestand leer, dann trägt
   * `choice` noch das deutsche Label (siehe Upgrade-Schritt 5).
   */
  choiceDe: z.string().default(''),
  /**
   * WELCHE Frage beantwortet wurde — die id der Wahl, identisch auf beiden Seiten
   * (`choiceIdOf` beim Lesen, `LevelUpQuestion.id` beim Schreiben). `sourceKey` + `gainedAt`
   * trennen sie nicht: ein Merkmal stellt mehrere Fragen auf derselben Vergabe-Stufe.
   * Leer = Altbestand, dann ordnet die Nachsicht in `buildCharacterChoices` zu.
   */
  choiceId: z.string().default(''),
  gainedAt: z.number().int().optional(), // trennt Mehrfachvergaben desselben Keys (Expertise: 1 und 6)
  /**
   * Key des Merkmals, das diesen Talent-Link vergeben hat (Vielseitig). Trennt ihn vom
   * gleichen Talent des Hintergrunds auf derselben Stufe (`featInstances`); fehlt am Altbestand.
   */
  grantedBy: z.string().optional(),
  desc: z.string().default(''),
});

/**
 * Eine Wahl aus einem Options-Pool. `value` ist das kanonische ENGLISCHE Label der Deklaration
 * (`choiceOptionSchema.value`) und damit der Anker, `valueDe` das Zitat fürs Anzeigen —
 * dieselbe Aufteilung wie `choice`/`choiceDe` im Ledger.
 */
const optionPickSchema = z.object({
  sourceKey: z.string().default('').describe('Key des Merkmals, dessen Pool die Option stellt.'),
  value: z.string().default(''),
  valueDe: z.string().default(''),
});

const characterClassSchema = z.object({
  sourceKey: z.string().default(''), // GRUNDklasse; leer = noch nicht verlinkt (Legacy)
  name: z.string().default(''),
  subclassKey: z.string().optional(),
  subclassName: z.string().optional(),
  level: z.number().int().min(1).max(20).default(1),
});

/**
 * Wie `classes[]` nur der Link; die Traits werden zur Laufzeit aus der Bibliothek
 * aufgelöst. Leerer `sourceKey` = noch nicht verlinkt (Legacy).
 */
const characterSpeciesSchema = z
  .object({
    sourceKey: z.string().default(''),
    name: z.string().default(''),
    subspeciesKey: z.string().optional(),
    subspeciesName: z.string().optional(),
  })
  .default({ sourceKey: '', name: '' });

const characterBackgroundSchema = z
  .object({
    sourceKey: z.string().default(''),
    name: z.string().default(''),
  })
  .default({ sourceKey: '', name: '' });

export const PRESENTATIONS = ['feminine', 'androgynous', 'masculine'] as const;
export type Presentation = (typeof PRESENTATIONS)[number];

const personalDataSchema = z.object({
  rassenmerkmale: z.string().default(''),
  alter: z.string().default(''),
  sizeCat: z.string().default(''),
  gesinnung: z.string().default(''),
  glaube: z.string().default(''),
  lebensstil: z.string().default(''),
  taeglicheKosten: z.string().default(''),
  augenfarbe: z.string().default(''),
  haarfarbe: z.string().default(''),
  hautfarbe: z.string().default(''),
  gewicht: z.string().default(''),
  koerpergroesse: z.string().default(''),
  aussehen: z.string().default(''),
});

const galleryImageSchema = z.object({
  file: z.string().describe('Pfad relativ zum Charakter-Ordner, z. B. `images/drache.png`.'),
  caption: z.string().default(''),
});

const companionSchema = z.object({
  text: z.string().default(''),
  imageFile: z.string().optional(), // Dateiname im Charakter-Ordner, wie `portraitFile`
});

export type GalleryImage = z.infer<typeof galleryImageSchema>;

export const emptyPersonal = (): PersonalData => ({
  rassenmerkmale: '', alter: '', sizeCat: '',
  gesinnung: '', glaube: '', lebensstil: '', taeglicheKosten: '',
  augenfarbe: '', haarfarbe: '', hautfarbe: '', gewicht: '',
  koerpergroesse: '', aussehen: '',
});

const skillEntrySchema = z.object({
  value: z.number().int().default(0),
  prof: z.boolean().default(false),
  exp: z.boolean().default(false),
});

export const characterSchema = z.object({
  // Identität des Charakters und zugleich sein Ordnername unter `vault/characters/`.
  // Nachgeschlagen wird über den Ordner; das Feld macht die Datei selbstbeschreibend.
  uid: z.string().default(''),
  // `classes`/`backgroundRef`/`species` sind die Source of Truth; `classLevel`/`background`/
  // `race` daraus abgeleitete Anzeige-Strings für Header und Bogen, nicht direkt editiert.
  name: z.string(),
  classes: z.array(characterClassSchema).default([]),
  classLevel: z.string().default(''),
  playerName: z.string().default(''),
  backgroundRef: characterBackgroundSchema,
  background: z.string().default(''),
  species: characterSpeciesSchema,
  race: z.string().default(''),
  xp: z.string().default(''),
  abilities: abilityScoresSchema,
  // aus den Basiswerten berechnet
  mods: abilityModsSchema,
  // ALTFELDER: gerechnet wird aus Bibliothek und `combatAdjustments`. Ein gefüllter Wert gewinnt
  // noch, bis der Editor ihn umstellt (`services/combatOverrides.ts`); ein leerer wird nie gefüllt.
  ac: z.string().default(''),
  initiative: z.string().default(''),
  speed: z.string().default(''),
  hpMax: z.string().default(''),
  hpCurrent: z.string().default(''),
  hpTemp: z.string().default(''),
  heroicInspiration: z.boolean().default(false).describe('Spielstand: hat Heldische Inspiration (rule:srd-2024_heroic-inspiration).'),
  exhaustion: z.number().int().min(0).max(6).default(0).describe('Spielstand: Erschöpfungsstufe 0–6 (rule:srd-2024_exhaustion).'),
  proficiencyBonus: z.number().int().optional().describe('Fehlt = aus der Gesamtstufe gerechnet.'),
  passivePerception: z.string().default(''),
  hitDice: z.string().default(''),
  hitDiceSpent: z
    .record(z.string(), z.number().int().min(0))
    .optional()
    .describe('Spielstand: verbrauchte Trefferwürfel je Würfelgröße, etwa {"10": 2}. Fehlt = keiner verbraucht.'),
  resourcesSpent: z
    .record(z.string(), z.array(z.number().int().min(0)))
    .optional()
    .describe('Spielstand: Verbrauchtes je Vorrats-Id; bei Zauberplätzen Index 0 = Grad 1, sonst genau ein Wert. Fehlt = alles voll.'),
  deathSaves: z
    .object({ successes: z.number().int().min(0).max(3), failures: z.number().int().min(0).max(3) })
    .optional()
    .describe('Spielstand: laufende Todesrettungswürfe. Fehlt = keine gewürfelt.'),
  sessionNotes: z.string().optional().describe('Spielstand: Notizen vom Tisch, auf der Karte geschrieben.'),
  // Ohne Default: fehlt das Feld, ist die Summe noch nie festgestellt worden (`hpDiceTotalOf`).
  hpDiceTotal: z.number().int().optional().describe('Summe der Trefferwürfel aller Stufen, Stufe 1 mit Maximum — ohne KON und Boni je Stufe.'),
  combatAdjustments: combatAdjustmentsSchema
    .optional()
    .describe('Handeingetragene Zu- und Abschläge auf RK, TP-Maximum, Initiative und Bewegungsrate.'),
  saveProfs: abilityFlagsSchema,
  skills: z.record(z.string(), skillEntrySchema).default({}),
  attacks: z.array(attackSchema).default([]),
  classFeatures: z.string().default(''),
  traits: z.string().default(''), ideals: z.string().default(''), bonds: z.string().default(''), flaws: z.string().default(''),
  languages: z.array(z.string()).default([]),
  tools: z.array(z.string()).default([]),
  alleskoenner: z.boolean().default(false),
  currency: z
    .object({ km: z.string(), sm: z.string(), em: z.string(), gm: z.string(), pm: z.string() })
    .default({ km: '', sm: '', em: '', gm: '', pm: '' }),
  inventory: z
    .array(
      z.object({
        name: z.string(),
        /**
         * Bibliotheks-Link auf `item.key`. Fehlt er, löst `matchItem` über den Namen auf —
         * darum kommt das Feld ohne Migrationsschritt aus; nachverlinkt wird im Editor.
         */
        sourceKey: z.string().optional(),
        count: z.string().default(''),
        weight: z.string().default(''),
        /** Optional wie `sourceKey`: fehlt das Feld, wirkt der Gegenstand nicht. */
        equipped: z.boolean().optional(),
        attuned: z.boolean().optional(),
        slot: z.enum(EQUIPMENT_SLOTS).optional()
          .describe('Gewählter Platz an der Figur; fehlt er, verteilt `placeEquipment`.'),
        printCard: z.boolean().optional()
          .describe('true = Volltext-Karte des Bibliothekseintrags kommt auf den Ausdruck.'),
        resistance: z.enum(DAMAGE_TYPES).optional()
          .describe('Gewählte Resistenz eines Gegenstands mit `resistanceChoice`.'),
        option: z.string().optional()
          .describe('Gewählte Ausprägung eines Gegenstands mit `optionChoice` (dessen englischer `value`).'),
        rolled: z.record(z.string(), z.number().int().min(0)).optional()
          .describe('Ausgewürfelte Maxima je Pool-Id eines Vorrats mit `rolled`.'),
      }),
    )
    .default([]),
  inventoryNotes: z.string().default(''),
  totalWeight: z.string().default(''),
  spellcasting: characterSpellcastingSchema.default(emptyCharacterSpellcasting),
  /**
   * ALTFELD: nur noch Eingang. `domain/spellcasting/legacy.ts` baut daraus beim Laden die
   * neue Form, und der nächste Speichervorgang lässt es fallen — nichts liest es sonst.
   */
  spells: characterSpellsSchema.optional(),
  personal: personalDataSchema.default({
    rassenmerkmale: '', alter: '', sizeCat: '', gesinnung: '', glaube: '',
    lebensstil: '', taeglicheKosten: '', augenfarbe: '', haarfarbe: '', hautfarbe: '',
    gewicht: '', koerpergroesse: '', aussehen: '',
  }),
  // FUNKTIONS-Default wie bei `characterSpellsSchema`: eine Literal-Liste darin wäre EIN
  // Array für alle geparsten Charaktere, und `individualWeapons` wird in place ergänzt.
  proficiencies: proficiencyFlagsSchema.default(() => ({
    simpleWeapons: false, martialWeapons: false, individualWeapons: [], otherWeapons: '',
    lightArmor: false, mediumArmor: false, heavyArmor: false, shields: false,
  })),
  /**
   * Waffen*namen*, bewusst OHNE `sourceKey`: die Liste nennt Waffenarten statt Besitz. Die
   * Eigenschaft selbst steht am Item (`item.mastery`), also ist der nach jeder langen Rast
   * erlaubte Tausch eine reine Änderung dieser Liste — ohne Rückschreiben.
   */
  masteries: z
    .array(z.string())
    .default([])
    .describe('Namen der Waffen, deren Meisterschaftseigenschaft der Charakter nutzen darf.'),
  attackRiderSpells: z
    .array(z.string())
    .default([])
    .describe('Keys der Zauber, deren `attackEffects` (Fesselnder Schlag) im Angriffsteil stehen — per ⚔ am Zauber gewählt.'),
  manualDefenses: z
    .array(manualDefenseSchema)
    .default([])
    .describe('Von Hand eingetragene Resistenzen und Immunitäten; die aus Merkmalen und Gegenständen kommen hinzu.'),
  /**
   * EINE flache Liste für ALLE Pools, geschlüsselt am Merkmal — die Anrufungen des
   * Hexenmeisters brauchen damit kein zweites Feld. Nicht ins Merkmals-Ledger: das trägt die
   * Anker, nicht die Inhalte (Zauber stehen im Zauberblock, Waffen in `masteries`).
   */
  optionPicks: z
    .array(optionPickSchema)
    .default([])
    .describe('Gewählte Optionen aus deklarierten Options-Pools (Metamagie), je Merkmal.'),
  resourceAdjustments: z
    .array(resourceAdjustmentSchema)
    .optional()
    .describe('Handeingetragene Zu- und Abschläge auf Vorräte, z. B. durch einen Spielleiter-Segen.'),
  // Merkmals-Ledger, additiv zum Freitext: Berechnungsgrundlage, keine Anzeigequelle.
  features: z.array(characterFeatureSchema).default([]),
  /**
   * Reine Ausgabe-Auswahl, ohne Regelwirkung — deshalb nicht ins Merkmals-Ledger, das die
   * Anker der Mechanik trägt. Ein Key ohne Merkmal (getauschter Klassen-Link) bleibt stehen.
   */
  pinnedFeatures: z
    .array(z.string())
    .default([])
    .describe('Keys der Merkmale, die im Ausdruck als Volltext angehängt werden.'),
  portraitFile: z.string().optional(), // Dateiname im Charakter-Ordner
  figureFile: z.string().optional().describe('Eigene Ganzkörperfigur im Charakter-Ordner; ersetzt die Gliederpuppe im Inventar.'),
  gallery: z.array(galleryImageSchema).optional().describe('Eigene Bilder des Bilder-Reiters.'),
  printImages: z
    .array(z.string())
    .optional()
    .describe('Bilder, die als Karte mit dem Bogen gedruckt werden: `art:<name>` für Stimmungsbilder, sonst `gallery[].file`.'),
  presentation: z
    .enum(PRESENTATIONS)
    .optional()
    .describe('Äußeres der Figur auf den Stimmungsbildern (Wizard, Bogen ohne eigenes Portrait).'),
  /**
   * Gefährte, Vertrauter oder Reittier als reiner Freitext samt Bild — bewusst ohne eigene
   * Werte: was am Tisch würfelt, ist ein Monster der Bibliothek, kein zweites Charakterschema.
   * Ganz weg, solange nichts gepflegt ist, damit keine Datei ein leeres Objekt gewinnt.
   */
  companion: companionSchema.optional(),
  // `_version` bewusst offener int, kein Literal-Union: eine von einer neueren App
  // geschriebene Datei soll in einer älteren trotzdem laden. Default nur für neu
  // ENTSTANDENE Charaktere (Blanko, Wizard) — der Lesepfad stempelt vor dem Parse
  // immer explizit über `upgradeCharacter`, der Default greift dort nie.
  _version: z.number().int().min(1).default(CHARACTER_VERSION),
  _importedFrom: z.string().optional(),
  _importedAt: z.string().optional(),
});

export type Character = z.infer<typeof characterSchema>;
export type CharacterInventoryEntry = Character['inventory'][number];
export type CharacterSpells = z.infer<typeof characterSpellsSchema>;
export type Attack = z.infer<typeof attackSchema>;
export type AttackModifier = z.infer<typeof attackModifierSchema>;
export type SpellEntry = z.infer<typeof spellEntrySchema>;
export type SpellRef = z.infer<typeof spellRefSchema>;
export type ProficiencyFlags = z.infer<typeof proficiencyFlagsSchema>;
export type PersonalData = z.infer<typeof personalDataSchema>;
export type CharacterFeatureEntry = z.infer<typeof characterFeatureSchema>;
export type OptionPick = z.infer<typeof optionPickSchema>;
export type CharacterClass = z.infer<typeof characterClassSchema>;
export type CharacterSpecies = z.infer<typeof characterSpeciesSchema>;
export type CharacterBackground = z.infer<typeof characterBackgroundSchema>;
