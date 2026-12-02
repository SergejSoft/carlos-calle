// Shared by the sign-up sheet (browser) and the roster function (netlify/functions/roster.mts).

export const SUPERTORNEO = {
  // Storage key: change it for a new event to start with an empty sheet.
  key: 'supertorneo-navidad-2026',
  teams: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
  caps: { girls: 2, boys: 4 },
  maxNameLength: 40,
} as const;

export type Gender = 'girls' | 'boys';

export interface PublicEntry {
  id: string;
  name: string;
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
  | { action: 'join'; team: string; gender: Gender; name: string }
  | { action: 'rename'; id: string; token?: string; name: string }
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
