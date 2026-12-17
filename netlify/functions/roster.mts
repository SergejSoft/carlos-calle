import { getStore } from '@netlify/blobs';
import type { Config, Context } from '@netlify/functions';
import {
  SUPERTORNEO,
  normalizeName,
  normalizePhone,
  type Gender,
  type PublicRoster,
  type RosterAction,
} from '../../src/data/supertorneo';

// Sign-up sheet for the Supertorneo. Players need no account: joining returns a
// random token that the browser keeps, and only that token (or the admin key)
// can rename or remove the entry. The admin key is the ADMIN_KEY env variable.
// New players also leave a phone number so the organisers can confirm they are
// coming. Phone numbers are only ever sent to requests with the admin key.

interface StoredEntry {
  id: string;
  name: string;
  tokenHash: string;
  createdAt: string;
  phone?: string; // missing for players who joined before phones were asked
}

interface StoredRoster {
  teams: Record<string, { girls: StoredEntry[]; boys: StoredEntry[] }>;
  updatedAt: string | null;
}

class RosterError extends Error {
  constructor(public code: string, public status = 400) {
    super(code);
  }
}

const GENDERS: Gender[] = ['girls', 'boys'];

function emptyRoster(): StoredRoster {
  const teams: StoredRoster['teams'] = {};
  for (const t of SUPERTORNEO.teams) teams[t] = { girls: [], boys: [] };
  return { teams, updatedAt: null };
}

// Builds the roster sent to the browser. Fields are copied one by one (never
// spread), so phone numbers and token hashes only leave the server when asked
// for by an organiser.
function toPublic(roster: StoredRoster, isAdmin = false): PublicRoster {
  const pick = ({ id, name, phone }: StoredEntry) =>
    isAdmin ? { id, name, phone: phone ?? '' } : { id, name };
  const teams: PublicRoster['teams'] = {};
  for (const t of SUPERTORNEO.teams) {
    const team = roster.teams[t] ?? { girls: [], boys: [] };
    teams[t] = { girls: team.girls.map(pick), boys: team.boys.map(pick) };
  }
  return { teams, updatedAt: roster.updatedAt };
}

// Phone sent with a join or rename. Players must give a valid one when joining;
// organisers may leave it empty (e.g. adding someone they already know).
function readPhone(raw: unknown, required: boolean): string {
  const empty = typeof raw !== 'string' || raw.trim() === '';
  if (empty) {
    if (required) throw new RosterError('phone_required');
    return '';
  }
  const phone = normalizePhone(raw);
  if (!phone) throw new RosterError('phone_invalid');
  return phone;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, private',
      Vary: 'x-admin-key',
    },
  });
}

function findEntry(roster: StoredRoster, id: string) {
  for (const t of SUPERTORNEO.teams) {
    for (const g of GENDERS) {
      const list = roster.teams[t][g];
      const index = list.findIndex((e) => e.id === id);
      if (index !== -1) return { team: t, gender: g, list, index, entry: list[index] };
    }
  }
  return null;
}

function nameTaken(roster: StoredRoster, name: string, exceptId?: string): boolean {
  const lower = name.toLocaleLowerCase('es');
  return SUPERTORNEO.teams.some((t) =>
    GENDERS.some((g) =>
      roster.teams[t][g].some((e) => e.id !== exceptId && e.name.toLocaleLowerCase('es') === lower)
    )
  );
}

function checkSlot(team: unknown, gender: unknown): { team: string; gender: Gender } {
  if (typeof team !== 'string' || !(SUPERTORNEO.teams as readonly string[]).includes(team)) {
    throw new RosterError('invalid');
  }
  if (gender !== 'girls' && gender !== 'boys') throw new RosterError('invalid');
  return { team, gender };
}

async function authorize(entry: StoredEntry, token: unknown, isAdmin: boolean) {
  if (isAdmin) return;
  if (typeof token !== 'string' || (await sha256(token)) !== entry.tokenHash) {
    throw new RosterError('forbidden', 403);
  }
}

