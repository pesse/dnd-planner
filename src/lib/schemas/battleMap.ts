/** Eine Kampfkarte: Bild, Raster, Tokens, Nebel und Dunkelheit. Koordinaten in Bildpixeln, Tokens in Feldern. */
import { z } from 'zod';
import { CONDITION_KEYS } from './vocabulary';

export const TOKEN_KINDS = ['character', 'monster', 'marker', 'trap', 'light'] as const;

/** Nur sie würfeln Initiative, tragen Zustände und nehmen Schaden. */
export const isFighter = (t: { kind: TokenKind }): boolean => t.kind === 'character' || t.kind === 'monster';

export const TRAP_STATES = { armed: 'Scharf', triggered: 'Ausgelöst', disarmed: 'Entschärft' } as const;
export type TrapState = keyof typeof TRAP_STATES;
const TRAP_STATE_KEYS = Object.keys(TRAP_STATES) as [TrapState, ...TrapState[]];

/** Liegt neben den Zuständen am Token, ist aber keiner: Brand ist eine Gefahr, Konzentration eine Zauberregel. */
export const TOKEN_EFFECTS = { burning: 'Brand', concentration: 'Konzentration' } as const;
export type TokenEffect = keyof typeof TOKEN_EFFECTS;
export const TOKEN_EFFECT_KEYS = Object.keys(TOKEN_EFFECTS) as [TokenEffect, ...TokenEffect[]];

export const gridSchema = z.object({
  size: z.number().positive().default(70).describe('Kantenlänge eines Feldes in Bildpixeln.'),
  offsetX: z.number().default(0),
  offsetY: z.number().default(0),
  visible: z.boolean().default(true),
  opacity: z.number().min(0).max(1).default(0.35),
  metersPerCell: z.number().positive().default(1.5),
});

export const tokenLightSchema = z.object({
  radius: z.number().positive().default(4).describe('In Feldern.'),
  color: z.string().default('#ffb347'),
});

export const tokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(TOKEN_KINDS).default('marker'),
  ref: z.string().default('').describe('Charakter-UID, Monster-Slug bzw. Fallen-Key; leer bei Markierungen.'),
  art: z.string().default('').describe('Bildname für `artUrl`; Charaktere lösen ihr Porträt selbst auf.'),
  x: z.number().describe('Linke obere Ecke in Feldern.'),
  y: z.number(),
  size: z.number().positive().default(1).describe('Kantenlänge in Feldern (Groß = 2).'),
  hidden: z.boolean().default(false).describe('Für Spieler unsichtbar.'),
  color: z.string().default('#8a2012'),
  note: z.string().default('').describe('Nur für die SL.'),
  encounter: z.string().default('').describe('`<akt>/<encounter>` innerhalb der Kampagne; leer ohne Encounter.'),
  hp: z.number().int().nullable().default(null).describe('Aktuelle TP eines Monsters; null = noch nicht gezählt.'),
  hpMax: z.number().int().nullable().default(null),
  conditions: z.array(z.enum(CONDITION_KEYS)).default([]),
  effects: z.array(z.enum(TOKEN_EFFECT_KEYS)).default([]),
  initiative: z.number().int().nullable().default(null).describe('null = nimmt nicht am Kampf teil.'),
  trapState: z.enum(TRAP_STATE_KEYS).default('armed'),
  trapTier: z.number().int().min(0).default(0).describe('Stufe einer Falle: 0 = Grundwerte, n = n-ter Eintrag in `tiers`.'),
  light: tokenLightSchema.nullable().default(null).describe('Das Token leuchtet und nimmt sein Licht mit; null = kein Licht.'),
  level: z.string().default('').describe('ID der Ebene, auf der das Token steht; leer = Grundebene.'),
  place: z.string().default('').describe('Ort einer Markierung, relativ zur Kampagne (`places/<datei>.json`); leer ohne Ort.'),
});

const point = z.tuple([z.number(), z.number()]);

export const FOG_MODES = ['reveal', 'cover'] as const;

export const fogOpSchema = z.discriminatedUnion('shape', [
  z.object({
    shape: z.literal('rect'),
    mode: z.enum(FOG_MODES),
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  }),
  z.object({
    shape: z.literal('brush'),
    mode: z.enum(FOG_MODES),
    r: z.number().positive(),
    points: z.array(point),
  }),
]);

