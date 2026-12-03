/**
 * Die Tabellen „Standardsprachen“/„Seltene Sprachen“ des SRD. Sprachen sind deutscher Freitext
 * (keine Übung, kein Vokabular).
 */
export const COMMON_LANGUAGE = 'Gemeinsprache';

export const STANDARD_LANGUAGES = [
  'Drakonisch', 'Elfisch', 'Gebärden-Gemeinsprache', 'Gnomisch', 'Goblinisch',
  'Halblingisch', 'Orkisch', 'Riesisch', 'Zwergisch',
] as const;

/** Regulär nur über Merkmale erlernbar; im Wizard als Ausnahme nach Absprache mit der SL. */
export const RARE_LANGUAGES = [
  'Abyssisch', 'Celestisch', 'Diebessprache', 'Druidisch', 'Gemeinsprache der Unterreiche',
  'Infernalisch', 'Sylvanisch', 'Tiefensprache', 'Urtümlich',
] as const;
