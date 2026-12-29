import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../../share-server/src/handler';
import { memoryStore } from '../../share-server/src/memoryStore';

type Files = Map<string, string>;
interface Computer { files: Files; secrets: Map<string, string> }
const computer = (): Computer => ({ files: new Map(), secrets: new Map() });
let pc = computer();
let env = { BLOBS: memoryStore(), GROUP_TOKEN: 'dev' };
let failing = (_method: string, _url: string) => false;

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');
const text = (s: string) => Buffer.from(s, 'base64').toString('utf8');
const under = (path: string) => [...pc.files.keys()].filter((p) => p.startsWith(`${path}/`));

/** Dateien liegen Base64-kodiert, damit Bilder und Texte denselben Weg gehen. */
const commands: Record<string, (a: Record<string, string>) => unknown> = {
  read_file_base64: ({ path }) => {
    if (!pc.files.has(path)) throw new Error(`fehlt: ${path}`);
    return pc.files.get(path);
  },
  read_file_content: ({ path }) => text(commands.read_file_base64({ path }) as string),
  write_file_base64: ({ path, data }) => void pc.files.set(path, data),
  write_file_content: ({ path, content }) => void pc.files.set(path, b64(content)),
  file_hashes: ({ path }) => Object.fromEntries(under(path).map((p) => [p.slice(path.length + 1), 'x'])),
  list_entries: ({ path }) => [...new Set(under(path).map((p) => p.slice(path.length + 1)).filter((p) => p.includes('/')).map((p) => p.split('/')[0]))]
    .map((name) => ({ name, is_dir: true })),
  delete_path: ({ path }) => [path, ...under(path)].forEach((p) => pc.files.delete(p)),
  rename_file: ({ oldPath, newPath }) => under(oldPath).forEach((p) => {
    pc.files.set(newPath + p.slice(oldPath.length), pc.files.get(p)!);
    pc.files.delete(p);
  }),
  load_api_key: ({ provider }) => pc.secrets.get(provider) ?? null,
  save_api_key: ({ provider, key }) => void pc.secrets.set(provider, key),
};
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, a: Record<string, string>) => {
    if (!commands[cmd]) throw new Error(`unbekannt: ${cmd}`);
    return commands[cmd](a);
  },
}));
vi.mock('../../src/lib/services/sharing/groups', () => ({
  findGroup: async () => ({ id: 'g', name: 'G', serverUrl: 'https://share.example' }),
  groupToken: async () => 'dev',
}));

const { enableSharing, fetchParty, loadCampaignShare, loadPartyCards, publishCampaign, shareCode } = await import('../../src/lib/services/sharing/gmShare');
const { joinCampaign, loadJoined, loadJoinedBundle, ownMemberId, refreshJoined } = await import('../../src/lib/services/sharing/playerShare');
const { acceptHandover, checkHandover, followAsPlayer, offerCampaign, withdrawHandover } = await import('../../src/lib/services/sharing/handover');
const { isSafePath } = await import('../../src/lib/services/sharing/campaignPackage');
const { memberLabel, memberLabelWithCode } = await import('../../src/lib/services/sharing/members');

const DIR = './vault/campaigns/silberhafen';
const IMAGE = Buffer.from([0, 255, 137, 80, 13, 10, 200]).toString('base64');
const put = (path: string, content: string) => pc.files.set(path, b64(content));
const get = (path: string) => text(pc.files.get(path)!);

async function setup() {
  const [gm, sam, mia] = [computer(), computer(), computer()];
  pc = gm;
  put(`${DIR}/campaign.md`, '# Silberhafen\nDer Bürgermeister ist ein Doppelgänger.');
  put(`${DIR}/acts/eins/encounters/hafen.json`, JSON.stringify({ monsters: [{ slug: 'kaikrabbe' }, { slug: 'aboleth' }] }));
  put(`${DIR}/party/alt/character.json`, '{}');
  pc.files.set(`${DIR}/handouts/karte.png`, IMAGE);
  put('./vault/monsters/tiere/kaikrabbe.json', JSON.stringify({ name: 'Kaikrabbe', source: 'homebrew' }));
  put('./vault/monsters/tiere/unbenutzt.json', JSON.stringify({ name: 'Unbenutzt', source: 'homebrew' }));
  put('./vault/monsters/aberrationen/aboleth.json', JSON.stringify({ name: 'Aboleth', source: 'mm-2024' }));
  let share = await publishCampaign('silberhafen', 'Silberhafen', await enableSharing('silberhafen', 'g'));
  const code = await shareCode(share);
  pc = sam;
  const samJoined = await joinCampaign('g', code, [], ' Sam ');
  pc = mia;
  const miaJoined = await joinCampaign('g', code, []);
  pc = gm;
  const fetched = await fetchParty('silberhafen', share);
  share = fetched.share;
  const to = fetched.party.members.find((m) => m.memberId === samJoined.memberId)!;
  return { gm, sam, mia, share, samJoined, miaJoined, to, party: fetched.party };
}

