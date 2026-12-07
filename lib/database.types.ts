export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      board_archives: {
        Row: {
          brain_path: string | null
          card_count: number
          created_at: string
          finished_at: string
          id: string
          name: string
          slug: string
          summary: string
        }
        Insert: {
          brain_path?: string | null
          card_count?: number
          created_at?: string
          finished_at?: string
          id?: string
          name: string
          slug: string
          summary: string
        }
        Update: {
          brain_path?: string | null
          card_count?: number
          created_at?: string
          finished_at?: string
          id?: string
          name?: string
          slug?: string
          summary?: string
        }
        Relationships: []
      }
      board_cards: {
        Row: {
          body: string | null
          column_id: string
          created_at: string
          id: string
          labels: string[]
          locked_at: string | null
          position: number
          project_id: string
          review_at: string | null
          review_kind: string | null
          review_note: string | null
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          column_id: string
          created_at?: string
          id?: string
          labels?: string[]
          locked_at?: string | null
          position?: number
          project_id: string
          review_at?: string | null
          review_kind?: string | null
          review_note?: string | null
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          column_id?: string
          created_at?: string
          id?: string
          labels?: string[]
          locked_at?: string | null
          position?: number
          project_id?: string
          review_at?: string | null
          review_kind?: string | null
          review_note?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_cards_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "board_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_cards_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "board_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      board_columns: {
        Row: {
          agent_can_enter: boolean
          created_at: string
          id: string
          key: string
          name: string
          position: number
          project_id: string
        }
        Insert: {
          agent_can_enter?: boolean
          created_at?: string
          id?: string
          key: string
          name: string
          position: number
          project_id: string
        }
        Update: {
          agent_can_enter?: boolean
          created_at?: string
          id?: string
          key?: string
          name?: string
          position?: number
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_columns_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "board_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      board_cursor: {
        Row: {
          id: boolean
          last_read_at: string
        }
        Insert: {
          id?: boolean
          last_read_at?: string
        }
        Update: {
          id?: boolean
          last_read_at?: string
        }
        Relationships: []
      }
      board_projects: {
        Row: {
          brain_tags: string[]
          created_at: string
          description: string | null
          id: string
          locked_at: string | null
          name: string
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          brain_tags?: string[]
          created_at?: string
          description?: string | null
          id?: string
          locked_at?: string | null
          name: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          brain_tags?: string[]
          created_at?: string
          description?: string | null
          id?: string
          locked_at?: string | null
          name?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      board_thread: {
        Row: {
          answer_option_id: string | null
          answered_at: string | null
          author: string
          body: string
          card_id: string | null
          created_at: string
          id: string
          kind: string
          options: Json | null
          parent_id: string | null
          project_id: string
          status: string
        }
        Insert: {
          answer_option_id?: string | null
          answered_at?: string | null
          author: string
          body: string
          card_id?: string | null
          created_at?: string
          id?: string
          kind: string
          options?: Json | null
          parent_id?: string | null
          project_id: string
          status?: string
        }
        Update: {
          answer_option_id?: string | null
          answered_at?: string | null
          author?: string
          body?: string
          card_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          options?: Json | null
          parent_id?: string | null
          project_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_thread_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "board_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_thread_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "board_thread"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_thread_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "board_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_decisions: {
        Row: {
          applied_at: string | null
          decided_at: string
          decided_by: string | null
          decision: string
          destination: string | null
          error: string | null
          id: string
          note_title: string | null
          path: string
          state: string
        }
        Insert: {
          applied_at?: string | null
          decided_at?: string
          decided_by?: string | null
          decision: string
          destination?: string | null
          error?: string | null
          id?: string
          note_title?: string | null
          path: string
          state?: string
        }
        Update: {
          applied_at?: string | null
          decided_at?: string
          decided_by?: string | null
          decision?: string
          destination?: string | null
          error?: string | null
          id?: string
          note_title?: string | null
          path?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "brain_decisions_decided_by_users_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_notes: {
        Row: {
          body: string
          bucket: string
          confidence: string | null
          content_hash: string
          file_mtime: string | null
          id: string
          path: string
          search: unknown
          source: string | null
          staged: boolean | null
          synced_at: string
          tags: string[]
          title: string | null
        }
        Insert: {
          body: string
          bucket: string
          confidence?: string | null
          content_hash: string
          file_mtime?: string | null
          id?: string
          path: string
          search?: unknown
          source?: string | null
          staged?: boolean | null
          synced_at?: string
          tags?: string[]
          title?: string | null
        }
        Update: {
          body?: string
          bucket?: string
          confidence?: string | null
          content_hash?: string
          file_mtime?: string | null
          id?: string
          path?: string
          search?: unknown
          source?: string | null
          staged?: boolean | null
          synced_at?: string
          tags?: string[]
          title?: string | null
        }
        Relationships: []
      }
      faq: {
        Row: {
          aaron_take: string | null
          id: number
          question: string
          sort_order: number
          translation: string
        }
        Insert: {
          aaron_take?: string | null
          id?: number
          question: string
          sort_order: number
          translation: string
        }
        Update: {
          aaron_take?: string | null
          id?: number
          question?: string
          sort_order?: number
          translation?: string
        }
        Relationships: []
      }
      fx_rates: {
        Row: {
          as_of: string
          fetched_at: string
          pair: string
          rate: number
        }
        Insert: {
          as_of: string
          fetched_at?: string
          pair: string
          rate: number
        }
        Update: {
          as_of?: string
          fetched_at?: string
          pair?: string
          rate?: number
        }
        Relationships: []
      }
      guest_groups: {
        Row: {
          address_city: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          custom_message: string | null
          id: number
          name: string
        }
        Insert: {
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          custom_message?: string | null
          id?: number
          name: string
        }
        Update: {
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          custom_message?: string | null
          id?: number
          name?: string
        }
        Relationships: []
      }
      guest_photos: {
        Row: {
          caption: string | null
          created_at: string
          group_id: number | null
          height: number
          hidden: boolean
          id: string
          original_at_home: boolean
          original_path: string | null
          storage_path: string
          thumb_path: string | null
          width: number
        }
        Insert: {
          caption?: string | null
          created_at?: string
          group_id?: number | null
          height: number
          hidden?: boolean
          id?: string
          original_at_home?: boolean
          original_path?: string | null
          storage_path: string
          thumb_path?: string | null
          width: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          group_id?: number | null
          height?: number
          hidden?: boolean
          id?: string
          original_at_home?: boolean
          original_path?: string | null
          storage_path?: string
          thumb_path?: string | null
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "guest_photos_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "guest_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_videos: {
        Row: {
          aspect_ratio: string | null
          created_at: string
          duration_seconds: number | null
          group_id: number | null
          hidden: boolean
          id: string
          mux_asset_id: string | null
          mux_upload_id: string | null
          original_at_home: boolean
          playback_id: string | null
          status: Database["public"]["Enums"]["guest_video_status"]
        }
        Insert: {
          aspect_ratio?: string | null
          created_at?: string
          duration_seconds?: number | null
          group_id?: number | null
          hidden?: boolean
          id?: string
          mux_asset_id?: string | null
          mux_upload_id?: string | null
          original_at_home?: boolean
          playback_id?: string | null
          status?: Database["public"]["Enums"]["guest_video_status"]
        }
        Update: {
          aspect_ratio?: string | null
          created_at?: string
          duration_seconds?: number | null
          group_id?: number | null
          hidden?: boolean
          id?: string
          mux_asset_id?: string | null
          mux_upload_id?: string | null
          original_at_home?: boolean
          playback_id?: string | null
          status?: Database["public"]["Enums"]["guest_video_status"]
        }
        Relationships: [
          {
            foreignKeyName: "guest_videos_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "guest_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          attending: boolean | null
          contact_number: string
          dietary_details: string[] | null
          dietary_type: Database["public"]["Enums"]["dietary"] | null
          group_id: number | null
          id: number
          name: string
          notes: string | null
          plus_one_allowed: boolean
          plus_one_name: string | null
          seating_table_id: number | null
          song_request: string | null
        }
        Insert: {
          attending?: boolean | null
          contact_number: string
          dietary_details?: string[] | null
          dietary_type?: Database["public"]["Enums"]["dietary"] | null
          group_id?: number | null
          id?: number
          name: string
          notes?: string | null
          plus_one_allowed: boolean
          plus_one_name?: string | null
          seating_table_id?: number | null
          song_request?: string | null
        }
        Update: {
          attending?: boolean | null
          contact_number?: string
          dietary_details?: string[] | null
          dietary_type?: Database["public"]["Enums"]["dietary"] | null
          group_id?: number | null
          id?: number
          name?: string
          notes?: string | null
          plus_one_allowed?: boolean
          plus_one_name?: string | null
          seating_table_id?: number | null
          song_request?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "guest_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_seating_table_id_fkey"
            columns: ["seating_table_id"]
            isOneToOne: false
            referencedRelation: "seating_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      helper_ticks: {
        Row: {
          card: string
          item: string
          ticked_at: string
        }
        Insert: {
          card: string
          item: string
          ticked_at?: string
        }
        Update: {
          card?: string
          item?: string
          ticked_at?: string
        }
        Relationships: []
      }
      livestream_chat: {
        Row: {
          closed_at: string | null
          id: boolean
        }
        Insert: {
          closed_at?: string | null
          id?: boolean
        }
        Update: {
          closed_at?: string | null
          id?: boolean
        }
        Relationships: []
      }
      livestream_comments: {
        Row: {
          body: string
          created_at: string
          fingerprint: string
          hidden_at: string | null
          id: string
          name: string
          seen_at: string | null
        }
        Insert: {
          body: string
          created_at?: string
          fingerprint: string
          hidden_at?: string | null
          id?: string
          name: string
          seen_at?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          fingerprint?: string
          hidden_at?: string | null
          id?: string
          name?: string
          seen_at?: string | null
        }
        Relationships: []
      }
      login_attempts: {
        Row: {
          created_at: string
          fingerprint: string
          id: number
        }
        Insert: {
          created_at?: string
          fingerprint: string
          id?: never
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: never
        }
        Relationships: []
      }
      meal_day_types: {
        Row: {
          description: string | null
          name: string
          updated_at: string
        }
        Insert: {
          description?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          description?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      meal_food_portions: {
        Row: {
          food_id: string
          grams: number
          id: string
          label: string
          sort_order: number
        }
        Insert: {
          food_id: string
          grams: number
          id?: string
          label: string
          sort_order?: number
        }
        Update: {
          food_id?: string
          grams?: number
          id?: string
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "meal_food_portions_food_id_fkey"
            columns: ["food_id"]
            isOneToOne: false
            referencedRelation: "meal_foods"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_foods: {
        Row: {
          carbs_g: number | null
          category: string | null
          created_at: string
          dataset: string | null
          description: string
          fat_g: number | null
          fdc_id: number | null
          fiber_g: number | null
          id: string
          kcal: number | null
          kcal_is_derived: boolean
          notes: string | null
          protein_g: number | null
          saturated_fat_g: number | null
          search: unknown
          sodium_mg: number | null
          source: string
          sugar_g: number | null
          updated_at: string
        }
        Insert: {
          carbs_g?: number | null
          category?: string | null
          created_at?: string
          dataset?: string | null
          description: string
          fat_g?: number | null
          fdc_id?: number | null
          fiber_g?: number | null
          id?: string
          kcal?: number | null
          kcal_is_derived?: boolean
          notes?: string | null
          protein_g?: number | null
          saturated_fat_g?: number | null
          search?: unknown
          sodium_mg?: number | null
          source: string
          sugar_g?: number | null
          updated_at?: string
        }
        Update: {
          carbs_g?: number | null
          category?: string | null
          created_at?: string
          dataset?: string | null
          description?: string
          fat_g?: number | null
          fdc_id?: number | null
          fiber_g?: number | null
          id?: string
          kcal?: number | null
          kcal_is_derived?: boolean
          notes?: string | null
          protein_g?: number | null
          saturated_fat_g?: number | null
          search?: unknown
          sodium_mg?: number | null
          source?: string
          sugar_g?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      meal_item_prices: {
        Row: {
          created_at: string
          id: string
          item_id: string
          price_cents: number
          priced_on: string
          source: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          price_cents: number
          priced_on?: string
          source?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          price_cents?: number
          priced_on?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_item_prices_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "meal_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_items: {
        Row: {
          category: string | null
          created_at: string
          food_id: string | null
          id: string
          keeps_days: number | null
          name: string
          notes: string | null
          pack: string | null
          pack_grams: number | null
          price_cents: number | null
          price_includes_markup: boolean
          priced_on: string | null
          store: string | null
          tier: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          food_id?: string | null
          id?: string
          keeps_days?: number | null
          name: string
          notes?: string | null
          pack?: string | null
          pack_grams?: number | null
          price_cents?: number | null
          price_includes_markup?: boolean
          priced_on?: string | null
          store?: string | null
          tier?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          food_id?: string | null
          id?: string
          keeps_days?: number | null
          name?: string
          notes?: string | null
          pack?: string | null
          pack_grams?: number | null
          price_cents?: number | null
          price_includes_markup?: boolean
          priced_on?: string | null
          store?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_items_food_id_fkey"
            columns: ["food_id"]
            isOneToOne: false
            referencedRelation: "meal_foods"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_days: {
        Row: {
          dinner_recipe_id: string | null
          eaters: number
          id: string
          kid_here: boolean
          lunch_recipe_id: string | null
          needs_dinner: boolean
          notes: string | null
          on_date: string
          plan_id: string
          prep_day: boolean
          tags: string[]
        }
        Insert: {
          dinner_recipe_id?: string | null
          eaters?: number
          id?: string
          kid_here?: boolean
          lunch_recipe_id?: string | null
          needs_dinner?: boolean
          notes?: string | null
          on_date: string
          plan_id: string
          prep_day?: boolean
          tags?: string[]
        }
        Update: {
          dinner_recipe_id?: string | null
          eaters?: number
          id?: string
          kid_here?: boolean
          lunch_recipe_id?: string | null
          needs_dinner?: boolean
          notes?: string | null
          on_date?: string
          plan_id?: string
          prep_day?: boolean
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_days_dinner_recipe_id_fkey"
            columns: ["dinner_recipe_id"]
            isOneToOne: false
            referencedRelation: "meal_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_days_lunch_recipe_id_fkey"
            columns: ["lunch_recipe_id"]
            isOneToOne: false
            referencedRelation: "meal_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_days_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_items: {
        Row: {
          bought_at: string | null
          coverage_warning: string | null
          generated: boolean
          id: string
          item_id: string
          notes: string | null
          order_id: string
          plan_id: string
          quantity: number
          quantity_is_a_guess: boolean
          tier: string
          unit_price_cents: number
          used_for: string | null
        }
        Insert: {
          bought_at?: string | null
          coverage_warning?: string | null
          generated?: boolean
          id?: string
          item_id: string
          notes?: string | null
          order_id: string
          plan_id: string
          quantity?: number
          quantity_is_a_guess?: boolean
          tier?: string
          unit_price_cents: number
          used_for?: string | null
        }
        Update: {
          bought_at?: string | null
          coverage_warning?: string | null
          generated?: boolean
          id?: string
          item_id?: string
          notes?: string | null
          order_id?: string
          plan_id?: string
          quantity?: number
          quantity_is_a_guess?: boolean
          tier?: string
          unit_price_cents?: number
          used_for?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "meal_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "meal_plan_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_orders: {
        Row: {
          delivers_on: string | null
          id: string
          kind: string
          name: string | null
          notes: string | null
          ordinal: number
          plan_id: string
          store: string | null
        }
        Insert: {
          delivers_on?: string | null
          id?: string
          kind?: string
          name?: string | null
          notes?: string | null
          ordinal: number
          plan_id: string
          store?: string | null
        }
        Update: {
          delivers_on?: string | null
          id?: string
          kind?: string
          name?: string | null
          notes?: string | null
          ordinal?: number
          plan_id?: string
          store?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plans: {
        Row: {
          budget_cents: number
          created_at: string
          ends_on: string
          id: string
          name: string
          notes: string | null
          starts_on: string
          status: string
          updated_at: string
        }
        Insert: {
          budget_cents: number
          created_at?: string
          ends_on: string
          id?: string
          name: string
          notes?: string | null
          starts_on: string
          status?: string
          updated_at?: string
        }
        Update: {
          budget_cents?: number
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          notes?: string | null
          starts_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      meal_recipe_items: {
        Row: {
          item_id: string
          notes: string | null
          optional: boolean
          quantity: number | null
          recipe_id: string
          unit: string | null
        }
        Insert: {
          item_id: string
          notes?: string | null
          optional?: boolean
          quantity?: number | null
          recipe_id: string
          unit?: string | null
        }
        Update: {
          item_id?: string
          notes?: string | null
          optional?: boolean
          quantity?: number | null
          recipe_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_recipe_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "meal_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_recipe_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "meal_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_recipes: {
        Row: {
          batch_friendly: boolean
          created_at: string
          id: string
          kcal: number | null
          kind: string
          last_planned_on: string | null
          method: string | null
          name: string
          notes: string | null
          protein_g: number | null
          retired: boolean
          serves: number | null
          tags: string[]
          updated_at: string
          window_when: string
        }
        Insert: {
          batch_friendly?: boolean
          created_at?: string
          id?: string
          kcal?: number | null
          kind?: string
          last_planned_on?: string | null
          method?: string | null
          name: string
          notes?: string | null
          protein_g?: number | null
          retired?: boolean
          serves?: number | null
          tags?: string[]
          updated_at?: string
          window_when?: string
        }
        Update: {
          batch_friendly?: boolean
          created_at?: string
          id?: string
          kcal?: number | null
          kind?: string
          last_planned_on?: string | null
          method?: string | null
          name?: string
          notes?: string | null
          protein_g?: number | null
          retired?: boolean
          serves?: number | null
          tags?: string[]
          updated_at?: string
          window_when?: string
        }
        Relationships: []
      }
      meal_rules: {
        Row: {
          active: boolean
          applies_to: string | null
          created_at: string
          detail: string
          forbidden_term: string | null
          id: string
          label: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          applies_to?: string | null
          created_at?: string
          detail: string
          forbidden_term?: string | null
          id?: string
          label: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          applies_to?: string | null
          created_at?: string
          detail?: string
          forbidden_term?: string | null
          id?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      meal_settings: {
        Row: {
          aaron_kcal: number
          budget_cents: number
          id: boolean
          kid_cycle_anchor: string | null
          kid_cycle_days: number
          notes: string | null
          orders_per_month: number
          savea_kcal: number
          updated_at: string
        }
        Insert: {
          aaron_kcal?: number
          budget_cents?: number
          id?: boolean
          kid_cycle_anchor?: string | null
          kid_cycle_days?: number
          notes?: string | null
          orders_per_month?: number
          savea_kcal?: number
          updated_at?: string
        }
        Update: {
          aaron_kcal?: number
          budget_cents?: number
          id?: boolean
          kid_cycle_anchor?: string | null
          kid_cycle_days?: number
          notes?: string | null
          orders_per_month?: number
          savea_kcal?: number
          updated_at?: string
        }
        Relationships: []
      }
      party_game_content_history: {
        Row: {
          content: Json
          game: string
          id: number
          saved_at: string
        }
        Insert: {
          content: Json
          game: string
          id?: never
          saved_at?: string
        }
        Update: {
          content?: Json
          game?: string
          id?: never
          saved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_game_content_history_game_fkey"
            columns: ["game"]
            isOneToOne: false
            referencedRelation: "party_game_state"
            referencedColumns: ["game"]
          },
        ]
      }
      party_game_state: {
        Row: {
          content: Json | null
          content_stamp: number
          docs: Json
          game: string
          updated_at: string
          version: number
        }
        Insert: {
          content?: Json | null
          content_stamp?: number
          docs?: Json
          game: string
          updated_at?: string
          version?: number
        }
        Update: {
          content?: Json | null
          content_stamp?: number
          docs?: Json
          game?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      seating_tables: {
        Row: {
          capacity: number | null
          id: number
          name: string | null
          pos_x: number | null
          pos_y: number | null
          shape: Database["public"]["Enums"]["table_shape"] | null
        }
        Insert: {
          capacity?: number | null
          id?: number
          name?: string | null
          pos_x?: number | null
          pos_y?: number | null
          shape?: Database["public"]["Enums"]["table_shape"] | null
        }
        Update: {
          capacity?: number | null
          id?: number
          name?: string | null
          pos_x?: number | null
          pos_y?: number | null
          shape?: Database["public"]["Enums"]["table_shape"] | null
        }
        Relationships: []
      }
      song_bouts: {
        Row: {
          created_at: string
          east_id: string
          id: string
          outcome: Database["public"]["Enums"]["trip_bout_outcome"]
          west_id: string
        }
        Insert: {
          created_at?: string
          east_id: string
          id?: string
          outcome: Database["public"]["Enums"]["trip_bout_outcome"]
          west_id: string
        }
        Update: {
          created_at?: string
          east_id?: string
          id?: string
          outcome?: Database["public"]["Enums"]["trip_bout_outcome"]
          west_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_bouts_east_id_fkey"
            columns: ["east_id"]
            isOneToOne: false
            referencedRelation: "wedding_songs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "song_bouts_west_id_fkey"
            columns: ["west_id"]
            isOneToOne: false
            referencedRelation: "wedding_songs"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_bouts: {
        Row: {
          created_at: string
          east_id: string
          id: string
          outcome: Database["public"]["Enums"]["trip_bout_outcome"]
          trip_id: string
          west_id: string
        }
        Insert: {
          created_at?: string
          east_id: string
          id?: string
          outcome: Database["public"]["Enums"]["trip_bout_outcome"]
          trip_id: string
          west_id: string
        }
        Update: {
          created_at?: string
          east_id?: string
          id?: string
          outcome?: Database["public"]["Enums"]["trip_bout_outcome"]
          trip_id?: string
          west_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_bouts_east_id_fkey"
            columns: ["east_id"]
            isOneToOne: false
            referencedRelation: "trip_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_bouts_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_bouts_west_id_fkey"
            columns: ["west_id"]
            isOneToOne: false
            referencedRelation: "trip_items"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_checklist_items: {
        Row: {
          created_at: string
          done: boolean
          id: string
          label: string
          list: string
          owner: Database["public"]["Enums"]["trip_planner"] | null
          position: number
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          done?: boolean
          id?: string
          label: string
          list: string
          owner?: Database["public"]["Enums"]["trip_planner"] | null
          position?: number
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          id?: string
          label?: string
          list?: string
          owner?: Database["public"]["Enums"]["trip_planner"] | null
          position?: number
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_checklist_items_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_days: {
        Row: {
          created_at: string
          note: string | null
          on_date: string
          title: string | null
          trip_id: string
        }
        Insert: {
          created_at?: string
          note?: string | null
          on_date: string
          title?: string | null
          trip_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          on_date?: string
          title?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_days_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_docs: {
        Row: {
          category: Database["public"]["Enums"]["trip_doc_category"]
          confirmation: string | null
          cost_amount: number | null
          cost_currency: Database["public"]["Enums"]["trip_currency"]
          created_at: string
          detail: string | null
          ends_at: string | null
          id: string
          position: number
          starts_at: string | null
          title: string
          trip_id: string
          url: string | null
        }
        Insert: {
          category?: Database["public"]["Enums"]["trip_doc_category"]
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          detail?: string | null
          ends_at?: string | null
          id?: string
          position?: number
          starts_at?: string | null
          title: string
          trip_id: string
          url?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["trip_doc_category"]
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          detail?: string | null
          ends_at?: string | null
          id?: string
          position?: number
          starts_at?: string | null
          title?: string
          trip_id?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_docs_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_flights: {
        Row: {
          aircraft: string | null
          airline: string
          arrival_terminal: string | null
          arrives_at: string
          arrives_tz: string
          baggage: string | null
          cabin: Database["public"]["Enums"]["trip_cabin"] | null
          checkin_url: string | null
          confirmation: string | null
          cost_amount: number | null
          cost_currency: Database["public"]["Enums"]["trip_currency"]
          created_at: string
          departs_at: string
          departs_tz: string
          departure_gate: string | null
          departure_terminal: string | null
          flight_number: string
          from_airport: string
          from_city: string | null
          id: string
          meal: string | null
          notes: string | null
          seat_aaron: string | null
          seat_savea: string | null
          status_url: string | null
          to_airport: string
          to_city: string | null
          trip_id: string
          updated_at: string
        }
        Insert: {
          aircraft?: string | null
          airline: string
          arrival_terminal?: string | null
          arrives_at: string
          arrives_tz: string
          baggage?: string | null
          cabin?: Database["public"]["Enums"]["trip_cabin"] | null
          checkin_url?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          departs_at: string
          departs_tz: string
          departure_gate?: string | null
          departure_terminal?: string | null
          flight_number: string
          from_airport: string
          from_city?: string | null
          id?: string
          meal?: string | null
          notes?: string | null
          seat_aaron?: string | null
          seat_savea?: string | null
          status_url?: string | null
          to_airport: string
          to_city?: string | null
          trip_id: string
          updated_at?: string
        }
        Update: {
          aircraft?: string | null
          airline?: string
          arrival_terminal?: string | null
          arrives_at?: string
          arrives_tz?: string
          baggage?: string | null
          cabin?: Database["public"]["Enums"]["trip_cabin"] | null
          checkin_url?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          departs_at?: string
          departs_tz?: string
          departure_gate?: string | null
          departure_terminal?: string | null
          flight_number?: string
          from_airport?: string
          from_city?: string | null
          id?: string
          meal?: string | null
          notes?: string | null
          seat_aaron?: string | null
          seat_savea?: string | null
          status_url?: string | null
          to_airport?: string
          to_city?: string | null
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_flights_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_items: {
        Row: {
          added_by: Database["public"]["Enums"]["trip_planner"]
          address: string | null
          booking_opens_on: string | null
          booking_ref: string | null
          booking_status: Database["public"]["Enums"]["trip_booking_status"]
          booking_url: string | null
          city: string | null
          closed_days: number[]
          closes_at: string | null
          cost_amount: number | null
          cost_currency: Database["public"]["Enums"]["trip_currency"]
          created_at: string
          cut_at: string | null
          duration_min: number | null
          id: string
          kind: Database["public"]["Enums"]["trip_item_kind"]
          lane: Database["public"]["Enums"]["trip_lane"]
          linked_stay_id: string | null
          linked_transit_id: string | null
          map_url: string | null
          must_do: boolean
          notes: string | null
          on_date: string | null
          opens_at: string | null
          pinned: boolean
          position: number
          saved_by: Database["public"]["Enums"]["trip_planner"] | null
          start_time: string | null
          title: string
          title_ja: string | null
          trip_id: string
          updated_at: string
          url: string | null
          vetoed_by: Database["public"]["Enums"]["trip_planner"] | null
          wander_id: string | null
        }
        Insert: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          address?: string | null
          booking_opens_on?: string | null
          booking_ref?: string | null
          booking_status?: Database["public"]["Enums"]["trip_booking_status"]
          booking_url?: string | null
          city?: string | null
          closed_days?: number[]
          closes_at?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          cut_at?: string | null
          duration_min?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["trip_item_kind"]
          lane?: Database["public"]["Enums"]["trip_lane"]
          linked_stay_id?: string | null
          linked_transit_id?: string | null
          map_url?: string | null
          must_do?: boolean
          notes?: string | null
          on_date?: string | null
          opens_at?: string | null
          pinned?: boolean
          position?: number
          saved_by?: Database["public"]["Enums"]["trip_planner"] | null
          start_time?: string | null
          title: string
          title_ja?: string | null
          trip_id: string
          updated_at?: string
          url?: string | null
          vetoed_by?: Database["public"]["Enums"]["trip_planner"] | null
          wander_id?: string | null
        }
        Update: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          address?: string | null
          booking_opens_on?: string | null
          booking_ref?: string | null
          booking_status?: Database["public"]["Enums"]["trip_booking_status"]
          booking_url?: string | null
          city?: string | null
          closed_days?: number[]
          closes_at?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          cut_at?: string | null
          duration_min?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["trip_item_kind"]
          lane?: Database["public"]["Enums"]["trip_lane"]
          linked_stay_id?: string | null
          linked_transit_id?: string | null
          map_url?: string | null
          must_do?: boolean
          notes?: string | null
          on_date?: string | null
          opens_at?: string | null
          pinned?: boolean
          position?: number
          saved_by?: Database["public"]["Enums"]["trip_planner"] | null
          start_time?: string | null
          title?: string
          title_ja?: string | null
          trip_id?: string
          updated_at?: string
          url?: string | null
          vetoed_by?: Database["public"]["Enums"]["trip_planner"] | null
          wander_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_items_linked_stay_id_fkey"
            columns: ["linked_stay_id"]
            isOneToOne: false
            referencedRelation: "trip_stays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_items_linked_transit_fkey"
            columns: ["linked_transit_id"]
            isOneToOne: false
            referencedRelation: "trip_transit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_items_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_items_wander_id_fkey"
            columns: ["wander_id"]
            isOneToOne: false
            referencedRelation: "trip_items"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_legs: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          lane: Database["public"]["Enums"]["trip_lane"]
          name: string
          name_ja: string | null
          note: string | null
          position: number
          starts_on: string
          trip_id: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          name: string
          name_ja?: string | null
          note?: string | null
          position?: number
          starts_on: string
          trip_id: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          name?: string
          name_ja?: string | null
          note?: string | null
          position?: number
          starts_on?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_legs_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_notebooks: {
        Row: {
          created_at: string
          id: string
          name: string
          owner: Database["public"]["Enums"]["trip_planner"] | null
          position: number
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner?: Database["public"]["Enums"]["trip_planner"] | null
          position?: number
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner?: Database["public"]["Enums"]["trip_planner"] | null
          position?: number
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_notebooks_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          notebook_id: string
          on_date: string | null
          title: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          notebook_id: string
          on_date?: string | null
          title?: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          notebook_id?: string
          on_date?: string | null
          title?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_notes_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "trip_notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_notes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_papers: {
        Row: {
          bytes: number
          id: string
          name: string
          owner: string
          storage_path: string
          trip_id: string
          uploaded_at: string
        }
        Insert: {
          bytes: number
          id?: string
          name: string
          owner: string
          storage_path: string
          trip_id: string
          uploaded_at?: string
        }
        Update: {
          bytes?: number
          id?: string
          name?: string
          owner?: string
          storage_path?: string
          trip_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_papers_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_route_proposals: {
        Row: {
          created_at: string
          generated_at: string
          id: string
          label: string | null
          lodging_yen: number
          moves: number
          nights: number
          position: number
          price_basis: string
          source: string
          travel_km: number
          travel_yen: number
          trip_id: string
        }
        Insert: {
          created_at?: string
          generated_at?: string
          id?: string
          label?: string | null
          lodging_yen: number
          moves?: number
          nights: number
          position?: number
          price_basis?: string
          source?: string
          travel_km?: number
          travel_yen?: number
          trip_id: string
        }
        Update: {
          created_at?: string
          generated_at?: string
          id?: string
          label?: string | null
          lodging_yen?: number
          moves?: number
          nights?: number
          position?: number
          price_basis?: string
          source?: string
          travel_km?: number
          travel_yen?: number
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_route_proposals_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_stay_proposals: {
        Row: {
          breakfast: boolean
          check_in_on: string
          check_out_on: string
          cost_yen: number | null
          dinner: boolean
          id: string
          name: string
          name_ja: string | null
          per_night_yen: number | null
          place_id: string
          place_name: string
          position: number
          route_id: string
          source_property_id: string | null
          url: string | null
        }
        Insert: {
          breakfast?: boolean
          check_in_on: string
          check_out_on: string
          cost_yen?: number | null
          dinner?: boolean
          id?: string
          name: string
          name_ja?: string | null
          per_night_yen?: number | null
          place_id: string
          place_name: string
          position?: number
          route_id: string
          source_property_id?: string | null
          url?: string | null
        }
        Update: {
          breakfast?: boolean
          check_in_on?: string
          check_out_on?: string
          cost_yen?: number | null
          dinner?: boolean
          id?: string
          name?: string
          name_ja?: string | null
          per_night_yen?: number | null
          place_id?: string
          place_name?: string
          position?: number
          route_id?: string
          source_property_id?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_stay_proposals_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "trip_route_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_stays: {
        Row: {
          added_by: Database["public"]["Enums"]["trip_planner"]
          address: string | null
          address_ja: string | null
          booking_status: Database["public"]["Enums"]["trip_booking_status"]
          breakfast_from: string | null
          breakfast_note: string | null
          breakfast_time: string | null
          breakfast_to: string | null
          cancel_by: string | null
          check_in_on: string
          check_in_time: string | null
          check_out_on: string
          check_out_time: string | null
          city: string | null
          confirmation: string | null
          cost_amount: number | null
          cost_currency: Database["public"]["Enums"]["trip_currency"]
          created_at: string
          desk_cash_yen: number | null
          dinner_from: string | null
          dinner_note: string | null
          dinner_time: string | null
          dinner_to: string | null
          forward_bags: boolean
          getting_there: string | null
          has_breakfast: boolean
          has_dinner: boolean
          id: string
          lane: Database["public"]["Enums"]["trip_lane"]
          map_url: string | null
          name: string
          name_ja: string | null
          notes: string | null
          onsen_hours: string | null
          payment: Database["public"]["Enums"]["trip_stay_payment"] | null
          phone: string | null
          tattoos_ok: boolean | null
          trip_id: string
          updated_at: string
          url: string | null
        }
        Insert: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          address?: string | null
          address_ja?: string | null
          booking_status?: Database["public"]["Enums"]["trip_booking_status"]
          breakfast_from?: string | null
          breakfast_note?: string | null
          breakfast_time?: string | null
          breakfast_to?: string | null
          cancel_by?: string | null
          check_in_on: string
          check_in_time?: string | null
          check_out_on: string
          check_out_time?: string | null
          city?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          desk_cash_yen?: number | null
          dinner_from?: string | null
          dinner_note?: string | null
          dinner_time?: string | null
          dinner_to?: string | null
          forward_bags?: boolean
          getting_there?: string | null
          has_breakfast?: boolean
          has_dinner?: boolean
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          map_url?: string | null
          name: string
          name_ja?: string | null
          notes?: string | null
          onsen_hours?: string | null
          payment?: Database["public"]["Enums"]["trip_stay_payment"] | null
          phone?: string | null
          tattoos_ok?: boolean | null
          trip_id: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          address?: string | null
          address_ja?: string | null
          booking_status?: Database["public"]["Enums"]["trip_booking_status"]
          breakfast_from?: string | null
          breakfast_note?: string | null
          breakfast_time?: string | null
          breakfast_to?: string | null
          cancel_by?: string | null
          check_in_on?: string
          check_in_time?: string | null
          check_out_on?: string
          check_out_time?: string | null
          city?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          created_at?: string
          desk_cash_yen?: number | null
          dinner_from?: string | null
          dinner_note?: string | null
          dinner_time?: string | null
          dinner_to?: string | null
          forward_bags?: boolean
          getting_there?: string | null
          has_breakfast?: boolean
          has_dinner?: boolean
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          map_url?: string | null
          name?: string
          name_ja?: string | null
          notes?: string | null
          onsen_hours?: string | null
          payment?: Database["public"]["Enums"]["trip_stay_payment"] | null
          phone?: string | null
          tattoos_ok?: boolean | null
          trip_id?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_stays_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_transit: {
        Row: {
          added_by: Database["public"]["Enums"]["trip_planner"]
          arrives_at: string
          arrives_platform: string | null
          booking_url: string | null
          car: string | null
          confirmation: string | null
          cost_amount: number | null
          cost_currency: Database["public"]["Enums"]["trip_currency"]
          covered_by_pass: boolean
          created_at: string
          departs_at: string
          departs_platform: string | null
          from_place: string
          from_place_ja: string | null
          id: string
          lane: Database["public"]["Enums"]["trip_lane"]
          mode: Database["public"]["Enums"]["trip_transit_mode"]
          notes: string | null
          operator: string | null
          reserved: boolean
          seat_aaron: string | null
          seat_savea: string | null
          service: string | null
          to_place: string
          to_place_ja: string | null
          trip_id: string
          updated_at: string
        }
        Insert: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          arrives_at: string
          arrives_platform?: string | null
          booking_url?: string | null
          car?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          covered_by_pass?: boolean
          created_at?: string
          departs_at: string
          departs_platform?: string | null
          from_place: string
          from_place_ja?: string | null
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          mode?: Database["public"]["Enums"]["trip_transit_mode"]
          notes?: string | null
          operator?: string | null
          reserved?: boolean
          seat_aaron?: string | null
          seat_savea?: string | null
          service?: string | null
          to_place: string
          to_place_ja?: string | null
          trip_id: string
          updated_at?: string
        }
        Update: {
          added_by?: Database["public"]["Enums"]["trip_planner"]
          arrives_at?: string
          arrives_platform?: string | null
          booking_url?: string | null
          car?: string | null
          confirmation?: string | null
          cost_amount?: number | null
          cost_currency?: Database["public"]["Enums"]["trip_currency"]
          covered_by_pass?: boolean
          created_at?: string
          departs_at?: string
          departs_platform?: string | null
          from_place?: string
          from_place_ja?: string | null
          id?: string
          lane?: Database["public"]["Enums"]["trip_lane"]
          mode?: Database["public"]["Enums"]["trip_transit_mode"]
          notes?: string | null
          operator?: string | null
          reserved?: boolean
          seat_aaron?: string | null
          seat_savea?: string | null
          service?: string | null
          to_place?: string
          to_place_ja?: string | null
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_transit_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          name: string
          name_ja: string | null
          note: string | null
          starts_on: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          name: string
          name_ja?: string | null
          note?: string | null
          starts_on: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          name_ja?: string | null
          note?: string | null
          starts_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string | null
          password_hash: string
          role: string
          token_version: number
          totp_secret: string | null
          username: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          password_hash: string
          role?: string
          token_version?: number
          totp_secret?: string | null
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          password_hash?: string
          role?: string
          token_version?: number
          totp_secret?: string | null
          username?: string
        }
        Relationships: []
      }
      verification_attempts: {
        Row: {
          created_at: string
          fingerprint: string
        }
        Insert: {
          created_at?: string
          fingerprint: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
        }
        Relationships: []
      }
      wedding_songs: {
        Row: {
          artist: string
          created_at: string
          cut_at: string | null
          id: string
          saved_by: Database["public"]["Enums"]["trip_planner"] | null
          title: string
          vetoed_by: Database["public"]["Enums"]["trip_planner"] | null
        }
        Insert: {
          artist: string
          created_at?: string
          cut_at?: string | null
          id?: string
          saved_by?: Database["public"]["Enums"]["trip_planner"] | null
          title: string
          vetoed_by?: Database["public"]["Enums"]["trip_planner"] | null
        }
        Update: {
          artist?: string
          created_at?: string
          cut_at?: string | null
          id?: string
          saved_by?: Database["public"]["Enums"]["trip_planner"] | null
          title?: string
          vetoed_by?: Database["public"]["Enums"]["trip_planner"] | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adopt_trip_leg: { Args: { p_leg: string }; Returns: string }
      adopt_trip_route: {
        Args: {
          p_lane: Database["public"]["Enums"]["trip_lane"]
          p_trip: string
        }
        Returns: number
      }
      adopt_trip_stay: { Args: { p_stay: string }; Returns: string }
      board_archive_project: {
        Args: { p_project: string; p_summary: string }
        Returns: string
      }
      board_create_project: {
        Args: { p_description?: string; p_name: string; p_slug: string }
        Returns: string
      }
      brain_bucket_counts: {
        Args: never
        Returns: {
          bucket: string
          note_count: number
        }[]
      }
      brain_fingerprint: { Args: never; Returns: string }
      brain_note_search: {
        Args: { p_body: string; p_tags: string[]; p_title: string }
        Returns: unknown
      }
      brain_reconcile: { Args: { p_manifest: Json }; Returns: Json }
      brain_tag_counts: {
        Args: { p_limit?: number }
        Returns: {
          note_count: number
          tag: string
        }[]
      }
      brain_totals: {
        Args: never
        Returns: {
          last_synced: string
          staged: number
          total: number
        }[]
      }
      fill_meal_plan_days: { Args: { p_plan: string }; Returns: number }
      generate_meal_plan_list: { Args: { p_plan: string }; Returns: Json }
      meal_food_search: {
        Args: { p_category: string; p_description: string }
        Returns: unknown
      }
      meal_tags_sane: { Args: { p_tags: string[] }; Returns: boolean }
      party_game_delete_doc: {
        Args: { p_game: string; p_path: string }
        Returns: number
      }
      party_game_put_doc: {
        Args: {
          p_data: Json
          p_game: string
          p_max_docs: number
          p_path: string
        }
        Returns: number
      }
      party_game_save_content: {
        Args: { p_content: Json; p_game: string; p_keep: number }
        Returns: number
      }
      replace_trip_route_proposals: {
        Args: { p_routes: Json; p_source: string; p_trip: string }
        Returns: number
      }
      schedule_meal_plan: {
        Args: {
          p_max_repeats?: number
          p_min_gap_days?: number
          p_plan: string
        }
        Returns: Json
      }
      search_meal_foods: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          carbs_g: number
          category: string
          dataset: string
          description: string
          fat_g: number
          fiber_g: number
          id: string
          kcal: number
          kcal_is_derived: boolean
          portion_count: number
          portion_grams: number
          portion_label: string
          protein_g: number
          saturated_fat_g: number
          sodium_mg: number
          source: string
          sugar_g: number
        }[]
      }
      send_trip_route_proposal: {
        Args: {
          p_lane: Database["public"]["Enums"]["trip_lane"]
          p_planner: Database["public"]["Enums"]["trip_planner"]
          p_route: string
        }
        Returns: number
      }
      send_trip_stay_proposal: {
        Args: {
          p_lane: Database["public"]["Enums"]["trip_lane"]
          p_planner: Database["public"]["Enums"]["trip_planner"]
          p_stay: string
        }
        Returns: string
      }
      set_meal_day_tag: {
        Args: { p_day: string; p_on: boolean; p_tag: string }
        Returns: boolean
      }
      sweep_orphaned_trip_items: { Args: { p_trip: string }; Returns: number }
    }
    Enums: {
      dietary: "restriction" | "preference" | "none"
      guest_video_status: "uploading" | "processing" | "ready" | "failed"
      table_shape: "round" | "rectangular" | "square"
      trip_booking_status: "idea" | "to_book" | "booked" | "in_hand"
      trip_bout_outcome:
        | "east"
        | "west"
        | "both"
        | "neither"
        | "skip"
        | "deadlock"
      trip_cabin: "economy" | "premium" | "business" | "first"
      trip_currency: "JPY" | "USD"
      trip_doc_category:
        | "flight"
        | "rail"
        | "lodging"
        | "connectivity"
        | "luggage"
        | "money"
        | "other"
      trip_item_kind:
        | "unsorted"
        | "shrine"
        | "food"
        | "workshop"
        | "shop"
        | "outdoors"
        | "culture"
        | "event"
        | "play"
        | "animals"
        | "onsen"
        | "rest"
        | "wander"
        | "travel"
      trip_lane: "decided" | "savea" | "aaron"
      trip_planner: "aaron" | "savea"
      trip_stay_payment: "prepaid" | "at_desk"
      trip_transit_mode: "train" | "bus" | "ferry" | "taxi" | "car"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      dietary: ["restriction", "preference", "none"],
      guest_video_status: ["uploading", "processing", "ready", "failed"],
      table_shape: ["round", "rectangular", "square"],
      trip_booking_status: ["idea", "to_book", "booked", "in_hand"],
      trip_bout_outcome: [
        "east",
        "west",
        "both",
        "neither",
        "skip",
        "deadlock",
      ],
      trip_cabin: ["economy", "premium", "business", "first"],
      trip_currency: ["JPY", "USD"],
      trip_doc_category: [
        "flight",
        "rail",
        "lodging",
        "connectivity",
        "luggage",
        "money",
        "other",
      ],
      trip_item_kind: [
        "unsorted",
        "shrine",
        "food",
        "workshop",
        "shop",
        "outdoors",
        "culture",
        "event",
        "play",
        "animals",
        "onsen",
        "rest",
        "wander",
        "travel",
      ],
      trip_lane: ["decided", "savea", "aaron"],
      trip_planner: ["aaron", "savea"],
      trip_stay_payment: ["prepaid", "at_desk"],
      trip_transit_mode: ["train", "bus", "ferry", "taxi", "car"],
    },
  },
} as const

