import 'server-only';
import { budgetStatus, COST_STEPS, emptyBreakdown, episodeCost, episodeTokens, readTokens, tokenCost, type CostBreakdown, type CostStep } from '@/lib/costs';
import { lastDays, madridDay } from '@/lib/format';
import { getProfiles, type Profile, defaultProfile, getProfile } from '@/lib/profiles';
import { countSince, startOfTodayMadrid } from '@/lib/quota';
import { getSettings } from '@/lib/settings';
import { spendRows, startOfMonthMadrid, sumRows } from '@/lib/spend';
import { db } from '@/lib/supabase/server';
import { LANGUAGES, STYLES, type Duration, type EpisodeStatus, type Kind, type Language, type Style } from '@/lib/types';

// Consultas de solo lectura del panel de administración. Todas pasan por el cliente con
// la clave secreta; quién puede llamarlas lo deciden las páginas (getStaff) y las acciones.

export const PAGE_SIZE = 25;

// ---------- Usuarios de Supabase Auth ----------

export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  bannedUntil: string | null;
}

/** Todas las cuentas (Supabase Auth pagina de 1000 en 1000). */
export async function listAuthUsers(): Promise<AuthUser[]> {
  const out: AuthUser[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`No pude leer los usuarios: ${error.message}`);
    for (const u of data.users) {
      out.push({
        id: u.id,
        email: u.email ?? '(sin email)',
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        bannedUntil: (u as { banned_until?: string | null }).banned_until ?? null,
      });
    }
    if (data.users.length < 1000) return out;
  }
}

export async function getAuthUser(id: string): Promise<AuthUser | null> {
  const { data, error } = await db().auth.admin.getUserById(id);
  if (error || !data.user) return null;
  const u = data.user;
  return {
    id: u.id,
    email: u.email ?? '(sin email)',
    createdAt: u.created_at,
    lastSignInAt: u.last_sign_in_at ?? null,
    bannedUntil: (u as { banned_until?: string | null }).banned_until ?? null,
  };
}

async function emailsById(ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  const map = new Map<string, string>();
  if (!unique.length) return map;
  // Con pocos usuarios sale más a cuenta una lista completa que una petición por id.
  if (unique.length > 5) {
    for (const u of await listAuthUsers()) map.set(u.id, u.email);
    return map;
  }
  await Promise.all(
    unique.map(async (id) => {
      const u = await getAuthUser(id);
      if (u) map.set(id, u.email);
    }),
  );
  return map;
}

// ---------- Resumen ----------

export interface DailyPoint {
  day: string;
  episodes: number;
  ready: number;
  failed: number;
  chats: number;
  signups: number;
  cost: number;
}

export interface Dashboard {
  users: { total: number; new7d: number; blocked: number; staff: number };
  episodes: { total: number; ready: number; failed: number; inProgress: number; hidden: number; featured: number; plays: number; today: number };
  chatsToday: number;
  limits: { episodesGlobalPerDay: number };
  month: { breakdown: CostBreakdown; newEpisodes: number; avgPerEpisode: number };
  budget: ReturnType<typeof budgetStatus>;
  daily: DailyPoint[];
  distribution: {
    language: Record<string, number>;
    style: Record<string, number>;
    duration: Record<string, number>;
    kind: Record<string, number>;
  };
  topPlayed: { id: string; slug: string; title: string; repo: string; settings: string; plays: number }[];
  failures: { id: string; slug: string; repo: string; error: string | null; updatedAt: string }[];
  running: { id: string; slug: string; repo: string; status: EpisodeStatus; detail: string | null; updatedAt: string }[];
  settings: Awaited<ReturnType<typeof getSettings>>;
}

function tally<T extends string>(values: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of values) out[v] = (out[v] ?? 0) + 1;
  return out;
}