beforeEach(() => {
  env = { BLOBS: memoryStore(), GROUP_TOKEN: 'dev' };
  failing = () => false;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (failing(init.method!, url)) throw new Error('offline');
    return handle(new Request(url, init), env);
  });
});

describe('Mitspieler ohne Charakter', () => {
  it('erscheinen bei der Spielleitung mit Namen oder Kürzel', async () => {
    const { party, miaJoined } = await setup();
    expect(party.members.map(memberLabel).sort()).toEqual([`Gast ${miaJoined.memberId.slice(0, 4).toUpperCase()}`, 'Sam'].sort());
  });

  it('nennt vor dem gewählten Namen den Spieler- und den Charakternamen', () => {
    const card = (name: string, playerName: string) => ({ name, playerName }) as never;
    expect(memberLabel({ memberId: 'ab12', displayName: 'X', cards: [card('Silvy', ''), card('Bo', 'Sam')] })).toBe('Sam');
    expect(memberLabel({ memberId: 'ab12', displayName: 'X', cards: [card('Silvy', '')] })).toBe('Silvy');
  });

  it('hängt das Kürzel nur an, wenn es nicht schon im Namen steht', () => {
    const member = { memberId: 'ab12cd', publicKey: '', cards: [] };
    expect(memberLabelWithCode({ ...member, displayName: 'Sam' })).toBe('Sam (AB12)');
    expect(memberLabelWithCode({ ...member, displayName: '' })).toBe('Gast AB12');
  });
});

