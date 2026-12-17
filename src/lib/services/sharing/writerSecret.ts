/** Das Geheimnis, mit dem diese Installation ihren Platz im Briefkasten besitzt — einmal erzeugt, dann gemerkt. */
import { loadSecret, saveSecret } from '../../platform/secrets';
import { randomId } from './shareCrypto';

export async function writerSecret(campaignId: string, slot: string): Promise<string> {
  const name = `share-writer-${campaignId}-${slot}`;
  const known = await loadSecret(name);
  if (known) return known;
  const fresh = randomId(24);
  await saveSecret(name, fresh);
  return fresh;
}

const codeSecret = (campaignId: string) => `share-code-${campaignId}`;
export const loadCampaignCode = (campaignId: string) => loadSecret(codeSecret(campaignId));
export const saveCampaignCode = (campaignId: string, code: string) => saveSecret(codeSecret(campaignId), code);
