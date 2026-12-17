/**
 * Empfangene Bögen laufen durch dieselben `{@html}`-Ansichten wie eigene; ein `<` in einem
 * fremden Text darf dort kein Element werden. Das Vollbreiten-Zeichen sieht gleich aus.
 */
export function defangHtml<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/</g, '＜') as T;
  if (Array.isArray(value)) return value.map(defangHtml) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, defangHtml(v)])) as T;
  }
  return value;
}
