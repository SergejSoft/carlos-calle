// Shared by the sign-up sheet (browser) and the roster function (netlify/functions/roster.mts).

export const SUPERTORNEO = {
  // Storage key: change it for a new event to start with an empty sheet.
  key: 'supertorneo-navidad-2026',
  teams: ['A', 'B', 'C', 'D', 'E', 'F'],
  // Registration closed (17 Dec 2026): players can no longer join. Organisers
  // (admin key) can still add, edit, move and remove players.
  registrationClosed: true,
  caps: { girls: 2, boys: 4 },
  maxNameLength: 40,
} as const;

export type Gender = 'girls' | 'boys';

export interface PublicEntry {
  id: string;
  name: string;
  // Only in the organiser view (requests with the admin key). The public roster
  // never carries phone numbers.
  phone?: string;
}

export interface PublicTeam {
  girls: PublicEntry[];
  boys: PublicEntry[];
}

export interface PublicRoster {
  teams: Record<string, PublicTeam>;
  updatedAt: string | null;
}

export type RosterAction =
  | { action: 'join'; team: string; gender: Gender; name: string; phone?: string }
  | { action: 'rename'; id: string; token?: string; name: string; phone?: string }
  | { action: 'leave'; id: string; token?: string }
  | { action: 'move'; id: string; team: string; gender: Gender };

export function normalizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    // Strip control characters (newlines etc.) so names stay on one line.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SUPERTORNEO.maxNameLength);
}

// Turns what people type into one international format (+34612345678).
// Spanish mobile/landline numbers may be typed without +34. Returns '' when the
// input is not a plausible phone number.
export function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let phone = raw.trim().replace(/[\s().\-/]/g, '');
  if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
  if (!phone.startsWith('+')) {
    if (!/^[6789]\d{8}$/.test(phone)) return '';
    phone = `+34${phone}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : '';
}
