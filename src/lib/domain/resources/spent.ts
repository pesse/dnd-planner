/** Verbrauchtes je Vorrat, wie `character.resourcesSpent` es speichert. */
export type ResourcesSpent = Record<string, number[]>;

/** Ein Stufen- oder Gegenstandsverlust kann mehr Verbrauchtes hinterlassen, als der Vorrat noch hat. */
export const resourceLeft = (spent: ResourcesSpent | undefined, id: string, index: number, max: number): number =>
  max - Math.min(max, spent?.[id]?.[index] ?? 0);

/** Volle Vorräte fallen aus der Datei; undefined = nichts mehr verbraucht. */
export function withResourceLeft(
  spent: ResourcesSpent | undefined, id: string, index: number, max: number, left: number,
): ResourcesSpent | undefined {
  const row = [...(spent?.[id] ?? [])];
  while (row.length <= index) row.push(0);
  row[index] = max - Math.max(0, Math.min(max, left));
  const { [id]: _, ...rest } = spent ?? {};
  const out: ResourcesSpent = row.some((n) => n > 0) ? { ...rest, [id]: row } : rest;
  return Object.keys(out).length ? out : undefined;
}
