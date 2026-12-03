import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Pencil, Plus, Shield, X } from 'lucide-react';
import { Language } from '../types';
import { translations } from '../data/translations';
import {
  SUPERTORNEO,
  type Gender,
  type PublicEntry,
  type PublicRoster,
  type RosterAction,
} from '../data/supertorneo';
import { trackEvent } from '../utils/analytics';

interface Props {
  language: Language;
}

const API = '/api/roster';
const MINE_KEY = `${SUPERTORNEO.key}:mine`;
const ADMIN_KEY = `${SUPERTORNEO.key}:admin`;
const POLL_MS = 15000;
const GENDERS: Gender[] = ['girls', 'boys'];
const PAGE_URL = 'https://carlos-calle.pro/tournaments';

type Mine = Record<string, string>; // entry id -> edit token

type Editing =
  | { kind: 'join'; team: string; gender: Gender }
  | { kind: 'rename'; id: string }
  | null;

function readMine(): Mine {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeMine(mine: Mine) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(mine));
  } catch {
    // Private mode: entries still work for this visit.
  }
}

// Read ?admin=KEY once, keep it for the browser session, and drop it from the URL.
function readAdminKey(): string | null {
  try {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get('admin');
    if (fromUrl) {
      sessionStorage.setItem(ADMIN_KEY, fromUrl);
      url.searchParams.delete('admin');
      window.history.replaceState(null, '', url.toString());
    }
    return sessionStorage.getItem(ADMIN_KEY);
  } catch {
    return null;
  }
}

function countPlayers(roster: PublicRoster | null): number {
  if (!roster) return 0;
  return Object.values(roster.teams).reduce((n, t) => n + t.girls.length + t.boys.length, 0);
}

// Teams go up by Playtomic level in 0.25 steps: A = 0.5–0.75 (total beginners) … J = 2.75–3.0 (max).
const PLAYTOMIC_MIN = 0.5;
const PLAYTOMIC_STEP = 0.25;

function formatLevel(n: number, decimalComma: boolean): string {
  const text = Number.isInteger(n * 2) ? n.toFixed(1) : n.toFixed(2);
  return decimalComma ? text.replace('.', ',') : text;
}

function levelLabel(
  s: { level: string; levelFirst: string; levelLast: string },
  team: string,
  decimalComma = false
): string {
  const i = SUPERTORNEO.teams.indexOf(team as (typeof SUPERTORNEO.teams)[number]);
  const low = PLAYTOMIC_MIN + i * PLAYTOMIC_STEP;
  const range = `${formatLevel(low, decimalComma)}–${formatLevel(low + PLAYTOMIC_STEP, decimalComma)}`;
  const level = s.level.replace('{range}', range);
  if (i === 0) return `${level} · ${s.levelFirst}`;
  if (i === SUPERTORNEO.teams.length - 1) return `${level} · ${s.levelLast}`;
  return level;
}

