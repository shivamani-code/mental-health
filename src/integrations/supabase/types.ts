export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json | undefined };

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Preferences = {
  user_id: string;
  ai_consent_version: string | null;
  save_chats: boolean;
  wellness_consent: boolean;
  persona: string;
  language: string;
  reminder_time: string | null;
};
export type ConversationRow = {
  id: string;
  user_id: string;
  title: string;
  messages: Json;
  updated_at: string;
};
export type CheckinRow = {
  user_id: string;
  day: string;
  mood: number;
  stress: number;
  energy: number;
  sleep_hours: number | null;
  notes: string;
};
export type ContactRow = {
  id: string;
  user_id: string;
  created_at: string;
  subject: string;
  message: string;
  read: boolean;
};
export type AuditRow = {
  id: string;
  actor_id: string | null;
  action: string;
  target_id: string;
  created_at: string;
};
export type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  body: string;
  source: string;
  source_url: string;
  published_at: string | null;
  updated_at: string;
};
export type Database = {
  public: {
    Tables: {
      preferences: Table<Preferences>;
      articles: Table<
        ArticleRow,
        | "slug"
        | "title"
        | "category"
        | "summary"
        | "body"
        | "source"
        | "source_url"
      >;
      conversations: Table<ConversationRow, "title">;
      checkins: Table<CheckinRow, "day" | "mood" | "stress" | "energy">;
      contact_messages: Table<ContactRow, "user_id" | "subject" | "message">;
      user_roles: Table<{ user_id: string; role: "admin" }, "user_id" | "role">;
      audit_events: Table<AuditRow, "action" | "target_id">;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      claim_ai_request: { Args: never; Returns: boolean };
      submit_contact: {
        Args: { topic: string; body: string };
        Returns: boolean;
      };
      write_article: {
        Args: {
          article_id: string | null;
          article_slug: string;
          article_title: string;
          article_category: string;
          article_summary: string;
          article_body: string;
          article_source: string;
          article_url: string;
          publish: boolean;
        };
        Returns: string | null;
      };
      manage_contact: {
        Args: { target: string; operation: string };
        Returns: boolean;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