describe('Kampagne übergeben', () => {
  it('bringt Kampagne, Bilder, eigene Monster und Schreibrecht zum Empfänger', async () => {
    const { gm, sam, mia, share, samJoined, miaJoined, to } = await setup();
    const offered = await offerCampaign('silberhafen', share, to);
    await expect(publishCampaign('silberhafen', 'Silberhafen', offered)).rejects.toThrow(/übergeben/);

    pc = sam;
    const accepted = await acceptHandover(await refreshJoined(samJoined));
    expect(accepted).toEqual({ campaignPath: 'silberhafen', published: true });
    expect(get(`${DIR}/campaign.md`)).toContain('Doppelgänger');
    expect(pc.files.get(`${DIR}/handouts/karte.png`)).toBe(IMAGE);
    expect(pc.files.has(`${DIR}/party/alt/character.json`)).toBe(false);
    expect(under('./vault/monsters')).toEqual(['./vault/monsters/tiere/kaikrabbe.json']);
    expect((await loadJoined(share.campaignId)).leading).toBe(true);
    const samShare = (await loadCampaignShare('silberhafen'))!;
    expect(samShare.fetchedAt).not.toBe('');
    expect((await loadPartyCards('silberhafen')).members.map((m) => m.memberId)).toContain(miaJoined.memberId);
    expect(await ownMemberId(share.campaignId)).toBe(samJoined.memberId);
    await publishCampaign('silberhafen', 'Silberhafen II', samShare);

    pc = mia;
    expect((await refreshJoined(miaJoined)).campaignName).toBe('Silberhafen II');

    pc = gm;
    const done = await checkHandover('silberhafen', offered);
    expect(done.handover?.done).toBe(true);
    await expect(publishCampaign('silberhafen', 'Alt', { ...done, handover: undefined })).rejects.toThrow(/gehört jemand anderem/);
    expect((await followAsPlayer(done)).campaignName).toBe('Silberhafen II');
    expect((await env.BLOBS.list({ prefix: '' })).objects).toHaveLength(4);
  });

  it('kann nur der Empfänger öffnen', async () => {
    const { mia, share, miaJoined, to } = await setup();
    await offerCampaign('silberhafen', share, to);
    pc = mia;
    const joined = await refreshJoined(miaJoined);
    await expect(acceptHandover(joined)).rejects.toThrow(/zurückgezogen/);
    await expect(acceptHandover({ ...joined, memberId: to.memberId })).rejects.toThrow(/nicht öffnen/);
    expect(under('./vault/campaigns')).toEqual([]);
  });

  it('lässt sich zurückziehen, danach geht das Veröffentlichen weiter', async () => {
    const { sam, gm, share, samJoined, to } = await setup();
    const offered = await offerCampaign('silberhafen', share, to);
    const back = await withdrawHandover('silberhafen', offered);
    expect(back.handover).toBeUndefined();
    await publishCampaign('silberhafen', 'Silberhafen', back);
    pc = sam;
    await expect(acceptHandover(samJoined)).rejects.toThrow(/zurückgezogen/);
    expect((await loadJoinedBundle(share.campaignId))?.handover).toBeUndefined();
    pc = gm;
    expect((await env.BLOBS.list({ prefix: '' })).objects).toHaveLength(3);
  });

  it('hinterlässt nichts, wenn die Verbindung vor dem Wechsel abbricht', async () => {
    const { sam, gm, share, samJoined, to } = await setup();
    const offered = await offerCampaign('silberhafen', share, to);
    pc = sam;
    failing = (method) => method === 'DELETE';
    await expect(acceptHandover(samJoined)).rejects.toThrow(/nicht erreichbar/);
    expect(under('./vault/campaigns')).toEqual([]);
    pc = gm;
    expect((await checkHandover('silberhafen', offered)).handover?.done).toBe(false);
    failing = () => false;
    pc = sam;
    expect((await acceptHandover(samJoined)).published).toBe(true);
  });

  it('behält die Kampagne, wenn erst das Veröffentlichen scheitert', async () => {
    const { sam, share, samJoined, to } = await setup();
    await offerCampaign('silberhafen', share, to);
    pc = sam;
    failing = (method) => method === 'PUT';
    expect((await acceptHandover(samJoined)).published).toBe(false);
    failing = () => false;
    await publishCampaign('silberhafen', 'Silberhafen', (await loadCampaignShare('silberhafen'))!);
  });

  it('gibt die Kampagne zurück, die alte Fassung bleibt daneben erhalten', async () => {
    const { gm, sam, share, samJoined, to } = await setup();
    const offered = await offerCampaign('silberhafen', share, to);
    pc = sam;
    await acceptHandover(samJoined);
    put(`${DIR}/campaign.md`, '# Silberhafen\nWeitergespielt.');
    pc = gm;
    const gmJoined = await followAsPlayer(await checkHandover('silberhafen', offered));
    pc = sam;
    const r = await fetchParty('silberhafen', (await loadCampaignShare('silberhafen'))!);
    const samOffer = await offerCampaign('silberhafen', r.share, r.party.members.find((m) => m.memberId === gmJoined.memberId)!);
    pc = gm;
    expect((await acceptHandover(await refreshJoined(gmJoined))).campaignPath).toBe('silberhafen');
    expect(get(`${DIR}/campaign.md`)).toContain('Weitergespielt');
    expect(get(`${DIR}-alte-kopie/campaign.md`)).toContain('Doppelgänger');
    expect(pc.files.has(`${DIR}-alte-kopie/share.json`)).toBe(false);
    pc = sam;
    const again = await followAsPlayer(await checkHandover('silberhafen', samOffer));
    expect(again).toMatchObject({ memberId: samJoined.memberId, displayName: 'Sam', leading: false });
    expect(await ownMemberId(share.campaignId)).toBe('');
  });

  it('teilt große Kampagnen auf mehrere Plätze auf', async () => {
    const { sam, share, samJoined, to } = await setup();
    const big = Buffer.alloc(9 * 1024 * 1024, 7).toString('base64');
    pc.files.set(`${DIR}/maps/gross.png`, big);
    const offered = await offerCampaign('silberhafen', share, to);
    expect(offered.handover!.slots.length).toBe(2);
    pc = sam;
    await acceptHandover(samJoined);
    expect(pc.files.get(`${DIR}/maps/gross.png`) === big).toBe(true);
  });
});

describe('isSafePath', () => {
  it('lässt keinen Pfad aus dem Zielordner heraus', () => {
    expect(isSafePath('acts/eins/index.md')).toBe(true);
    for (const p of ['../x', '/etc/x', 'a/../b', 'a\\..\\b', 'C:/x', '.git/config', '']) expect(isSafePath(p)).toBe(false);
  });
});
