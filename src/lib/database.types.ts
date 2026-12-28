// Tipos de la base de datos (mismo formato que genera `supabase gen types`).
// Reflejan supabase/migrations/.

// Las columnas jsonb se validan en la aplicación (zod y tipos de dominio), no aquí.
export type Json = unknown;

type EpisodeRow = {
  id: string;
  slug: string;
  user_id: string | null;
  kind: string;
  owner: string;
  repo: string;
  ref: string;
  sha: string;
  base_ref: string | null;
  base_sha: string;
  language: string;
  duration: string;
  style: string;
  status: string;
  status_detail: string | null;
  error: string | null;
  attempts: number;
  locked_until: string | null;
  snapshot_path: string | null;
  repo_meta: Json | null;
  compare_stats: Json | null;
  analysis_id: string | null;
  title: string | null;
  tagline: string | null;
  script: Json | null;
  audio_path: string | null;
  audio_seconds: number | null;
  waveform: Json | null;
  chapters: Json | null;
  usage: Json;
  featured: boolean;
  hidden: boolean;
  plays: number;
  created_at: string;
  updated_at: string;
};

type AnalysisRow = {
  id: string;
  kind: string;
  owner: string;
  repo: string;
  sha: string;
  base_sha: string;
  language: string;
  snapshot_path: string;
  data: Json;
  extras: Json | null;
  usage: Json;
  created_at: string;
};

type UsageEventRow = {
  id: number;
  user_id: string;
  kind: string;
  episode_id: string | null;
  meta: Json | null;
  created_at: string;
};

type ProfileRow = {
  user_id: string;
  role: string;
  blocked: boolean;
  blocked_reason: string | null;
  blocked_at: string | null;
  episodes_per_day: number | null;
  chat_per_day: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

type AppSettingRow = {
  key: string;
  value: Json;
  updated_at: string;
  updated_by: string | null;
};

type AuditLogRow = {
  id: number;
  actor_id: string | null;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  summary: string;
  details: Json;
  created_at: string;
};

type NoteRow = {
  id: string;
  user_id: string;
  episode_id: string;
  seconds: number;
  text: string;
  created_at: string;
};

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type Database = {
  public: {
    Tables: {
      episodes: {
        Row: EpisodeRow;
        Insert: Optional<
          EpisodeRow,
          | 'id'
          | 'user_id'
          | 'base_ref'
          | 'base_sha'
          | 'status'
          | 'status_detail'
          | 'error'
          | 'attempts'
          | 'locked_until'
          | 'snapshot_path'
          | 'repo_meta'
          | 'compare_stats'
          | 'analysis_id'
          | 'title'
          | 'tagline'
          | 'script'
          | 'audio_path'
          | 'audio_seconds'
          | 'waveform'
          | 'chapters'
          | 'usage'
          | 'featured'
          | 'hidden'
          | 'plays'
          | 'created_at'
          | 'updated_at'
        >;
        Update: Partial<EpisodeRow>;
        Relationships: [];
      };
      analyses: {
        Row: AnalysisRow;
        Insert: Optional<AnalysisRow, 'id' | 'base_sha' | 'extras' | 'usage' | 'created_at'>;
        Update: Partial<AnalysisRow>;
        Relationships: [];
      };
      notes: {
        Row: NoteRow;
        Insert: Optional<NoteRow, 'id' | 'text' | 'created_at'>;
        Update: Partial<NoteRow>;
        Relationships: [];
      };
      usage_events: {
        Row: UsageEventRow;
        Insert: Optional<UsageEventRow, 'id' | 'episode_id' | 'meta' | 'created_at'>;
        Update: Partial<UsageEventRow>;
        Relationships: [];
      };
      profiles: {
        Row: ProfileRow;
        Insert: Optional<
          ProfileRow,
          'role' | 'blocked' | 'blocked_reason' | 'blocked_at' | 'episodes_per_day' | 'chat_per_day' | 'note' | 'created_at' | 'updated_at'
        >;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      app_settings: {
        Row: AppSettingRow;
        Insert: Optional<AppSettingRow, 'updated_at' | 'updated_by'>;
        Update: Partial<AppSettingRow>;
        Relationships: [];
      };
      audit_log: {
        Row: AuditLogRow;
        Insert: Optional<AuditLogRow, 'id' | 'actor_id' | 'target_id' | 'details' | 'created_at'>;
        Update: Partial<AuditLogRow>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      increment_plays: { Args: { episode_slug: string }; Returns: undefined };
      admin_daily_activity: {
        Args: { p_days?: number };
        Returns: { day: string; episodes: number; ready: number; failed: number; chats: number; signups: number }[];
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