// Applies one action to the roster in place. Returns extra fields for the response.
async function apply(
  roster: StoredRoster,
  body: RosterAction,
  isAdmin: boolean
): Promise<Record<string, unknown>> {
  switch (body.action) {
    case 'join': {
      if (SUPERTORNEO.registrationClosed && !isAdmin) throw new RosterError('closed', 403);
      const { team, gender } = checkSlot(body.team, body.gender);
      const name = normalizeName(body.name);
      if (!name) throw new RosterError('invalid');
      const phone = readPhone(body.phone, !isAdmin);
      const list = roster.teams[team][gender];
      if (list.length >= SUPERTORNEO.caps[gender]) throw new RosterError('team_full', 409);
      if (nameTaken(roster, name)) throw new RosterError('name_taken', 409);
      const token = randomToken();
      const id = randomToken().slice(0, 12);
      const entry: StoredEntry = { id, name, tokenHash: await sha256(token), createdAt: new Date().toISOString() };
      if (phone) entry.phone = phone;
      list.push(entry);
      return { id, token };
    }
    case 'rename': {
      const found = findEntry(roster, String(body.id));
      if (!found) throw new RosterError('not_found', 404);
      await authorize(found.entry, body.token, isAdmin);
      const name = normalizeName(body.name);
      if (!name) throw new RosterError('invalid');
      if (nameTaken(roster, name, found.entry.id)) throw new RosterError('name_taken', 409);
      // An empty phone keeps the saved one (players never see their saved number).
      const phone = readPhone(body.phone, false);
      found.entry.name = name;
      if (phone) found.entry.phone = phone;
      return {};
    }
    case 'leave': {
      const found = findEntry(roster, String(body.id));
      if (!found) throw new RosterError('not_found', 404);
      await authorize(found.entry, body.token, isAdmin);
      found.list.splice(found.index, 1);
      return {};
    }
    case 'move': {
      if (!isAdmin) throw new RosterError('forbidden', 403);
      const { team, gender } = checkSlot(body.team, body.gender);
      const found = findEntry(roster, String(body.id));
      if (!found) throw new RosterError('not_found', 404);
      if (found.team === team && found.gender === gender) return {};
      const target = roster.teams[team][gender];
      if (target.length >= SUPERTORNEO.caps[gender]) throw new RosterError('team_full', 409);
      found.list.splice(found.index, 1);
      target.push(found.entry);
      return {};
    }
    default:
      throw new RosterError('invalid');
  }
}

export default async (req: Request, context: Context): Promise<Response> => {
  // Blob stores are shared by every deploy of the site, so test deploys (previews,
  // branch deploys, local dev) get their own store and never touch the real sheet.
  const isProduction = context.deploy?.context === 'production';
  const store = getStore({
    name: isProduction ? 'tournament-rosters' : 'tournament-rosters-test',
    consistency: 'strong',
  });
  const key = SUPERTORNEO.key;

  const load = async () => {
    let result = await store.getWithMetadata(key, { type: 'json' });
    // First production read: carry over sign-ups made on the preview (the sheet was
    // shared from the preview before launch). Runs only while production is empty.
    if (!result && isProduction) {
      const early = await getStore({ name: 'tournament-rosters-test', consistency: 'strong' }).get(key, {
        type: 'json',
      });
      if (early) {
        await store.setJSON(key, early, { onlyIfNew: true });
        result = await store.getWithMetadata(key, { type: 'json' });
      }
    }
    const roster = (result?.data as StoredRoster | undefined) ?? emptyRoster();
    // Make sure every configured team exists, even if the config grew.
    for (const t of SUPERTORNEO.teams) roster.teams[t] ??= { girls: [], boys: [] };
    return { roster, etag: result?.etag };
  };

  const adminKey = process.env.ADMIN_KEY;
  const isAdmin = Boolean(adminKey) && req.headers.get('x-admin-key') === adminKey;

  if (req.method === 'GET') {
    const { roster } = await load();
    return json({ roster: toPublic(roster, isAdmin) });
  }

  if (req.method !== 'POST') return json({ error: 'invalid' }, 405);

  let body: RosterAction;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  // Optimistic concurrency: write only if nobody changed the roster since we read
  // it, and retry otherwise. Two people tapping the last slot can't both get it.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { roster, etag } = await load();
    let extra: Record<string, unknown>;
    try {
      extra = await apply(roster, body, isAdmin);
    } catch (err) {
      if (err instanceof RosterError) {
        return json({ error: err.code, roster: toPublic(roster, isAdmin) }, err.status);
      }
      throw err;
    }
    roster.updatedAt = new Date().toISOString();
    const write = etag
      ? await store.setJSON(key, roster, { onlyIfMatch: etag })
      : await store.setJSON(key, roster, { onlyIfNew: true });
    if (write.modified) return json({ ...extra, roster: toPublic(roster, isAdmin) });
  }

  return json({ error: 'busy' }, 503);
};

export const config: Config = {
  path: '/api/roster',
};