export async function getDashboard(): Promise<Dashboard> {
  const settings = await getSettings();
  const days = 30;
  const since30 = new Date(`${lastDays(days)[0]}T00:00:00Z`).toISOString();
  const monthStart = startOfMonthMadrid();
  const earliest = since30 < monthStart ? since30 : monthStart;

  const [users, profilesRes, episodesRes, activityRes, spend, chatsToday, episodesToday] = await Promise.all([
    listAuthUsers(),
    db().from('profiles').select('user_id, role, blocked'),
    db().from('episodes').select('id, slug, owner, repo, title, status, status_detail, error, language, style, duration, kind, plays, hidden, featured, created_at, updated_at'),
    db().rpc('admin_daily_activity', { p_days: days }),
    spendRows(earliest, settings.pricing),
    countSince('chat', startOfTodayMadrid()),
    countSince('episode', startOfTodayMadrid()),
  ]);

  const episodes = episodesRes.data ?? [];
  const profiles = profilesRes.data ?? [];
  const weekAgo = Date.now() - 7 * 86_400_000;

  const monthRows = spend.filter((r) => r.at >= monthStart);
  const monthBreakdown = sumRows(monthRows);
  const newEpisodesMonth = episodes.filter((e) => e.created_at >= monthStart && e.status === 'ready').length;
  const episodeSpendMonth = monthBreakdown.total - monthBreakdown.chat;

  const costByDay = new Map<string, number>();
  for (const r of spend) costByDay.set(madridDay(r.at), (costByDay.get(madridDay(r.at)) ?? 0) + r.breakdown.total);
  const activity = new Map((activityRes.data ?? []).map((a) => [String(a.day).slice(0, 10), a]));
  const daily = lastDays(days).map((day) => {
    const a = activity.get(day);
    return {
      day,
      episodes: a?.episodes ?? 0,
      ready: a?.ready ?? 0,
      failed: a?.failed ?? 0,
      chats: a?.chats ?? 0,
      signups: a?.signups ?? 0,
      cost: costByDay.get(day) ?? 0,
    };
  });

  const ready = episodes.filter((e) => e.status === 'ready');
  return {
    users: {
      total: users.length,
      new7d: users.filter((u) => new Date(u.createdAt).getTime() >= weekAgo).length,
      blocked: profiles.filter((p) => p.blocked).length,
      staff: profiles.filter((p) => p.role !== 'user').length,
    },
    episodes: {
      total: episodes.length,
      ready: ready.length,
      failed: episodes.filter((e) => e.status === 'failed').length,
      inProgress: episodes.filter((e) => e.status !== 'ready' && e.status !== 'failed').length,
      hidden: episodes.filter((e) => e.hidden).length,
      featured: episodes.filter((e) => e.featured).length,
      plays: episodes.reduce((s, e) => s + e.plays, 0),
      today: episodesToday,
    },
    chatsToday,
    limits: { episodesGlobalPerDay: settings.limits.episodesGlobalPerDay },
    month: {
      breakdown: monthBreakdown,
      newEpisodes: newEpisodesMonth,
      avgPerEpisode: newEpisodesMonth ? episodeSpendMonth / newEpisodesMonth : 0,
    },
    budget: budgetStatus(monthBreakdown.total, settings.budget),
    daily,
    distribution: {
      language: tally(ready.map((e) => e.language)),
      style: tally(ready.map((e) => e.style)),
      duration: tally(ready.map((e) => e.duration)),
      kind: tally(ready.map((e) => e.kind)),
    },
    topPlayed: [...ready]
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        slug: e.slug,
        title: e.title ?? `${e.owner}/${e.repo}`,
        repo: `${e.owner}/${e.repo}`,
        settings: `${LANGUAGES[e.language as Language] ?? e.language} · ${STYLES[e.style as Style]?.label ?? e.style}`,
        plays: e.plays,
      })),
    failures: episodes
      .filter((e) => e.status === 'failed')
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, 5)
      .map((e) => ({ id: e.id, slug: e.slug, repo: `${e.owner}/${e.repo}`, error: e.error, updatedAt: e.updated_at })),
    running: episodes
      .filter((e) => e.status !== 'ready' && e.status !== 'failed')
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, 5)
      .map((e) => ({ id: e.id, slug: e.slug, repo: `${e.owner}/${e.repo}`, status: e.status as EpisodeStatus, detail: e.status_detail, updatedAt: e.updated_at })),
    settings,
  };
}

// ---------- Episodios ----------

export interface EpisodeFilters {
  q?: string;
  status?: 'ready' | 'failed' | 'running' | '';
  kind?: Kind | '';
  visibility?: 'hidden' | 'featured' | '';
  sort?: 'recent' | 'plays' | 'cost';
  page?: number;
}

export interface AdminEpisodeRow {
  id: string;
  slug: string;
  repo: string;
  title: string | null;
  kind: Kind;
  language: Language;
  duration: Duration;
  style: Style;
  status: EpisodeStatus;
  error: string | null;
  plays: number;
  featured: boolean;
  hidden: boolean;
  audioSeconds: number | null;
  cost: number;
  ownerId: string | null;
  ownerEmail: string | null;
  createdAt: string;
}

