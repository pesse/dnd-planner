import type { Quota } from '$lib/schemas/casting';

/** Änderungen am Zauberwirken, die von einer Option ausgehen; geschrieben wird nur im Deklarations-Formular. */
export interface CastingOps {
  add(pick: string): void;
  remove(id: string): void;
  rename(from: string, to: string): void;
  update(id: string, next: Quota): void;
}