// Same layout as the message Carlos posts in the WhatsApp group, with the names filled in.
function whatsappList(roster: PublicRoster): string {
  const line = '━━━━━━━━━━━━━━';
  const parts = [
    '🎄🔥🏆 SUPERTORNEO DE NAVIDAD 🏆🔥🎄',
    '',
    '📅 Sábado 19 de diciembre · todo el día',
    '🍽️ Comida y bebida incluidas · 25€ por jugador',
    '📈 Niveles Playtomic: A = 0,5 (principiantes totales) … J = 3,0 (máximo)',
    '',
    '📋 LISTADO DE EQUIPOS',
    '',
  ];
  for (const t of SUPERTORNEO.teams) {
    const team = roster.teams[t];
    parts.push(line, '', `🔵 EQUIPO ${t} · ${levelLabel(translations.es.tournamentsPage.highlight.signup, t, true)}`, '', '👩 Chicas:');
    for (let i = 0; i < SUPERTORNEO.caps.girls; i++) parts.push(`${i + 1}. ${team.girls[i]?.name ?? ''}`);
    parts.push('', '👨 Chicos:');
    for (let i = 0; i < SUPERTORNEO.caps.boys; i++) {
      parts.push(`${SUPERTORNEO.caps.girls + i + 1}. ${team.boys[i]?.name ?? ''}`);
    }
    parts.push('');
  }
  const girls = Object.values(roster.teams).reduce((n, t) => n + t.girls.length, 0);
  const boys = Object.values(roster.teams).reduce((n, t) => n + t.boys.length, 0);
  const total = SUPERTORNEO.teams.length * (SUPERTORNEO.caps.girls + SUPERTORNEO.caps.boys);
  parts.push(
    line,
    '',
    `✅ APUNTADOS: ${girls + boys}/${total}`,
    `👩 ${girls} chicas · 👨 ${boys} chicos`,
    '',
    `👉 Apúntate aquí: ${PAGE_URL}#apuntate`
  );
  return parts.join('\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export default function SignupSheet({ language }: Props) {
  const s = translations[language].tournamentsPage.highlight.signup;
  const [roster, setRoster] = useState<PublicRoster | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [mine, setMine] = useState<Mine>(readMine);
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isAdmin = Boolean(adminKey);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(API, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setRoster(data.roster);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    setAdminKey(readAdminKey());
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select(); // renaming: typing replaces the old name
    }
  }, [editing]);

  // Forget tokens for entries that no longer exist (removed by the organisers).
  useEffect(() => {
    if (!roster) return;
    const ids = new Set<string>();
    Object.values(roster.teams).forEach((t) => [...t.girls, ...t.boys].forEach((e) => ids.add(e.id)));
    const kept = Object.fromEntries(Object.entries(mine).filter(([id]) => ids.has(id)));
    if (Object.keys(kept).length !== Object.keys(mine).length) {
      setMine(kept);
      writeMine(kept);
    }
  }, [roster, mine]);

  const send = async (body: RosterAction): Promise<Record<string, unknown> | null> => {
    setBusy(true);
    setError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminKey) headers['x-admin-key'] = adminKey;
      const res = await fetch(API, { method: 'POST', headers, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (data.roster) setRoster(data.roster);
      if (!res.ok) {
        const code = typeof data.error === 'string' ? data.error : 'network';
        setError(s.errors[code as keyof typeof s.errors] ?? s.errors.network);
        return null;
      }
      return data;
    } catch {
      setError(s.errors.network);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const startJoin = (team: string, gender: Gender) => {
    setEditing({ kind: 'join', team, gender });
    setDraft('');
    setError(null);
  };

  const startRename = (entry: PublicEntry) => {
    setEditing({ kind: 'rename', id: entry.id });
    setDraft(entry.name);
    setError(null);
  };

  const cancel = () => {
    setEditing(null);
    setDraft('');
  };

  const save = async () => {
    if (!editing || busy) return;
    const name = draft.trim();
    if (!name) {
      setError(s.errors.emptyName);
      return;
    }
    if (editing.kind === 'join') {
      const data = await send({ action: 'join', team: editing.team, gender: editing.gender, name });
      if (data && typeof data.id === 'string' && typeof data.token === 'string') {
        const next = { ...mine, [data.id]: data.token };
        setMine(next);
        writeMine(next);
        trackEvent('supertorneo_join', { team: editing.team, gender: editing.gender });
        cancel();
      }
    } else {
      const data = await send({ action: 'rename', id: editing.id, token: mine[editing.id], name });
      if (data) cancel();
    }
  };

  const remove = async (entry: PublicEntry) => {
    if (!window.confirm(s.confirmRemove.replace('{name}', entry.name))) return;
    const data = await send({ action: 'leave', id: entry.id, token: mine[entry.id] });
    if (data) {
      const next = { ...mine };
      delete next[entry.id];
      setMine(next);
      writeMine(next);
    }
  };

  const move = async (entry: PublicEntry, target: string) => {
    const [team, gender] = target.split(':') as [string, Gender];
    await send({ action: 'move', id: entry.id, team, gender });
  };

  const handleCopy = async () => {
    if (!roster) return;
    if (await copyText(whatsappList(roster))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const total = SUPERTORNEO.teams.length * (SUPERTORNEO.caps.girls + SUPERTORNEO.caps.boys);
  const players = countPlayers(roster);
  const myCount = Object.keys(mine).length;

  const nameInput = (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => e.key === 'Escape' && cancel()}
        maxLength={SUPERTORNEO.maxNameLength}
        placeholder={s.namePlaceholder}
        aria-label={s.namePlaceholder}
        className="min-w-0 flex-1 rounded-md bg-white px-2 py-1.5 text-sm text-slate-900 outline-none ring-2 ring-lime-400"
        disabled={busy}
      />
      <button
        type="submit"
        disabled={busy}
        aria-label={s.save}
        className="rounded-md bg-lime-400 p-1.5 text-slate-900 hover:bg-lime-300 disabled:opacity-50"
      >
        <Check size={16} />
      </button>
      <button
        type="button"
        onClick={cancel}
        aria-label={s.cancel}
        className="rounded-md p-1.5 text-gray-300 hover:bg-white/10"
      >
        <X size={16} />
      </button>
    </form>
  );

  return (
    <div id="apuntate" className="scroll-mt-24 px-6 md:px-10 pb-8 md:pb-10">
      <div className="rounded-xl bg-white/5 p-5 md:p-6 ring-1 ring-white/10">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-2">
          <h3 className="text-2xl font-bold text-white">{s.title}</h3>
          <span className="text-sm font-semibold text-lime-400">
            {s.playersCount.replace('{n}', String(players)).replace('{total}', String(total))}
          </span>
        </div>
        <p className="text-gray-300 mb-5">{s.intro}</p>

        {isAdmin && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-amber-400/15 px-3 py-2 text-sm text-amber-200">
            <Shield size={16} />
            {s.adminMode}
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {!roster ? (
          <p className="py-8 text-center text-gray-400">{loadFailed ? s.errors.load : s.loading}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {SUPERTORNEO.teams.map((t) => {
              const team = roster.teams[t];
              const count = team.girls.length + team.boys.length;
              const cap = SUPERTORNEO.caps.girls + SUPERTORNEO.caps.boys;
              return (
                <div key={t} className="rounded-lg bg-slate-800 p-3 ring-1 ring-white/10">
                  <div className="mb-2 flex items-start justify-between">
                    <span className="font-bold text-white">
                      {s.team} {t}
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-lime-400">
                        {levelLabel(s, t, language !== 'en')}
                      </span>
                    </span>
                    <span
                      className={`text-xs font-semibold ${count === cap ? 'text-lime-400' : 'text-gray-400'}`}
                    >
                      {count === cap ? s.full : `${count}/${cap}`}
                    </span>
                  </div>
                  {GENDERS.map((g) => {
                    const list = team[g];
                    const free = SUPERTORNEO.caps[g] - list.length;
                    return (
                      <div key={g} className="mb-2 last:mb-0">
                        <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-400">
                          {g === 'girls' ? s.girls : s.boys}
                        </p>
                        <ul className="space-y-1">
                          {list.map((entry) => {
                            const own = Boolean(mine[entry.id]);
                            const canEdit = own || isAdmin;
                            if (editing?.kind === 'rename' && editing.id === entry.id) {
                              return <li key={entry.id}>{nameInput}</li>;
                            }
                            return (
                              <li
                                key={entry.id}
                                className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm ${
                                  own ? 'bg-lime-400 font-semibold text-slate-900' : 'bg-white/10 text-gray-100'
                                }`}
                              >
                                <span className="min-w-0 flex-1 truncate" title={entry.name}>
                                  {entry.name}
                                  {own && <span className="ml-1 text-xs font-normal">({s.you})</span>}
                                </span>
                                {canEdit && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startRename(entry)}
                                      aria-label={`${s.edit}: ${entry.name}`}
                                      className="rounded p-0.5 opacity-70 hover:opacity-100"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => remove(entry)}
                                      aria-label={`${s.remove}: ${entry.name}`}
                                      className="rounded p-0.5 opacity-70 hover:opacity-100"
                                    >
                                      <X size={14} />
                                    </button>
                                  </>
                                )}
                                {isAdmin && (
                                  <select
                                    aria-label={`${s.move}: ${entry.name}`}
                                    value={`${t}:${g}`}
                                    onChange={(e) => move(entry, e.target.value)}
                                    className="ml-1 rounded bg-slate-700 px-1 py-0.5 text-xs text-white"
                                  >
                                    {SUPERTORNEO.teams.map((tt) =>
                                      GENDERS.map((gg) => (
                                        <option key={`${tt}:${gg}`} value={`${tt}:${gg}`}>
                                          {tt} · {gg === 'girls' ? s.girls : s.boys}
                                        </option>
                                      ))
                                    )}
                                  </select>
                                )}
                              </li>
                            );
                          })}
                          {free > 0 &&
                            (editing?.kind === 'join' && editing.team === t && editing.gender === g ? (
                              <li>{nameInput}</li>
                            ) : (
                              Array.from({ length: free }, (_, i) => (
                                <li key={`free-${i}`}>
                                  <button
                                    type="button"
                                    onClick={() => startJoin(t, g)}
                                    disabled={busy}
                                    className="flex w-full items-center gap-1 rounded-md border border-dashed border-white/25 px-2 py-1.5 text-left text-sm text-gray-400 hover:border-lime-400 hover:text-lime-400 disabled:opacity-50"
                                  >
                                    <Plus size={14} />
                                    {s.free}
                                  </button>
                                </li>
                              ))
                            ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!roster}
            className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? s.copied : s.copy}
          </button>
          <p className="text-sm text-gray-400">{myCount > 0 ? s.mineHint : s.privacyHint}</p>
        </div>
      </div>
    </div>
  );
}