export async function listEpisodesAdmin(f: EpisodeFilters): Promise<{ rows: AdminEpisodeRow[]; total: number; page: number; pages: number }> {
  const { pricing } = await getSettings();
  let q = db()
    .from('episodes')
    .select('id, slug, owner, repo, title, kind, language, duration, style, status, error, plays, featured, hidden, audio_seconds, usage, user_id, created_at');
  if (f.status === 'ready' || f.status === 'failed') q = q.eq('status', f.status);
  if (f.status === 'running') q = q.not('status', 'in', '(ready,failed)');
  if (f.kind) q = q.eq('kind', f.kind);
  if (f.visibility === 'hidden') q = q.eq('hidden', true);
  if (f.visibility === 'featured') q = q.eq('featured', true);
  if (f.q) {
    // Se escapan los caracteres con significado en los filtros de PostgREST.
    const term = f.q.replace(/[%,()*]/g, ' ').trim();
    if (term) q = q.or(`repo.ilike.%${term}%,owner.ilike.%${term}%,title.ilike.%${term}%,slug.ilike.%${term}%`);
  }
  const { data, error } = await q.order('created_at', { ascending: false }).limit(2000);
  if (error) throw new Error(error.message);

  const owners = await emailsById((data ?? []).map((e) => e.user_id));
  let rows: AdminEpisodeRow[] = (data ?? []).map((e) => ({
    id: e.id,
    slug: e.slug,
    repo: `${e.owner}/${e.repo}`,
    title: e.title,
    kind: e.kind as Kind,
    language: e.language as Language,
    duration: e.duration as Duration,
    style: e.style as Style,
    status: e.status as EpisodeStatus,
    error: e.error,
    plays: e.plays,
    featured: e.featured,
    hidden: e.hidden,
    audioSeconds: e.audio_seconds,
    cost: episodeCost(e.usage, pricing).total,
    ownerId: e.user_id,
    ownerEmail: e.user_id ? (owners.get(e.user_id) ?? null) : null,
    createdAt: e.created_at,
  }));
  if (f.sort === 'plays') rows = rows.sort((a, b) => b.plays - a.plays);
  if (f.sort === 'cost') rows = rows.sort((a, b) => b.cost - a.cost);

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages };
}

export interface AdminEpisodeDetail extends AdminEpisodeRow {
  ref: string;
  baseRef: string | null;
  sha: string;
  tagline: string | null;
  statusDetail: string | null;
  attempts: number;
  updatedAt: string;
  breakdown: CostBreakdown;
  tokens: number;
  models: string[];
  ttsModels: string[];
  analysisId: string | null;
  analysisShared: number;
  extrasCost: number;
  chats: { count: number; cost: number };
  notes: number;
  chapters: number;
  turns: number;
  audit: AuditEntry[];
}

export async function getEpisodeAdmin(id: string): Promise<AdminEpisodeDetail | null> {
  const { pricing } = await getSettings();
  const { data: e } = await db().from('episodes').select('*').eq('id', id).maybeSingle();
  if (!e) return null;

  const [owner, analysisRes, shared, chatsRes, notesRes, audit] = await Promise.all([
    e.user_id ? getAuthUser(e.user_id) : Promise.resolve(null),
    e.analysis_id ? db().from('analyses').select('usage').eq('id', e.analysis_id).maybeSingle() : Promise.resolve({ data: null }),
    e.analysis_id
      ? db().from('episodes').select('id', { count: 'exact', head: true }).eq('analysis_id', e.analysis_id)
      : Promise.resolve({ count: 0 }),
    db().from('usage_events').select('meta').eq('kind', 'chat').eq('episode_id', id),
    db().from('notes').select('id', { count: 'exact', head: true }).eq('episode_id', id),
    listAudit({ targetType: 'episode', targetId: id, page: 1 }),
  ]);

  const usage = (e.usage ?? {}) as Record<string, unknown>;
  const breakdown = episodeCost(usage, pricing);
  const extrasUsage = (analysisRes.data?.usage as Record<string, unknown> | null)?.extras;
  const chatCost = (chatsRes.data ?? []).reduce((s, c) => s + tokenCost(readTokens(c.meta), pricing), 0);
  const models = [...new Set(['analysis', 'script', 'chapters'].map((k) => readTokens(usage[k])?.model).filter((m): m is string => Boolean(m)))];
  const tts = (usage.tts ?? {}) as { models?: string[] };

  return {
    id: e.id,
    slug: e.slug,
    repo: `${e.owner}/${e.repo}`,
    title: e.title,
    kind: e.kind as Kind,
    language: e.language as Language,
    duration: e.duration as Duration,
    style: e.style as Style,
    status: e.status as EpisodeStatus,
    error: e.error,
    plays: e.plays,
    featured: e.featured,
    hidden: e.hidden,
    audioSeconds: e.audio_seconds,
    cost: breakdown.total,
    ownerId: e.user_id,
    ownerEmail: owner?.email ?? null,
    createdAt: e.created_at,
    ref: e.ref,
    baseRef: e.base_ref,
    sha: e.sha,
    tagline: e.tagline,
    statusDetail: e.status_detail,
    attempts: e.attempts,
    updatedAt: e.updated_at,
    breakdown,
    tokens: episodeTokens(usage),
    models,
    ttsModels: Array.isArray(tts.models) ? tts.models : [],
    analysisId: e.analysis_id,
    analysisShared: 'count' in shared ? (shared.count ?? 0) : 0,
    extrasCost: tokenCost(readTokens(extrasUsage), pricing),
    chats: { count: chatsRes.data?.length ?? 0, cost: chatCost },
    notes: notesRes.count ?? 0,
    chapters: Array.isArray(e.chapters) ? e.chapters.length : 0,
    turns: Array.isArray(e.script) ? e.script.length : 0,
    audit: audit.rows,
  };
}

