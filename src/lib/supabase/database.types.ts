export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_extraction_runs: {
        Row: {
          cost_usd: number | null
          created_at: string
          created_by: string | null
          dropped: Json
          error: string | null
          finished_at: string | null
          hotel_id: string
          id: string
          input_tokens: number | null
          model: string | null
          output_tokens: number | null
          pages: Json
          skipped: Json
          source_url: string
          status: string
        }
        Insert: {
          cost_usd?: number | null
          created_at?: string
          created_by?: string | null
          dropped?: Json
          error?: string | null
          finished_at?: string | null
          hotel_id: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          pages?: Json
          skipped?: Json
          source_url: string
          status?: string
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          created_by?: string | null
          dropped?: Json
          error?: string | null
          finished_at?: string | null
          hotel_id?: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          pages?: Json
          skipped?: Json
          source_url?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_extraction_runs_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_extraction_runs_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          channel: string
          created_at: string
          filter_definition: Json
          id: string
          last_sent_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          channel?: string
          created_at?: string
          filter_definition: Json
          id?: string
          last_sent_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          filter_definition?: Json
          id?: string
          last_sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      attribute_categories: {
        Row: {
          created_at: string
          icon: string
          key: string
          label: string
          sort: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          icon: string
          key: string
          label: string
          sort: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          key?: string
          label?: string
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      attribute_suggestions: {
        Row: {
          attribute_id: string
          confidence: number | null
          created_at: string
          detail: string | null
          evidence_quote: string | null
          hotel_id: string
          id: string
          origin: string
          questionnaire_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["moderation_status"]
          updated_at: string
          value: Json | null
        }
        Insert: {
          attribute_id: string
          confidence?: number | null
          created_at?: string
          detail?: string | null
          evidence_quote?: string | null
          hotel_id: string
          id?: string
          origin?: string
          questionnaire_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          value?: Json | null
        }
        Update: {
          attribute_id?: string
          confidence?: number | null
          created_at?: string
          detail?: string | null
          evidence_quote?: string | null
          hotel_id?: string
          id?: string
          origin?: string
          questionnaire_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "attribute_suggestions_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_suggestions_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "hotel_questionnaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_suggestions_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_extraction_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      attributes: {
        Row: {
          applies_when: Json | null
          category_key: string
          created_at: string
          dealbreaker: Json | null
          enum_options: Json | null
          help_text: string | null
          id: string
          is_filterable: boolean
          is_free_filter: boolean
          is_premium: boolean
          key: string
          label: string
          normalizer: Json
          review_question: string | null
          sort: number
          unit: string | null
          updated_at: string
          value_type: Database["public"]["Enums"]["attribute_value_type"]
          weights: Json
        }
        Insert: {
          applies_when?: Json | null
          category_key: string
          created_at?: string
          dealbreaker?: Json | null
          enum_options?: Json | null
          help_text?: string | null
          id?: string
          is_filterable?: boolean
          is_free_filter?: boolean
          is_premium?: boolean
          key: string
          label: string
          normalizer: Json
          review_question?: string | null
          sort?: number
          unit?: string | null
          updated_at?: string
          value_type: Database["public"]["Enums"]["attribute_value_type"]
          weights: Json
        }
        Update: {
          applies_when?: Json | null
          category_key?: string
          created_at?: string
          dealbreaker?: Json | null
          enum_options?: Json | null
          help_text?: string | null
          id?: string
          is_filterable?: boolean
          is_free_filter?: boolean
          is_premium?: boolean
          key?: string
          label?: string
          normalizer?: Json
          review_question?: string | null
          sort?: number
          unit?: string | null
          updated_at?: string
          value_type?: Database["public"]["Enums"]["attribute_value_type"]
          weights?: Json
        }
        Relationships: [
          {
            foreignKeyName: "attributes_category_key_fkey"
            columns: ["category_key"]
            isOneToOne: false
            referencedRelation: "attribute_categories"
            referencedColumns: ["key"]
          },
        ]
      }
      billing_customers: {
        Row: {
          created_at: string
          stripe_customer_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          stripe_customer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          stripe_customer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      children: {
        Row: {
          birth_month: number
          birth_year: number
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          birth_month: number
          birth_year: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          birth_month?: number
          birth_year?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          filter_definition: Json
          hero_image: Json | null
          id: string
          intro_md: string | null
          is_demo: boolean
          is_published: boolean
          slug: string
          sort: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          filter_definition: Json
          hero_image?: Json | null
          id?: string
          intro_md?: string | null
          is_demo?: boolean
          is_published?: boolean
          slug: string
          sort?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          filter_definition?: Json
          hero_image?: Json | null
          id?: string
          intro_md?: string | null
          is_demo?: boolean
          is_published?: boolean
          slug?: string
          sort?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      data_reports: {
        Row: {
          attribute_id: string | null
          created_at: string
          hotel_id: string
          id: string
          message: string
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attribute_id?: string | null
          created_at?: string
          hotel_id: string
          id?: string
          message: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attribute_id?: string | null
          created_at?: string
          hotel_id?: string
          id?: string
          message?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_reports_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_reports_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_reports_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_attributes: {
        Row: {
          attribute_id: string
          created_at: string
          detail: string | null
          evidence_quote: string | null
          evidence_url: string | null
          hotel_id: string
          id: string
          reports_count: number
          source: Database["public"]["Enums"]["attribute_source"]
          updated_at: string
          value: Json | null
          verification: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          attribute_id: string
          created_at?: string
          detail?: string | null
          evidence_quote?: string | null
          evidence_url?: string | null
          hotel_id: string
          id?: string
          reports_count?: number
          source: Database["public"]["Enums"]["attribute_source"]
          updated_at?: string
          value?: Json | null
          verification?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          attribute_id?: string
          created_at?: string
          detail?: string | null
          evidence_quote?: string | null
          evidence_url?: string | null
          hotel_id?: string
          id?: string
          reports_count?: number
          source?: Database["public"]["Enums"]["attribute_source"]
          updated_at?: string
          value?: Json | null
          verification?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_attributes_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_attributes_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_attributes_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_claims: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          hotel_id: string
          id: string
          message: string | null
          method: Database["public"]["Enums"]["claim_method"]
          status: Database["public"]["Enums"]["moderation_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          hotel_id: string
          id?: string
          message?: string | null
          method: Database["public"]["Enums"]["claim_method"]
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          hotel_id?: string
          id?: string
          message?: string | null
          method?: Database["public"]["Enums"]["claim_method"]
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_claims_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_claims_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_edit_suggestions: {
        Row: {
          attribute_id: string
          created_at: string
          evidence_url: string | null
          hotel_id: string
          id: string
          proposed_detail: string | null
          proposed_value: Json
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["moderation_status"]
          submitted_by: string | null
          updated_at: string
        }
        Insert: {
          attribute_id: string
          created_at?: string
          evidence_url?: string | null
          hotel_id: string
          id?: string
          proposed_detail?: string | null
          proposed_value: Json
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          evidence_url?: string | null
          hotel_id?: string
          id?: string
          proposed_detail?: string | null
          proposed_value?: Json
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_edit_suggestions_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_edit_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_edit_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_events: {
        Row: {
          created_at: string
          event: Database["public"]["Enums"]["hotel_event_type"]
          hotel_id: string
          id: number
          partner: string | null
          session_hash: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event: Database["public"]["Enums"]["hotel_event_type"]
          hotel_id: string
          id?: never
          partner?: string | null
          session_hash?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event?: Database["public"]["Enums"]["hotel_event_type"]
          hotel_id?: string
          id?: never
          partner?: string | null
          session_hash?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_events_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_events_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_import_candidates: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          district: string | null
          duplicate_dismissed_at: string | null
          duplicate_of: string | null
          email: string | null
          first_seen_at: string
          gone_at: string | null
          has_website: boolean | null
          hotel_id: string | null
          id: string
          last_seen_at: string
          lat: number
          lng: number
          match_hotel_id: string | null
          match_reason: string | null
          name: string
          phone: string | null
          property_type: Database["public"]["Enums"]["property_type"]
          raw_tags: Json
          region_id: string | null
          source: string
          source_ref: string
          stars: number | null
          status: Database["public"]["Enums"]["import_candidate_status"]
          updated_at: string
          website: string | null
          website_domain: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          district?: string | null
          duplicate_dismissed_at?: string | null
          duplicate_of?: string | null
          email?: string | null
          first_seen_at?: string
          gone_at?: string | null
          has_website?: boolean | null
          hotel_id?: string | null
          id?: string
          last_seen_at?: string
          lat: number
          lng: number
          match_hotel_id?: string | null
          match_reason?: string | null
          name: string
          phone?: string | null
          property_type: Database["public"]["Enums"]["property_type"]
          raw_tags?: Json
          region_id?: string | null
          source: string
          source_ref: string
          stars?: number | null
          status?: Database["public"]["Enums"]["import_candidate_status"]
          updated_at?: string
          website?: string | null
          website_domain?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          district?: string | null
          duplicate_dismissed_at?: string | null
          duplicate_of?: string | null
          email?: string | null
          first_seen_at?: string
          gone_at?: string | null
          has_website?: boolean | null
          hotel_id?: string | null
          id?: string
          last_seen_at?: string
          lat?: number
          lng?: number
          match_hotel_id?: string | null
          match_reason?: string | null
          name?: string
          phone?: string | null
          property_type?: Database["public"]["Enums"]["property_type"]
          raw_tags?: Json
          region_id?: string | null
          source?: string
          source_ref?: string
          stars?: number | null
          status?: Database["public"]["Enums"]["import_candidate_status"]
          updated_at?: string
          website?: string | null
          website_domain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_import_candidates_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "hotel_import_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_import_candidates_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_import_candidates_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_import_candidates_match_hotel_id_fkey"
            columns: ["match_hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_import_candidates_match_hotel_id_fkey"
            columns: ["match_hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_import_candidates_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_questionnaires: {
        Row: {
          attribute_ids: string[]
          created_at: string
          email: string
          expires_at: string
          hotel_id: string
          id: string
          opened_at: string | null
          respondent_name: string | null
          respondent_role: string | null
          sent_at: string
          sent_by: string | null
          submitted_at: string | null
          token_hash: string
        }
        Insert: {
          attribute_ids: string[]
          created_at?: string
          email: string
          expires_at?: string
          hotel_id: string
          id?: string
          opened_at?: string | null
          respondent_name?: string | null
          respondent_role?: string | null
          sent_at?: string
          sent_by?: string | null
          submitted_at?: string | null
          token_hash: string
        }
        Update: {
          attribute_ids?: string[]
          created_at?: string
          email?: string
          expires_at?: string
          hotel_id?: string
          id?: string
          opened_at?: string | null
          respondent_name?: string | null
          respondent_role?: string | null
          sent_at?: string
          sent_by?: string | null
          submitted_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "hotel_questionnaires_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_questionnaires_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_scores: {
        Row: {
          age_band: Database["public"]["Enums"]["age_band"]
          capped_by: string[]
          category_key: string | null
          computed_at: string
          coverage: number
          hotel_id: string
          id: string
          methodology_version: string
          score: number | null
        }
        Insert: {
          age_band: Database["public"]["Enums"]["age_band"]
          capped_by?: string[]
          category_key?: string | null
          computed_at?: string
          coverage: number
          hotel_id: string
          id?: string
          methodology_version: string
          score?: number | null
        }
        Update: {
          age_band?: Database["public"]["Enums"]["age_band"]
          capped_by?: string[]
          category_key?: string | null
          computed_at?: string
          coverage?: number
          hotel_id?: string
          id?: string
          methodology_version?: string
          score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_scores_category_key_fkey"
            columns: ["category_key"]
            isOneToOne: false
            referencedRelation: "attribute_categories"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "hotel_scores_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_scores_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_stats_daily: {
        Row: {
          compares: number
          day: string
          hotel_id: string
          outbound_clicks: number
          saves: number
          views: number
        }
        Insert: {
          compares?: number
          day: string
          hotel_id: string
          outbound_clicks?: number
          saves?: number
          views?: number
        }
        Update: {
          compares?: number
          day?: string
          hotel_id?: string
          outbound_clicks?: number
          saves?: number
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "hotel_stats_daily_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_stats_daily_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      hotels: {
        Row: {
          accepts_recreation_vouchers: boolean | null
          address: string | null
          city: string
          claimed_by: string | null
          created_at: string
          email: string | null
          highlights: string[]
          id: string
          is_demo: boolean
          last_verified_at: string | null
          lat: number | null
          lng: number | null
          name: string
          pets_allowed: boolean | null
          phone: string | null
          photos: Json
          price_from_eur: number | null
          property_type: Database["public"]["Enums"]["property_type"]
          questionnaire_opt_out_at: string | null
          region_id: string
          short_description: string | null
          slug: string
          stars: number | null
          status: Database["public"]["Enums"]["hotel_status"]
          updated_at: string
          warning: string | null
          website: string | null
        }
        Insert: {
          accepts_recreation_vouchers?: boolean | null
          address?: string | null
          city: string
          claimed_by?: string | null
          created_at?: string
          email?: string | null
          highlights?: string[]
          id?: string
          is_demo?: boolean
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          name: string
          pets_allowed?: boolean | null
          phone?: string | null
          photos?: Json
          price_from_eur?: number | null
          property_type?: Database["public"]["Enums"]["property_type"]
          questionnaire_opt_out_at?: string | null
          region_id: string
          short_description?: string | null
          slug: string
          stars?: number | null
          status?: Database["public"]["Enums"]["hotel_status"]
          updated_at?: string
          warning?: string | null
          website?: string | null
        }
        Update: {
          accepts_recreation_vouchers?: boolean | null
          address?: string | null
          city?: string
          claimed_by?: string | null
          created_at?: string
          email?: string | null
          highlights?: string[]
          id?: string
          is_demo?: boolean
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          name?: string
          pets_allowed?: boolean | null
          phone?: string | null
          photos?: Json
          price_from_eur?: number | null
          property_type?: Database["public"]["Enums"]["property_type"]
          questionnaire_opt_out_at?: string | null
          region_id?: string
          short_description?: string | null
          slug?: string
          stars?: number | null
          status?: Database["public"]["Enums"]["hotel_status"]
          updated_at?: string
          warning?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotels_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_content: {
        Row: {
          created_at: string
          faq: Json
          intro: string
          path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          faq?: Json
          intro: string
          path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          faq?: Json
          intro?: string
          path?: string
          updated_at?: string
        }
        Relationships: []
      }
      methodology_changes: {
        Row: {
          after: Json
          attribute_id: string
          before: Json
          changed_by: string | null
          created_at: string
          id: number
          note: string | null
        }
        Insert: {
          after: Json
          attribute_id: string
          before: Json
          changed_by?: string | null
          created_at?: string
          id?: never
          note?: string | null
        }
        Update: {
          after?: Json
          attribute_id?: string
          before?: Json
          changed_by?: string | null
          created_at?: string
          id?: never
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "methodology_changes_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
        ]
      }
      premium_consents: {
        Row: {
          checkout_session_id: string | null
          consent_text_version: string
          consented_at: string
          id: string
          stripe_customer_id: string
          terms_version: string
          user_id: string | null
        }
        Insert: {
          checkout_session_id?: string | null
          consent_text_version: string
          consented_at?: string
          id?: string
          stripe_customer_id: string
          terms_version: string
          user_id?: string | null
        }
        Update: {
          checkout_session_id?: string | null
          consent_text_version?: string
          consented_at?: string
          id?: string
          stripe_customer_id?: string
          terms_version?: string
          user_id?: string | null
        }
        Relationships: []
      }
      premium_grants: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          reason: Database["public"]["Enums"]["premium_grant_reason"]
          updated_at: string
          user_id: string
          valid_from: string
          valid_until: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          reason: Database["public"]["Enums"]["premium_grant_reason"]
          updated_at?: string
          user_id: string
          valid_from?: string
          valid_until: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          reason?: Database["public"]["Enums"]["premium_grant_reason"]
          updated_at?: string
          user_id?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: []
      }
      pricing_rule_suggestions: {
        Row: {
          created_at: string
          evidence_quote: string
          hotel_id: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          rule: Json
          run_id: string
          source_url: string
          status: Database["public"]["Enums"]["moderation_status"]
        }
        Insert: {
          created_at?: string
          evidence_quote: string
          hotel_id: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule: Json
          run_id: string
          source_url: string
          status?: Database["public"]["Enums"]["moderation_status"]
        }
        Update: {
          created_at?: string
          evidence_quote?: string
          hotel_id?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule?: Json
          run_id?: string
          source_url?: string
          status?: Database["public"]["Enums"]["moderation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rule_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rule_suggestions_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rule_suggestions_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_extraction_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_rules: {
        Row: {
          base_price_2_adults_night: number
          board: Database["public"]["Enums"]["board_type"]
          child_rules: Json
          cots_max: number
          created_at: string
          extra_adult_price: number | null
          extra_beds_max: number
          hotel_id: string
          id: string
          local_tax_child_exempt_under: number | null
          local_tax_per_adult_night: number
          min_nights: number
          room_type: string
          season_from: string
          season_to: string
          source: Database["public"]["Enums"]["attribute_source"]
          standard_beds: number
          updated_at: string
          valid_checked_at: string | null
        }
        Insert: {
          base_price_2_adults_night: number
          board: Database["public"]["Enums"]["board_type"]
          child_rules?: Json
          cots_max?: number
          created_at?: string
          extra_adult_price?: number | null
          extra_beds_max?: number
          hotel_id: string
          id?: string
          local_tax_child_exempt_under?: number | null
          local_tax_per_adult_night?: number
          min_nights?: number
          room_type: string
          season_from: string
          season_to: string
          source: Database["public"]["Enums"]["attribute_source"]
          standard_beds?: number
          updated_at?: string
          valid_checked_at?: string | null
        }
        Update: {
          base_price_2_adults_night?: number
          board?: Database["public"]["Enums"]["board_type"]
          child_rules?: Json
          cots_max?: number
          created_at?: string
          extra_adult_price?: number | null
          extra_beds_max?: number
          hotel_id?: string
          id?: string
          local_tax_child_exempt_under?: number | null
          local_tax_per_adult_night?: number
          min_nights?: number
          room_type?: string
          season_from?: string
          season_to?: string
          source?: Database["public"]["Enums"]["attribute_source"]
          standard_beds?: number
          updated_at?: string
          valid_checked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          home_city: string | null
          marketing_consent: boolean
          marketing_consent_at: string | null
          onboarded_at: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          home_city?: string | null
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          onboarded_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          home_city?: string | null
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          onboarded_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      regions: {
        Row: {
          created_at: string
          geo_bounds: Json | null
          hero_image: Json | null
          id: string
          intro_md: string | null
          is_demo: boolean
          kind: Database["public"]["Enums"]["region_kind"]
          name: string
          parent_id: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          geo_bounds?: Json | null
          hero_image?: Json | null
          id?: string
          intro_md?: string | null
          is_demo?: boolean
          kind: Database["public"]["Enums"]["region_kind"]
          name: string
          parent_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          geo_bounds?: Json | null
          hero_image?: Json | null
          id?: string
          intro_md?: string | null
          is_demo?: boolean
          kind?: Database["public"]["Enums"]["region_kind"]
          name?: string
          parent_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      review_invitations: {
        Row: {
          clicked_at: string
          created_at: string
          hotel_id: string
          id: string
          send_after: string
          sent_at: string | null
          user_id: string
        }
        Insert: {
          clicked_at?: string
          created_at?: string
          hotel_id: string
          id?: string
          send_after: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          clicked_at?: string
          created_at?: string
          hotel_id?: string
          id?: string
          send_after?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_invitations_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_invitations_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          answers: Json
          author_name: string | null
          category_ratings: Json
          created_at: string
          hotel_id: string
          id: string
          is_demo: boolean
          kids_ages: number[]
          moderation_note: string | null
          photos: Json
          published_at: string | null
          rating: number
          status: Database["public"]["Enums"]["review_status"]
          stay_month: string
          text: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          answers?: Json
          author_name?: string | null
          category_ratings?: Json
          created_at?: string
          hotel_id: string
          id?: string
          is_demo?: boolean
          kids_ages?: number[]
          moderation_note?: string | null
          photos?: Json
          published_at?: string | null
          rating: number
          status?: Database["public"]["Enums"]["review_status"]
          stay_month: string
          text?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          answers?: Json
          author_name?: string | null
          category_ratings?: Json
          created_at?: string
          hotel_id?: string
          id?: string
          is_demo?: boolean
          kids_ages?: number[]
          moderation_note?: string | null
          photos?: Json
          published_at?: string | null
          rating?: number
          status?: Database["public"]["Enums"]["review_status"]
          stay_month?: string
          text?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_list_item_votes: {
        Row: {
          created_at: string
          item_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_list_item_votes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "saved_list_items"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_list_items: {
        Row: {
          added_by: string | null
          created_at: string
          hotel_id: string
          id: string
          list_id: string
          note: string | null
          updated_at: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          hotel_id: string
          id?: string
          list_id: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          hotel_id?: string
          id?: string
          list_id?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_list_items_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "admin_hotel_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_list_items_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "saved_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_list_members: {
        Row: {
          created_at: string
          list_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          list_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          list_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "saved_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_lists: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          share_token: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          share_token?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          share_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          error: string | null
          event_id: string
          processed_at: string | null
          received_at: string
          succeeded: boolean
          type: string
        }
        Insert: {
          error?: string | null
          event_id: string
          processed_at?: string | null
          received_at?: string
          succeeded?: boolean
          type: string
        }
        Update: {
          error?: string | null
          event_id?: string
          processed_at?: string | null
          received_at?: string
          succeeded?: boolean
          type?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string
          id: string
          price_id: string
          renewal_reminder_sent_for: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end: string
          id?: string
          price_id: string
          renewal_reminder_sent_for?: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string
          id?: string
          price_id?: string
          renewal_reminder_sent_for?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_hotel_list: {
        Row: {
          city: string | null
          coverage: number | null
          id: string | null
          is_demo: boolean | null
          last_verified_at: string | null
          name: string | null
          pending: number | null
          region_id: string | null
          region_name: string | null
          slug: string | null
          status: Database["public"]["Enums"]["hotel_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "hotels_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      aggregate_hotel_stats: { Args: { p_day: string }; Returns: number }
      can_access_list: { Args: { p_list_id: string }; Returns: boolean }
      decide_hotel_claim: {
        Args: { p_approve: boolean; p_claim_id: string; p_editor_id: string }
        Returns: string
      }
      decide_hotel_edit: {
        Args: { p_approve: boolean; p_editor_id: string; p_id: string }
        Returns: string
      }
      has_premium: { Args: never; Returns: boolean }
      hotel_locked_counts: {
        Args: { p_hotel_id: string }
        Returns: {
          category_key: string
          locked_count: number
        }[]
      }
      hotel_published_reviews: {
        Args: { p_hotel_id: string }
        Returns: {
          author_name: string
          category_ratings: Json
          id: string
          kids_ages: number[]
          photos: Json
          published_at: string
          rating: number
          stay_month: string
          text: string
        }[]
      }
      hotel_review_stats: {
        Args: never
        Returns: {
          hotel_id: string
          rating_avg: number
          review_count: number
        }[]
      }
      is_editor: { Args: never; Returns: boolean }
      is_hotel_owner: { Args: { p_hotel_id: string }; Returns: boolean }
      is_list_owner: { Args: { p_list_id: string }; Returns: boolean }
      list_member_names: {
        Args: { p_list_id: string }
        Returns: {
          display_name: string
          is_owner: boolean
          user_id: string
        }[]
      }
      request_hotel_claim: {
        Args: {
          p_automatic: boolean
          p_expected_email?: string
          p_expected_website?: string
          p_hotel_id: string
          p_message: string
          p_user_id: string
        }
        Returns: string
      }
      submit_hotel_questionnaire: {
        Args: {
          p_answers: Json
          p_name: string
          p_role: string
          p_token_hash: string
        }
        Returns: number
      }
    }
    Enums: {
      age_band: "0-2" | "3-6" | "7-12" | "13+"
      attribute_source: "editor" | "hotel" | "parents" | "ai" | "osm"
      attribute_value_type: "bool" | "number" | "enum" | "text"
      board_type: "none" | "breakfast" | "half" | "full" | "all_inclusive"
      claim_method: "email_domain" | "phone" | "manual"
      hotel_event_type: "view" | "save" | "outbound_click" | "compare"
      hotel_status: "draft" | "published" | "hidden"
      import_candidate_status: "new" | "created" | "linked" | "rejected"
      moderation_status: "pending" | "approved" | "rejected"
      premium_grant_reason: "review_reward" | "manual" | "promo"
      property_type: "hotel" | "penzion" | "chata" | "rezort" | "aparthotel"
      region_kind: "kraj" | "turisticka_oblast"
      report_status: "open" | "resolved" | "dismissed"
      review_status: "pending" | "published" | "rejected"
      user_role: "parent" | "hotelier" | "editor" | "admin"
      verification_status:
        | "verified"
        | "hotel_claimed"
        | "parents_reported"
        | "unknown"
        | "computed"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      age_band: ["0-2", "3-6", "7-12", "13+"],
      attribute_source: ["editor", "hotel", "parents", "ai", "osm"],
      attribute_value_type: ["bool", "number", "enum", "text"],
      board_type: ["none", "breakfast", "half", "full", "all_inclusive"],
      claim_method: ["email_domain", "phone", "manual"],
      hotel_event_type: ["view", "save", "outbound_click", "compare"],
      hotel_status: ["draft", "published", "hidden"],
      import_candidate_status: ["new", "created", "linked", "rejected"],
      moderation_status: ["pending", "approved", "rejected"],
      premium_grant_reason: ["review_reward", "manual", "promo"],
      property_type: ["hotel", "penzion", "chata", "rezort", "aparthotel"],
      region_kind: ["kraj", "turisticka_oblast"],
      report_status: ["open", "resolved", "dismissed"],
      review_status: ["pending", "published", "rejected"],
      user_role: ["parent", "hotelier", "editor", "admin"],
      verification_status: [
        "verified",
        "hotel_claimed",
        "parents_reported",
        "unknown",
        "computed",
      ],
    },
  },
} as const

