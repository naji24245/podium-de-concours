// ⚠️ Fichier GÉNÉRÉ par `npm run db:types` (scripts/gen-types.ts) — ne pas modifier à la main.
// Source : supabase/migrations/*.sql

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12"
  }
  public: {
    Tables: {
      badges: {
        Row: {
          id: string
          competition_id: string
          code: string
          name: string
          description: string | null
          icon_url: string
          icon_alt: string
          bonus_points: number
        }
        Insert: {
          id?: string
          competition_id: string
          code: string
          name: string
          description?: string | null
          icon_url: string
          icon_alt: string
          bonus_points?: number
        }
        Update: {
          id?: string
          competition_id?: string
          code?: string
          name?: string
          description?: string | null
          icon_url?: string
          icon_alt?: string
          bonus_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "badges_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          id: string
          competition_id: string
          position: number
          title: string
          description: string | null
          max_points: number
          opens_at: string
          closes_at: string
        }
        Insert: {
          id?: string
          competition_id: string
          position: number
          title: string
          description?: string | null
          max_points: number
          opens_at: string
          closes_at: string
        }
        Update: {
          id?: string
          competition_id?: string
          position?: number
          title?: string
          description?: string | null
          max_points?: number
          opens_at?: string
          closes_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenges_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      competitions: {
        Row: {
          id: string
          name: string
          slug: string
          starts_at: string
          ends_at: string
          is_frozen: boolean
          frozen_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          starts_at: string
          ends_at: string
          is_frozen?: boolean
          frozen_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          starts_at?: string
          ends_at?: string
          is_frozen?: boolean
          frozen_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      idempotency_keys: {
        Row: {
          key: string
          competition_id: string
          operation: string
          request_hash: string
          response: Json | null
          created_at: string
        }
        Insert: {
          key: string
          competition_id: string
          operation: string
          request_hash: string
          response?: Json | null
          created_at?: string
        }
        Update: {
          key?: string
          competition_id?: string
          operation?: string
          request_hash?: string
          response?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "idempotency_keys_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          id: string
          team_id: string
          display_name: string
          email: string | null
          is_captain: boolean
          joined_at: string
        }
        Insert: {
          id?: string
          team_id: string
          display_name: string
          email?: string | null
          is_captain?: boolean
          joined_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          display_name?: string
          email?: string | null
          is_captain?: boolean
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      score_events: {
        Row: {
          id: number
          competition_id: string
          team_id: string
          kind: Database["public"]["Enums"]["score_kind"]
          points: number
          challenge_id: string | null
          badge_id: string | null
          reverses_event_id: number | null
          reason: string | null
          actor: string
          idempotency_key: string | null
          created_at: string
        }
        Insert: {
          id?: never
          competition_id: string
          team_id: string
          kind: Database["public"]["Enums"]["score_kind"]
          points: number
          challenge_id?: string | null
          badge_id?: string | null
          reverses_event_id?: number | null
          reason?: string | null
          actor: string
          idempotency_key?: string | null
          created_at?: string
        }
        Update: {
          id?: never
          competition_id?: string
          team_id?: string
          kind?: Database["public"]["Enums"]["score_kind"]
          points?: number
          challenge_id?: string | null
          badge_id?: string | null
          reverses_event_id?: number | null
          reason?: string | null
          actor?: string
          idempotency_key?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "score_events_badge_fk"
            columns: ["badge_id","competition_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id","competition_id"]
          },
          {
            foreignKeyName: "score_events_challenge_fk"
            columns: ["challenge_id","competition_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id","competition_id"]
          },
          {
            foreignKeyName: "score_events_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_events_idempotency_key_fkey"
            columns: ["idempotency_key"]
            isOneToOne: false
            referencedRelation: "idempotency_keys"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "score_events_reverses_event_id_fkey"
            columns: ["reverses_event_id"]
            isOneToOne: true
            referencedRelation: "score_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_events_team_fk"
            columns: ["team_id","competition_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id","competition_id"]
          },
        ]
      }
      team_badges: {
        Row: {
          id: string
          team_id: string
          badge_id: string
          competition_id: string
          award_event_id: number | null
          revoke_event_id: number | null
          awarded_at: string
          awarded_by: string
          revoked_at: string | null
          revoked_by: string | null
          revoke_reason: string | null
        }
        Insert: {
          id?: string
          team_id: string
          badge_id: string
          competition_id: string
          award_event_id?: number | null
          revoke_event_id?: number | null
          awarded_at?: string
          awarded_by: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoke_reason?: string | null
        }
        Update: {
          id?: string
          team_id?: string
          badge_id?: string
          competition_id?: string
          award_event_id?: number | null
          revoke_event_id?: number | null
          awarded_at?: string
          awarded_by?: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoke_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_badges_award_event_id_fkey"
            columns: ["award_event_id"]
            isOneToOne: true
            referencedRelation: "score_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_badges_badge_fk"
            columns: ["badge_id","competition_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id","competition_id"]
          },
          {
            foreignKeyName: "team_badges_revoke_event_id_fkey"
            columns: ["revoke_event_id"]
            isOneToOne: true
            referencedRelation: "score_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_badges_team_fk"
            columns: ["team_id","competition_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id","competition_id"]
          },
        ]
      }
      team_challenge_progress: {
        Row: {
          team_id: string
          challenge_id: string
          competition_id: string
          status: Database["public"]["Enums"]["progress_status"]
          percent: number
          best_score: number
          attempts: number
          completed_at: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          team_id: string
          challenge_id: string
          competition_id: string
          status?: Database["public"]["Enums"]["progress_status"]
          percent?: number
          best_score?: number
          attempts?: number
          completed_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          team_id?: string
          challenge_id?: string
          competition_id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          percent?: number
          best_score?: number
          attempts?: number
          completed_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "progress_challenge_fk"
            columns: ["challenge_id","competition_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id","competition_id"]
          },
          {
            foreignKeyName: "progress_team_fk"
            columns: ["team_id","competition_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id","competition_id"]
          },
        ]
      }
      team_scores: {
        Row: {
          team_id: string
          competition_id: string
          total_points: number
          completed_challenges: number
          last_points_at: string | null
          last_event_id: number | null
          updated_at: string
        }
        Insert: {
          team_id: string
          competition_id: string
          total_points?: number
          completed_challenges?: number
          last_points_at?: string | null
          last_event_id?: number | null
          updated_at?: string
        }
        Update: {
          team_id?: string
          competition_id?: string
          total_points?: number
          completed_challenges?: number
          last_points_at?: string | null
          last_event_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_scores_team_fk"
            columns: ["team_id","competition_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id","competition_id"]
          },
        ]
      }
      teams: {
        Row: {
          id: string
          competition_id: string
          name: string
          slug: string
          avatar_url: string | null
          avatar_alt: string | null
          color: string
          status: Database["public"]["Enums"]["team_status"]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          competition_id: string
          name: string
          slug: string
          avatar_url?: string | null
          avatar_alt?: string | null
          color?: string
          status?: Database["public"]["Enums"]["team_status"]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          competition_id?: string
          name?: string
          slug?: string
          avatar_url?: string | null
          avatar_alt?: string | null
          color?: string
          status?: Database["public"]["Enums"]["team_status"]
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      activity_feed: {
        Row: {
          id: number | null
          competition_id: string | null
          created_at: string | null
          kind: Database["public"]["Enums"]["score_kind"] | null
          points: number | null
          team_id: string | null
          team_name: string | null
          team_slug: string | null
          team_color: string | null
          challenge_id: string | null
          challenge_title: string | null
          badge_id: string | null
          badge_name: string | null
          reverses_event_id: number | null
          reason: string | null
          actor: string | null
        }
        Relationships: []
      }
      challenge_score_drift: {
        Row: {
          competition_id: string | null
          team_id: string | null
          challenge_id: string | null
          best_score: number | null
          ledger_total: number | null
        }
        Relationships: []
      }
      leaderboard: {
        Row: {
          competition_id: string | null
          team_id: string | null
          name: string | null
          slug: string | null
          avatar_url: string | null
          avatar_alt: string | null
          color: string | null
          status: Database["public"]["Enums"]["team_status"] | null
          total_points: number | null
          completed_challenges: number | null
          last_points_at: string | null
          updated_at: string | null
          badge_count: number | null
          rank: number | null
        }
        Relationships: []
      }
      members_public: {
        Row: {
          id: string | null
          team_id: string | null
          display_name: string | null
          is_captain: boolean | null
          joined_at: string | null
        }
        Relationships: []
      }
      progress_matrix: {
        Row: {
          competition_id: string | null
          team_id: string | null
          team_name: string | null
          team_slug: string | null
          team_status: Database["public"]["Enums"]["team_status"] | null
          challenge_id: string | null
          challenge_position: number | null
          challenge_title: string | null
          max_points: number | null
          status: Database["public"]["Enums"]["progress_status"] | null
          percent: number | null
          best_score: number | null
          attempts: number | null
          completed_at: string | null
          updated_at: string | null
        }
        Relationships: []
      }
      score_cache_drift: {
        Row: {
          competition_id: string | null
          team_id: string | null
          cached_total: number | null
          ledger_total: number | null
          cached_completed: number | null
          actual_completed: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_score_adjustment: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_kind: Database["public"]["Enums"]["score_kind"]
          p_reason: string
          p_actor: string
          p_points?: number
          p_reverses_event_id?: number
        }
        Returns: Json
      }
      award_badge: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_badge_id: string
          p_actor: string
        }
        Returns: Json
      }
      correct_challenge_score: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_challenge_id: string
          p_new_best_score: number
          p_reason: string
          p_actor: string
        }
        Returns: Json
      }
      delete_team: {
        Args: {
          p_team_id: string
        }
        Returns: Json
      }
      leaderboard_at: {
        Args: {
          p_competition_id: string
          p_at: string
        }
        Returns: Json
      }
      rebuild_team_scores: {
        Args: {
          p_competition_id: string
        }
        Returns: number
      }
      revoke_badge: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_badge_id: string
          p_reason: string
          p_actor: string
        }
        Returns: Json
      }
      set_competition_frozen: {
        Args: {
          p_competition_id: string
          p_frozen: boolean
        }
        Returns: Json
      }
      submit_challenge_score: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_challenge_id: string
          p_score: number
          p_actor: string
          p_percent?: number
        }
        Returns: Json
      }
      update_progress: {
        Args: {
          p_idempotency_key: string
          p_team_id: string
          p_challenge_id: string
          p_status: Database["public"]["Enums"]["progress_status"]
          p_percent: number
          p_actor: string
        }
        Returns: Json
      }
    }
    Enums: {
      progress_status: "not_started" | "in_progress" | "completed"
      score_kind: "challenge" | "badge" | "bonus" | "penalty" | "correction"
      team_status: "active" | "inactive" | "disqualified"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof (PublicSchema["Tables"] & PublicSchema["Views"])> =
  (PublicSchema["Tables"] & PublicSchema["Views"])[T] extends { Row: infer R } ? R : never

export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]

export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

export type Functions<T extends keyof PublicSchema["Functions"]> = PublicSchema["Functions"][T]

export const Constants = {
  public: {
    Enums: {
      progress_status: ["not_started", "in_progress", "completed"],
      score_kind: ["challenge", "badge", "bonus", "penalty", "correction"],
      team_status: ["active", "inactive", "disqualified"],
    },
  },
} as const