export const fogSchema = z.object({
  enabled: z.boolean().default(true),
  ops: z.array(fogOpSchema).default([]).describe('Der Reihe nach auf eine zugedeckte Karte angewandt.'),
});

export const lightingSchema = z.object({
  darkness: z.number().min(0).max(1).default(0).describe('Die Lichter sind Tokens mit `light`.'),
});

export const viewRectSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
});

export const combatSchema = z.object({
  round: z.number().int().min(0).default(0).describe('0 = kein Kampf.'),
  turn: z.string().default('').describe('Token-ID, die gerade am Zug ist.'),
});

export const mapLevelSchema = z.object({
  id: z.string(),
  name: z.string(),
  elevation: z.number().int().describe('Stockwerk relativ zur Grundebene (0): 1 = darüber, −1 = darunter.'),
  image: z.string().default('').describe('Dateiname neben der Kartendatei. Transparente Stellen zeigen die Ebene darunter.'),
  playerImage: z.string().default('').describe('Spielerfassung der Ebene im selben Format, ohne Beschriftungen; leer = das Spielerfenster zeigt `image`.'),
  offsetX: z.number().default(0).describe('Linke obere Bildecke in Pixeln der Grundebene; Bildpixel und Raster entsprechen denen der Grundebene.'),
  offsetY: z.number().default(0),
  fog: fogSchema.default(fogSchema.parse({})),
  lighting: lightingSchema.default(lightingSchema.parse({})),
});

export const battleMapSchema = z.object({
  name: z.string(),
  image: z.string().default('').describe('Dateiname des Kartenbilds neben der Kartendatei. Sein Format ist der Rahmen aller Ebenen.'),
  playerImage: z.string().default('').describe('Spielerfassung der Grundebene im selben Format, ohne Beschriftungen; leer = das Spielerfenster zeigt `image`.'),
  baseLevelName: z.string().default('').describe('Anzeigename der Grundebene, sobald es weitere Ebenen gibt.'),
  levels: z.array(mapLevelSchema).default([]).describe('Weitere Stockwerke, auch als Teilkarten; Raster und Spieleransicht teilen sie mit der Grundebene.'),
  playerLevel: z.string().default('').describe('Ebene, die das Spielerfenster zeigt, in einer Vorlage die Startebene; leer = Grundebene.'),
  acts: z.array(z.string()).default([]).describe('Akt-Ordner der Karte, mindestens einer; angeboten werden deren Encounter und die der ganzen Kampagne. Eine Vorlage hat keine.'),
  hiddenEncounters: z.array(z.string()).default([]).describe('Encounter-Schlüssel, die diese Karte nicht anbietet.'),
  place: z.string().default('').describe('Ort, den die Karte zeigt, relativ zur Kampagne (`places/<datei>.json`); ihre Markierungen zeigen meist auf seine Unterorte.'),
  grid: gridSchema.default(gridSchema.parse({})),
  tokens: z.array(tokenSchema).default([]),
  parkedTokens: z.array(tokenSchema).default([]).describe('Tokens ausgeblendeter Encounter; kommen beim Einblenden an ihren Platz zurück.'),
  fog: fogSchema.default(fogSchema.parse({})),
  lighting: lightingSchema.default(lightingSchema.parse({})),
  playerView: viewRectSchema.nullable().default(null).describe('Ausschnitt der Spieleransicht; null = ganze Karte.'),
  combat: combatSchema.default(combatSchema.parse({})),
});

export type BattleMap = z.infer<typeof battleMapSchema>;
export type MapLevel = z.infer<typeof mapLevelSchema>;
export type Grid = z.infer<typeof gridSchema>;
export type Token = z.infer<typeof tokenSchema>;
export type TokenKind = (typeof TOKEN_KINDS)[number];
export type FogOp = z.infer<typeof fogOpSchema>;
export type FogMode = (typeof FOG_MODES)[number];
export type TokenLight = z.infer<typeof tokenLightSchema>;
export type Lighting = z.infer<typeof lightingSchema>;
export type ViewRect = z.infer<typeof viewRectSchema>;
export type Combat = z.infer<typeof combatSchema>;
