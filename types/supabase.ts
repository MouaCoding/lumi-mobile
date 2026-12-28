export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      analytics_events: {
        Row: {
          created_at: string
          event_name: string
          event_properties: Json | null
          id: string
          platform: string | null
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          event_properties?: Json | null
          id?: string
          platform?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          event_properties?: Json | null
          id?: string
          platform?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: Database["public"]["Enums"]["moderation_action_type"]
          actor_id: string
          created_at: string
          id: string
          metadata: Json | null
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["moderation_action_type"]
          actor_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        Update: {
          action?: Database["public"]["Enums"]["moderation_action_type"]
          actor_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string
          target_type?: Database["public"]["Enums"]["suppression_target"]
        }
        Relationships: []
      }
      bookmarks: {
        Row: {
          created_at: string
          id: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          enabled: boolean
          id: string
          is_sensitive: boolean
          name: string
          slug: Database["public"]["Enums"]["category_slug"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          enabled?: boolean
          id?: string
          is_sensitive?: boolean
          name: string
          slug: Database["public"]["Enums"]["category_slug"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          enabled?: boolean
          id?: string
          is_sensitive?: boolean
          name?: string
          slug?: Database["public"]["Enums"]["category_slug"]
          updated_at?: string
        }
        Relationships: []
      }
      citations: {
        Row: {
          citation_order: number
          created_at: string
          id: string
          quote_excerpt: string | null
          source_item_id: string | null
          source_name: string
          source_url: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          citation_order?: number
          created_at?: string
          id?: string
          quote_excerpt?: string | null
          source_item_id?: string | null
          source_name: string
          source_url: string
          story_id: string
        }
        Update: {
          citation_order?: number
          created_at?: string
          id?: string
          quote_excerpt?: string | null
          source_item_id?: string | null
          source_name?: string
          source_url?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "citations_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "source_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "citations_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_records: {
        Row: {
          channel: Database["public"]["Enums"]["delivery_channel"]
          created_at: string
          delivered_at: string | null
          digest_id: string
          error_message: string | null
          id: string
          idempotency_key: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          delivered_at?: string | null
          digest_id: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          user_id: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          delivered_at?: string | null
          digest_id?: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_records_digest_id_fkey"
            columns: ["digest_id"]
            isOneToOne: false
            referencedRelation: "digests"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_schedules: {
        Row: {
          channel: Database["public"]["Enums"]["delivery_channel"]
          created_at: string
          deliver_local_time: string
          digest_type: Database["public"]["Enums"]["digest_type"]
          enabled: boolean
          id: string
          last_run_at: string | null
          next_run_at: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          deliver_local_time?: string
          digest_type?: Database["public"]["Enums"]["digest_type"]
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          next_run_at?: string
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          deliver_local_time?: string
          digest_type?: Database["public"]["Enums"]["digest_type"]
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          next_run_at?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_tokens: {
        Row: {
          app_version: string | null
          created_at: string
          device_name: string | null
          expo_push_token: string
          id: string
          last_seen_at: string
          platform: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          device_name?: string | null
          expo_push_token: string
          id?: string
          last_seen_at?: string
          platform: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          device_name?: string | null
          expo_push_token?: string
          id?: string
          last_seen_at?: string
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      digest_configs: {
        Row: {
          created_at: string
          depth: string
          format: string
          frequency: string
          id: string
          notifications: NonNullable<Json>
          raw_chat_messages: Json | null
          recurring_enabled: boolean
          schedule: NonNullable<Json>
          summary_style: NonNullable<Json>
          tone: string
          topics: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depth?: string
          format?: string
          frequency?: string
          id?: string
          notifications?: NonNullable<Json>
          raw_chat_messages?: Json | null
          recurring_enabled?: boolean
          schedule?: NonNullable<Json>
          summary_style?: NonNullable<Json>
          tone?: string
          topics?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          depth?: string
          format?: string
          frequency?: string
          id?: string
          notifications?: NonNullable<Json>
          raw_chat_messages?: Json | null
          recurring_enabled?: boolean
          schedule?: NonNullable<Json>
          summary_style?: NonNullable<Json>
          tone?: string
          topics?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      digest_stories: {
        Row: {
          created_at: string
          digest_id: string
          display_order: number
          id: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          digest_id: string
          display_order?: number
          id?: string
          story_id: string
        }
        Update: {
          created_at?: string
          digest_id?: string
          display_order?: number
          id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "digest_stories_digest_id_fkey"
            columns: ["digest_id"]
            isOneToOne: false
            referencedRelation: "digests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digest_stories_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      digests: {
        Row: {
          actionable_takeaways: Json | null
          category_slug: Database["public"]["Enums"]["category_slug"]
          created_at: string
          cross_topic_insights: string | null
          digest_date: string
          digest_type: Database["public"]["Enums"]["digest_type"]
          emerging_signals: Json | null
          fun_fact: string | null
          fun_fact_source_url: string | null
          generation_model: string | null
          generation_prompt_version: string | null
          hook_text: string | null
          id: string
          published_at: string | null
          title: string
          top_summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actionable_takeaways?: Json | null
          category_slug: Database["public"]["Enums"]["category_slug"]
          created_at?: string
          cross_topic_insights?: string | null
          digest_date?: string
          digest_type?: Database["public"]["Enums"]["digest_type"]
          emerging_signals?: Json | null
          fun_fact?: string | null
          fun_fact_source_url?: string | null
          generation_model?: string | null
          generation_prompt_version?: string | null
          hook_text?: string | null
          id?: string
          published_at?: string | null
          title: string
          top_summary?: string | null
          updated_at?: string
        }
        Update: {
          actionable_takeaways?: Json | null
          category_slug?: Database["public"]["Enums"]["category_slug"]
          created_at?: string
          cross_topic_insights?: string | null
          digest_date?: string
          digest_type?: Database["public"]["Enums"]["digest_type"]
          emerging_signals?: Json | null
          fun_fact?: string | null
          fun_fact_source_url?: string | null
          generation_model?: string | null
          generation_prompt_version?: string | null
          hook_text?: string | null
          id?: string
          published_at?: string | null
          title?: string
          top_summary?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      entitlements: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          provider: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          provider?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          provider?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          id: string
          key: string
          payload: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          key: string
          payload?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          key?: string
          payload?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      generation_jobs: {
        Row: {
          attempts: number
          category_slug: Database["public"]["Enums"]["category_slug"] | null
          completed_at: string | null
          created_at: string
          digest_id: string | null
          digest_type: Database["public"]["Enums"]["digest_type"] | null
          error_message: string | null
          id: string
          idempotency_key: string | null
          job_type: string
          max_attempts: number
          scheduled_for: string
          started_at: string | null
          status: Database["public"]["Enums"]["job_status"]
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          category_slug?: Database["public"]["Enums"]["category_slug"] | null
          completed_at?: string | null
          created_at?: string
          digest_id?: string | null
          digest_type?: Database["public"]["Enums"]["digest_type"] | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          job_type: string
          max_attempts?: number
          scheduled_for?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
        }
        Update: {
          attempts?: number
          category_slug?: Database["public"]["Enums"]["category_slug"] | null
          completed_at?: string | null
          created_at?: string
          digest_id?: string | null
          digest_type?: Database["public"]["Enums"]["digest_type"] | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          job_type?: string
          max_attempts?: number
          scheduled_for?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
        }
        Relationships: [
          {
            foreignKeyName: "generation_jobs_digest_id_fkey"
            columns: ["digest_id"]
            isOneToOne: false
            referencedRelation: "digests"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          items_duplicate: number
          items_fetched: number
          items_new: number
          source_id: string
          started_at: string
          status: Database["public"]["Enums"]["ingestion_status"]
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          items_duplicate?: number
          items_fetched?: number
          items_new?: number
          source_id: string
          started_at?: string
          status?: Database["public"]["Enums"]["ingestion_status"]
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          items_duplicate?: number
          items_fetched?: number
          items_new?: number
          source_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["ingestion_status"]
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_queue: {
        Row: {
          created_at: string
          flagged_by: string
          id: string
          reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["moderation_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flagged_by?: string
          id?: string
          reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        Update: {
          created_at?: string
          flagged_by?: string
          id?: string
          reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["suppression_target"]
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          attempted_at: string | null
          channel: string
          created_at: string
          delivered_at: string | null
          failed_at: string | null
          id: string
          notification_id: string
          provider_response: Json | null
          retry_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          channel: string
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          notification_id: string
          provider_response?: Json | null
          retry_count?: number
          status?: string
        }
        Update: {
          attempted_at?: string | null
          channel?: string
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          notification_id?: string
          provider_response?: Json | null
          retry_count?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          breaking_news_enabled: boolean
          digest_reminders_enabled: boolean
          email_enabled: boolean
          in_app_enabled: boolean
          marketing_enabled: boolean
          push_enabled: boolean
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          timezone: string
          updated_at: string
          user_id: string
          weekend_mute: boolean
        }
        ComputedFields: never
        Insert: {
          breaking_news_enabled?: boolean
          digest_reminders_enabled?: boolean
          email_enabled?: boolean
          in_app_enabled?: boolean
          marketing_enabled?: boolean
          push_enabled?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
          weekend_mute?: boolean
        }
        Update: {
          breaking_news_enabled?: boolean
          digest_reminders_enabled?: boolean
          email_enabled?: boolean
          in_app_enabled?: boolean
          marketing_enabled?: boolean
          push_enabled?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
          weekend_mute?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          data: NonNullable<Json>
          delivery_channels: string[]
          id: string
          priority: string
          read: boolean
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          data?: NonNullable<Json>
          delivery_channels?: string[]
          id?: string
          priority?: string
          read?: boolean
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: NonNullable<Json>
          delivery_channels?: string[]
          id?: string
          priority?: string
          read?: boolean
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          onboarding_completed: boolean
          onboarding_step: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          onboarding_completed?: boolean
          onboarding_step?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      reactions: {
        Row: {
          created_at: string
          id: string
          reaction_type: Database["public"]["Enums"]["reaction_type"]
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reaction_type: Database["public"]["Enums"]["reaction_type"]
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reaction_type?: Database["public"]["Enums"]["reaction_type"]
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      shares: {
        Row: {
          created_at: string
          id: string
          share_method: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          share_method?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          share_method?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shares_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      source_items: {
        Row: {
          author: string | null
          content_hash: string
          content_snippet: string | null
          created_at: string
          external_id: string | null
          id: string
          ingestion_run_id: string | null
          published_at: string | null
          raw_metadata: Json | null
          source_id: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          content_hash: string
          content_snippet?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          ingestion_run_id?: string | null
          published_at?: string | null
          raw_metadata?: Json | null
          source_id: string
          title: string
          url: string
        }
        Update: {
          author?: string | null
          content_hash?: string
          content_snippet?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          ingestion_run_id?: string | null
          published_at?: string | null
          raw_metadata?: Json | null
          source_id?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_items_ingestion_run_id_fkey"
            columns: ["ingestion_run_id"]
            isOneToOne: false
            referencedRelation: "ingestion_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_items_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          category_slug: Database["public"]["Enums"]["category_slug"]
          created_at: string
          domain: string
          error_count: number
          feed_url: string | null
          fetch_interval_minutes: number
          id: string
          last_error: string | null
          last_fetched_at: string | null
          name: string
          reliability: Database["public"]["Enums"]["source_reliability"]
          source_type: Database["public"]["Enums"]["source_type"]
          status: Database["public"]["Enums"]["source_status"]
          updated_at: string
          usage_policy: Json | null
        }
        ComputedFields: never
        Insert: {
          category_slug: Database["public"]["Enums"]["category_slug"]
          created_at?: string
          domain: string
          error_count?: number
          feed_url?: string | null
          fetch_interval_minutes?: number
          id?: string
          last_error?: string | null
          last_fetched_at?: string | null
          name: string
          reliability?: Database["public"]["Enums"]["source_reliability"]
          source_type?: Database["public"]["Enums"]["source_type"]
          status?: Database["public"]["Enums"]["source_status"]
          updated_at?: string
          usage_policy?: Json | null
        }
        Update: {
          category_slug?: Database["public"]["Enums"]["category_slug"]
          created_at?: string
          domain?: string
          error_count?: number
          feed_url?: string | null
          fetch_interval_minutes?: number
          id?: string
          last_error?: string | null
          last_fetched_at?: string | null
          name?: string
          reliability?: Database["public"]["Enums"]["source_reliability"]
          source_type?: Database["public"]["Enums"]["source_type"]
          status?: Database["public"]["Enums"]["source_status"]
          updated_at?: string
          usage_policy?: Json | null
        }
        Relationships: []
      }
      stories: {
        Row: {
          bullet_summary: string[] | null
          category_slug: Database["public"]["Enums"]["category_slug"]
          confidence_level: Database["public"]["Enums"]["confidence_level"]
          content_type: string
          created_at: string
          id: string
          image_url: string | null
          importance_score: number | null
          is_sensitive: boolean
          moderation_status: Database["public"]["Enums"]["moderation_status"]
          published_at: string | null
          read_time_minutes: number
          slug: string
          source_count: number | null
          story_type: string | null
          summary: string
          title: string
          trend_context: string | null
          updated_at: string
          why_it_matters: string | null
        }
        ComputedFields: never
        Insert: {
          bullet_summary?: string[] | null
          category_slug: Database["public"]["Enums"]["category_slug"]
          confidence_level?: Database["public"]["Enums"]["confidence_level"]
          content_type?: string
          created_at?: string
          id?: string
          image_url?: string | null
          importance_score?: number | null
          is_sensitive?: boolean
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          published_at?: string | null
          read_time_minutes?: number
          slug: string
          source_count?: number | null
          story_type?: string | null
          summary: string
          title: string
          trend_context?: string | null
          updated_at?: string
          why_it_matters?: string | null
        }
        Update: {
          bullet_summary?: string[] | null
          category_slug?: Database["public"]["Enums"]["category_slug"]
          confidence_level?: Database["public"]["Enums"]["confidence_level"]
          content_type?: string
          created_at?: string
          id?: string
          image_url?: string | null
          importance_score?: number | null
          is_sensitive?: boolean
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          published_at?: string | null
          read_time_minutes?: number
          slug?: string
          source_count?: number | null
          story_type?: string | null
          summary?: string
          title?: string
          trend_context?: string | null
          updated_at?: string
          why_it_matters?: string | null
        }
        Relationships: []
      }
      summary_blocks: {
        Row: {
          block_order: number
          block_type: Database["public"]["Enums"]["block_type"]
          citation_ids: string[] | null
          content: string
          created_at: string
          id: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          block_order?: number
          block_type?: Database["public"]["Enums"]["block_type"]
          citation_ids?: string[] | null
          content: string
          created_at?: string
          id?: string
          story_id: string
        }
        Update: {
          block_order?: number
          block_type?: Database["public"]["Enums"]["block_type"]
          citation_ids?: string[] | null
          content?: string
          created_at?: string
          id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "summary_blocks_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      suppression_rules: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          reason: string
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          reason: string
          target_id: string
          target_type: Database["public"]["Enums"]["suppression_target"]
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          reason?: string
          target_id?: string
          target_type?: Database["public"]["Enums"]["suppression_target"]
        }
        Relationships: []
      }
      tone_presets: {
        Row: {
          created_at: string
          description: string
          display_order: number
          id: string
          is_premium: boolean
          key: Database["public"]["Enums"]["tone_key"]
          name: string
          prompt_modifier: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          display_order?: number
          id?: string
          is_premium?: boolean
          key: Database["public"]["Enums"]["tone_key"]
          name: string
          prompt_modifier: string
        }
        Update: {
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          is_premium?: boolean
          key?: Database["public"]["Enums"]["tone_key"]
          name?: string
          prompt_modifier?: string
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          created_at: string
          credits_limit: number
          credits_used: number
          id: string
          reset_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_limit?: number
          credits_used?: number
          id?: string
          reset_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits_limit?: number
          credits_used?: number
          id?: string
          reset_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_interactions: {
        Row: {
          category_slug: string | null
          created_at: string | null
          id: string
          interaction_type: string
          metadata: Json | null
          story_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string | null
          id?: string
          interaction_type: string
          metadata?: Json | null
          story_id?: string | null
          user_id: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string | null
          id?: string
          interaction_type?: string
          metadata?: Json | null
          story_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interactions_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interest_scores: {
        Row: {
          affinity_score: number | null
          category_slug: string
          engagement_count: number | null
          id: string
          last_computed_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          affinity_score?: number | null
          category_slug: string
          engagement_count?: number | null
          id?: string
          last_computed_at?: string | null
          user_id: string
        }
        Update: {
          affinity_score?: number | null
          category_slug?: string
          engagement_count?: number | null
          id?: string
          last_computed_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          daily_digest: boolean
          delivery_channels: Database["public"]["Enums"]["delivery_channel"][]
          delivery_time: string
          digest_style: string
          id: string
          selected_tone: Database["public"]["Enums"]["tone_key"]
          selected_topics: Database["public"]["Enums"]["category_slug"][]
          timezone: string
          updated_at: string
          user_id: string
          weekly_deep_dive: boolean
          weekly_delivery_day: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_digest?: boolean
          delivery_channels?: Database["public"]["Enums"]["delivery_channel"][]
          delivery_time?: string
          digest_style?: string
          id?: string
          selected_tone?: Database["public"]["Enums"]["tone_key"]
          selected_topics?: Database["public"]["Enums"]["category_slug"][]
          timezone?: string
          updated_at?: string
          user_id: string
          weekly_deep_dive?: boolean
          weekly_delivery_day?: string
        }
        Update: {
          created_at?: string
          daily_digest?: boolean
          delivery_channels?: Database["public"]["Enums"]["delivery_channel"][]
          delivery_time?: string
          digest_style?: string
          id?: string
          selected_tone?: Database["public"]["Enums"]["tone_key"]
          selected_topics?: Database["public"]["Enums"]["category_slug"][]
          timezone?: string
          updated_at?: string
          user_id?: string
          weekly_deep_dive?: boolean
          weekly_delivery_day?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_old_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_stale_device_tokens: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_onboarding: {
        Args: {
          _channels: Database["public"]["Enums"]["delivery_channel"][]
          _daily: boolean
          _delivery_time: string
          _digest_config?: Json
          _timezone: string
          _tone: Database["public"]["Enums"]["tone_key"]
          _topics: Database["public"]["Enums"]["category_slug"][]
          _weekly: boolean
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      refresh_delivery_schedule: {
        Args: { _user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      block_type: "fact" | "interpretation" | "synthesis"
      category_slug:
        | "ai"
        | "technology"
        | "finance"
        | "startups"
        | "politics"
        | "sports"
        | "gaming"
        | "science"
        | "business"
      confidence_level: "high" | "medium" | "low"
      delivery_channel: "in_app" | "push" | "email"
      delivery_status: "pending" | "sent" | "delivered" | "failed" | "bounced"
      digest_type: "daily" | "weekly"
      ingestion_status:
        | "pending"
        | "running"
        | "completed"
        | "failed"
        | "retrying"
      job_status: "pending" | "running" | "completed" | "failed" | "cancelled"
      moderation_action_type:
        | "approve"
        | "reject"
        | "suppress"
        | "unsuppress"
        | "escalate"
      moderation_status: "pending" | "approved" | "rejected" | "suppressed"
      reaction_type: "like" | "insightful" | "surprising" | "outdated"
      source_reliability: "tier_1" | "tier_2" | "tier_3"
      source_status: "active" | "paused" | "disabled" | "pending_review"
      source_type: "rss" | "api" | "web"
      subscription_tier: "free" | "premium"
      suppression_target: "story" | "source" | "category"
      tone_key: "neutral" | "casual" | "professional" | "witty" | "empathetic"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      block_type: ["fact", "interpretation", "synthesis"],
      category_slug: [
        "ai",
        "technology",
        "finance",
        "startups",
        "politics",
        "sports",
        "gaming",
        "science",
        "business",
      ],
      confidence_level: ["high", "medium", "low"],
      delivery_channel: ["in_app", "push", "email"],
      delivery_status: ["pending", "sent", "delivered", "failed", "bounced"],
      digest_type: ["daily", "weekly"],
      ingestion_status: [
        "pending",
        "running",
        "completed",
        "failed",
        "retrying",
      ],
      job_status: ["pending", "running", "completed", "failed", "cancelled"],
      moderation_action_type: [
        "approve",
        "reject",
        "suppress",
        "unsuppress",
        "escalate",
      ],
      moderation_status: ["pending", "approved", "rejected", "suppressed"],
      reaction_type: ["like", "insightful", "surprising", "outdated"],
      source_reliability: ["tier_1", "tier_2", "tier_3"],
      source_status: ["active", "paused", "disabled", "pending_review"],
      source_type: ["rss", "api", "web"],
      subscription_tier: ["free", "premium"],
      suppression_target: ["story", "source", "category"],
      tone_key: ["neutral", "casual", "professional", "witty", "empathetic"],
    },
  },
} as const
