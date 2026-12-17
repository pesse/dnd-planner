/** Geheimnisse im Schlüsselbund des Betriebssystems. */
import { invoke } from '@tauri-apps/api/core';

export async function loadSecret(name: string): Promise<string | null> {
  return invoke<string | null>('load_api_key', { provider: name }).catch(() => null);
}

export async function saveSecret(name: string, value: string): Promise<void> {
  await invoke('save_api_key', { provider: name, key: value });
}

export async function deleteSecret(name: string): Promise<void> {
  await invoke('delete_api_key', { provider: name }).catch(() => undefined);
}
