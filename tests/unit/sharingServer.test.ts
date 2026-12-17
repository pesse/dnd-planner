import { describe, expect, it } from 'vitest';
import { handle } from '../../share-server/src/handler';
import { memoryStore } from '../../share-server/src/memoryStore';
import {
  groupInvitation, invitationText, invitationWithText, normalizeServerUrl, parseGroupInvitation,
} from '../../src/lib/services/sharing/groups';
import {
  campaignIdOf, campaignKeyOf, generateCampaignCode, openJson, sealJson,
} from '../../src/lib/services/sharing/shareCrypto';

const env = () => ({ BLOBS: memoryStore(), GROUP_TOKEN: 'alt, gruppe-geheim' });
const call = (e: ReturnType<typeof env>, method: string, path: string, opts: { token?: string; writer?: string; body?: string } = {}) =>
  handle(new Request(`https://share.example${path}`, {
    method,
    headers: {
      ...(opts.token !== undefined ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.writer ? { 'X-Writer': opts.writer } : {}),
    },
    body: opts.body,
  }), e);

const ID = 'a'.repeat(32);
const W1 = 'schreiber-eins-1234';
const W2 = 'schreiber-zwei-1234';

describe('Gruppenserver', () => {
  it('lässt ohne gültiges Gruppen-Token niemanden hinein', async () => {
    const e = env();
    expect((await call(e, 'GET', '/v1/ping')).status).toBe(401);
    expect((await call(e, 'GET', '/v1/ping', { token: 'falsch' })).status).toBe(401);
    expect((await call(e, 'GET', '/v1/ping', { token: 'gruppe-geheim' })).status).toBe(200);
  });

  it('nennt eine fehlende R2-Bindung oder ein fehlendes Token beim Namen', async () => {
    const noBucket = await handle(new Request('https://share.example/v1/ping'), { GROUP_TOKEN: 'x' } as never);
    expect(noBucket.status).toBe(500);
    expect(await noBucket.text()).toContain('BLOBS');
    const noToken = await handle(new Request('https://share.example/v1/ping'), { BLOBS: memoryStore() } as never);
    expect(await noToken.text()).toContain('GROUP_TOKEN');
  });

  it('gehört dem ersten Schreiber eines Platzes', async () => {
    const e = env();
    const token = 'gruppe-geheim';
    expect((await call(e, 'PUT', `/v1/c/${ID}/gm`, { token, writer: W1, body: 'eins' })).status).toBe(200);
    expect((await call(e, 'PUT', `/v1/c/${ID}/gm`, { token, writer: W2, body: 'fremd' })).status).toBe(403);
    expect((await call(e, 'PUT', `/v1/c/${ID}/gm`, { token, writer: W1, body: 'zwei' })).status).toBe(200);
    expect(await (await call(e, 'GET', `/v1/c/${ID}/gm`, { token })).text()).toBe('zwei');
  });

  it('listet die Plätze einer Kampagne', async () => {
    const e = env();
    const token = 'alt';
    const member = `m-${'b'.repeat(32)}`;
    await call(e, 'PUT', `/v1/c/${ID}/gm`, { token, writer: W1, body: 'x' });
    await call(e, 'PUT', `/v1/c/${ID}/${member}`, { token, writer: W2, body: 'y' });
    const { slots } = await (await call(e, 'GET', `/v1/c/${ID}`, { token })).json() as { slots: { slot: string }[] };
    expect(slots.map((s) => s.slot).sort()).toEqual(['gm', member]);
  });

  it('lehnt fremde Pfade und zu große Blobs ab', async () => {
    const e = { ...env(), MAX_BYTES: '10' };
    const token = 'alt';
    expect((await call(e, 'GET', `/v1/c/../gm`, { token })).status).toBe(404);
    expect((await call(e, 'PUT', `/v1/c/${ID}/gm`, { token, writer: W1, body: 'x'.repeat(11) })).status).toBe(413);
  });
});

describe('Kampagnencode', () => {
  it('ist 8 Zeichen lang und ohne verwechselbare Zeichen', () => {
    for (let i = 0; i < 50; i++) expect(generateCampaignCode()).toMatch(/^[A-HJ-NP-Za-km-z2-9]{8}$/);
  });

  it('unterscheidet Groß- und Kleinschreibung', async () => {
    expect(await campaignIdOf('AbCd1234')).not.toBe(await campaignIdOf('abcd1234'));
  });

  it('verschlüsselt so, dass nur derselbe Code am selben Platz öffnet', async () => {
    const key = await campaignKeyOf('Tq7mXa2K');
    const sealed = await sealJson(key, 'c/gm', { hallo: 'welt' });
    expect(await openJson(key, 'c/gm', sealed)).toEqual({ hallo: 'welt' });
    await expect(openJson(key, 'c/m-x', sealed)).rejects.toThrow(/Entschlüsseln/);
    await expect(openJson(await campaignKeyOf('Tq7mXa2k'), 'c/gm', sealed)).rejects.toThrow(/Entschlüsseln/);
  });
});

describe('normalizeServerUrl', () => {
  it('ergänzt https:// und lässt ein angegebenes Schema stehen', () => {
    expect(normalizeServerUrl(' gruppe.workers.dev/ ')).toBe('https://gruppe.workers.dev');
    expect(normalizeServerUrl('https://gruppe.workers.dev')).toBe('https://gruppe.workers.dev');
    expect(normalizeServerUrl('http://localhost:1420/__share')).toBe('http://localhost:1420/__share');
    expect(normalizeServerUrl('  ')).toBe('');
  });
});

describe('Gruppeneinladung', () => {
  it('wird auch mitten im Begleittext und mit verlorenen Zeilenumbrüchen erkannt', () => {
    const invitation = groupInvitation('Donnerstagsrunde', 'gruppe.workers.dev', 'geheim');
    const message = invitationWithText(invitationText('Donnerstagsrunde'), invitation);
    const expected = { name: 'Donnerstagsrunde', serverUrl: 'https://gruppe.workers.dev', token: 'geheim' };
    expect(parseGroupInvitation(message)).toEqual(expected);
    expect(parseGroupInvitation(message.replace(/\n/g, ' '))).toEqual(expected);
    expect(parseGroupInvitation('Hallo, hier ist nichts')).toBeNull();
  });
});