// ---------- Usuarios ----------

export interface UserFilters {
  q?: string;
  role?: 'user' | 'auditor' | 'admin' | '';
  state?: 'blocked' | 'active' | '';
  page?: number;
}

export interface AdminUserRow extends AuthUser {
  profile: Profile;
  episodes: number;
  episodesToday: number;
  chatsToday: number;
}

export async function listUsersAdmin(f: UserFilters): Promise<{ rows: AdminUserRow[]; total: number; page: number; pages: number }> {
  const today = startOfTodayMadrid();
  const [users, episodesRes, usageRes] = await Promise.all([
    listAuthUsers(),
    db().from('episodes').select('user_id'),
    db().from('usage_events').select('user_id, kind').gte('created_at', today),
  ]);
  const profiles = await getProfiles(users.map((u) => u.id));
  const count = (rows: { user_id: string | null }[] | null, extra?: (r: { user_id: string | null; kind?: string }) => boolean) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.user_id && (!extra || extra(r))) m.set(r.user_id, (m.get(r.user_id) ?? 0) + 1);
    return m;
  };
  const episodes = count(episodesRes.data);
  const epToday = count(usageRes.data, (r) => r.kind === 'episode');
  const chatToday = count(usageRes.data, (r) => r.kind === 'chat');

  let rows: AdminUserRow[] = users.map((u) => ({
    ...u,
    profile: profiles.get(u.id) ?? defaultProfile(u.id),
    episodes: episodes.get(u.id) ?? 0,
    episodesToday: epToday.get(u.id) ?? 0,
    chatsToday: chatToday.get(u.id) ?? 0,
  }));
  if (f.q) rows = rows.filter((r) => r.email.toLowerCase().includes(f.q!.toLowerCase()));
  if (f.role) rows = rows.filter((r) => r.profile.role === f.role);
  if (f.state === 'blocked') rows = rows.filter((r) => r.profile.blocked);
  if (f.state === 'active') rows = rows.filter((r) => !r.profile.blocked);
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages };
}

export interface AdminUserDetail extends AdminUserRow {
  cost30d: number;
  chats30d: number;
  recentEpisodes: { id: string; slug: string; repo: string; status: EpisodeStatus; createdAt: string; cost: number }[];
  audit: AuditEntry[];
}

export async function getUserAdmin(id: string): Promise<AdminUserDetail | null> {
  const user = await getAuthUser(id);
  if (!user) return null;
  const { pricing } = await getSettings();
  const today = startOfTodayMadrid();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [profile, episodesRes, todayRes, chatsRes, audit] = await Promise.all([
    getProfile(id),
    db().from('episodes').select('id, slug, owner, repo, status, usage, created_at').eq('user_id', id).order('created_at', { ascending: false }),
    db().from('usage_events').select('kind').eq('user_id', id).gte('created_at', today),
    db().from('usage_events').select('meta, created_at').eq('user_id', id).eq('kind', 'chat').gte('created_at', since),
    listAudit({ targetType: 'user', targetId: id, page: 1 }),
  ]);
  const eps = episodesRes.data ?? [];
  const chats = chatsRes.data ?? [];
  const cost30d =
    eps.filter((e) => e.created_at >= since).reduce((s, e) => s + episodeCost(e.usage, pricing).total, 0) +
    chats.reduce((s, c) => s + tokenCost(readTokens(c.meta), pricing), 0);
  return {
    ...user,
    profile,
    episodes: eps.length,
    episodesToday: (todayRes.data ?? []).filter((r) => r.kind === 'episode').length,
    chatsToday: (todayRes.data ?? []).filter((r) => r.kind === 'chat').length,
    cost30d,
    chats30d: chats.length,
    recentEpisodes: eps.slice(0, 20).map((e) => ({
      id: e.id,
      slug: e.slug,
      repo: `${e.owner}/${e.repo}`,
      status: e.status as EpisodeStatus,
      createdAt: e.created_at,
      cost: episodeCost(e.usage, pricing).total,
    })),
    audit: audit.rows,
  };
}

