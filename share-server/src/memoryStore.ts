/** Speicher-Ersatz für R2: Tests und der lokale Server in `dev:vault`. */
import type { BlobStore } from './handler';

export function memoryStore(): BlobStore {
  const data = new Map<string, { value: string; uploaded: Date; customMetadata: Record<string, string> }>();
  return {
    async get(key) {
      const e = data.get(key);
      return e ? { text: async () => e.value, uploaded: e.uploaded, customMetadata: e.customMetadata } : null;
    },
    async head(key) {
      const e = data.get(key);
      return e ? { customMetadata: e.customMetadata } : null;
    },
    async put(key, value, opts) {
      data.set(key, { value, uploaded: new Date(), customMetadata: opts.customMetadata });
    },
    async delete(key) {
      data.delete(key);
    },
    async list({ prefix }) {
      return {
        objects: [...data.entries()]
          .filter(([k]) => k.startsWith(prefix))
          .map(([key, e]) => ({ key, uploaded: e.uploaded, size: e.value.length })),
      };
    },
  };
}