// ---------- Uso y costes ----------

export interface UsageReport {
  days: number;
  totals: CostBreakdown;
  daily: { day: string; breakdown: CostBreakdown }[];
  byModel: { model: string; calls: number; input: number; output: number; cacheRead: number; cacheWrite: number; cost: number }[];
  audioMinutes: number;
  topEpisodes: { id: string; slug: string; repo: string; cost: number; createdAt: string }[];
  steps: typeof COST_STEPS;
}

export async function getUsageReport(days: number): Promise<UsageReport> {
  const { pricing } = await getSettings();
  const dayList = lastDays(days);
  const since = new Date(`${dayList[0]}T00:00:00Z`).toISOString();
  const [rows, episodesRes, analysesRes, chatsRes] = await Promise.all([
    spendRows(since, pricing),
    db().from('episodes').select('id, slug, owner, repo, usage, created_at').gte('created_at', since),
    db().from('analyses').select('usage').gte('created_at', since),
    db().from('usage_events').select('meta').eq('kind', 'chat').gte('created_at', since),
  ]);

  const byDay = new Map<string, CostBreakdown>(dayList.map((d) => [d, emptyBreakdown()]));
  for (const r of rows) {
    const d = madridDay(r.at);
    const cur = byDay.get(d);
    if (!cur) continue;
    for (const k of Object.keys(COST_STEPS) as CostStep[]) cur[k] += r.breakdown[k];
    cur.total += r.breakdown.total;
  }

  const models = new Map<string, UsageReport['byModel'][number]>();
  const addTokens = (raw: unknown) => {
    const t = readTokens(raw);
    if (!t) return;
    const key = t.model ?? 'claude-haiku-5-5';
    const m = models.get(key) ?? { model: key, calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
    m.calls += 1;
    m.input += t.input;
    m.output += t.output;
    m.cacheRead += t.cacheRead;
    m.cacheWrite += t.cacheWrite;
    m.cost += tokenCost(t, pricing);
    models.set(key, m);
  };
  let audioSeconds = 0;
  for (const e of episodesRes.data ?? []) {
    const u = (e.usage ?? {}) as Record<string, unknown>;
    addTokens(u.analysis);
    addTokens(u.script);
    addTokens(u.chapters);
    audioSeconds += Number((u.tts as { seconds?: number } | undefined)?.seconds ?? 0);
  }
  for (const a of analysesRes.data ?? []) addTokens((a.usage as Record<string, unknown> | null)?.extras);
  for (const c of chatsRes.data ?? []) addTokens(c.meta);

  return {
    days,
    totals: sumRows(rows),
    daily: dayList.map((day) => ({ day, breakdown: byDay.get(day) ?? emptyBreakdown() })),
    byModel: [...models.values()].sort((a, b) => b.cost - a.cost),
    audioMinutes: audioSeconds / 60,
    topEpisodes: (episodesRes.data ?? [])
      .map((e) => ({ id: e.id, slug: e.slug, repo: `${e.owner}/${e.repo}`, cost: episodeCost(e.usage, pricing).total, createdAt: e.created_at }))
      .filter((e) => e.cost > 0)
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 10),
    steps: COST_STEPS,
  };
}

// ---------- Auditoría ----------

export interface AuditEntry {
  id: number;
  actorId: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function listAudit(f: { action?: string; targetType?: string; targetId?: string; page?: number }): Promise<{
  rows: AuditEntry[];
  total: number;
  page: number;
  pages: number;
}> {
  const page = Math.max(1, f.page ?? 1);
  let q = db().from('audit_log').select('*', { count: 'exact' });
  if (f.action) q = q.like('action', `${f.action.replace(/[%_]/g, '')}%`);
  if (f.targetType) q = q.eq('target_type', f.targetType);
  if (f.targetId) q = q.eq('target_id', f.targetId);
  const { data, count, error } = await q.order('created_at', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) {
    console.error('[audit]', error.message);
    return { rows: [], total: 0, page: 1, pages: 1 };
  }
  const total = count ?? 0;
  return {
    rows: (data ?? []).map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorEmail: r.actor_email,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      summary: r.summary,
      details: (r.details ?? {}) as Record<string, unknown>,
      createdAt: r.created_at,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
