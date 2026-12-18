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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      active_rooms: {
        Row: {
          couple_id: string
          current_card_id: string | null
          current_card_text: string
          current_secret_hint: string | null
          has_secret_hints: boolean
          heat_level: number
          id: string
          notice: string | null
          room_id: string
          room_title: string
          started_at: string
          timer_unlock_at: string
          turn_role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          couple_id: string
          current_card_id?: string | null
          current_card_text: string
          current_secret_hint?: string | null
          has_secret_hints?: boolean
          heat_level?: number
          id?: string
          notice?: string | null
          room_id: string
          room_title: string
          started_at?: string
          timer_unlock_at?: string
          turn_role?: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          current_card_id?: string | null
          current_card_text?: string
          current_secret_hint?: string | null
          has_secret_hints?: boolean
          heat_level?: number
          id?: string
          notice?: string | null
          room_id?: string
          room_title?: string
          started_at?: string
          timer_unlock_at?: string
          turn_role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_rooms_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms_config"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          is_public: boolean
          key: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          value?: NonNullable<Json>
        }
        Update: {
          is_public?: boolean
          key?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      avatar_catalog: {
        Row: {
          coin_cost: number
          id: string
          stars: number
        }
        ComputedFields: never
        Insert: {
          coin_cost?: number
          id: string
          stars: number
        }
        Update: {
          coin_cost?: number
          id?: string
          stars?: number
        }
        Relationships: []
      }
      avatar_ownership: {
        Row: {
          avatar_id: string
          charge_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_id: string
          charge_id: string
          user_id: string
        }
        Update: {
          avatar_id?: string
          charge_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_ownership_avatar_id_fkey"
            columns: ["avatar_id"]
            isOneToOne: false
            referencedRelation: "avatar_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_ownership_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      cards_library: {
        Row: {
          card_text_en: string | null
          id: string
          partner_secret_hint: string | null
          partner_secret_hint_en: string | null
          prompt: string
          room_id: string
          target_role: string
          tier: string
          timer_seconds: number
        }
        ComputedFields: never
        Insert: {
          card_text_en?: string | null
          id?: string
          partner_secret_hint?: string | null
          partner_secret_hint_en?: string | null
          prompt: string
          room_id: string
          target_role?: string
          tier?: string
          timer_seconds?: number
        }
        Update: {
          card_text_en?: string | null
          id?: string
          partner_secret_hint?: string | null
          partner_secret_hint_en?: string | null
          prompt?: string
          room_id?: string
          target_role?: string
          tier?: string
          timer_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "cards_library_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms_config"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          boundaries_json: NonNullable<Json>
          husband_id: string | null
          id: string
          invite_code: string
          love_xp: number
          streak: number
          wife_id: string | null
        }
        ComputedFields: never
        Insert: {
          boundaries_json?: NonNullable<Json>
          husband_id?: string | null
          id?: string
          invite_code: string
          love_xp?: number
          streak?: number
          wife_id?: string | null
        }
        Update: {
          boundaries_json?: NonNullable<Json>
          husband_id?: string | null
          id?: string
          invite_code?: string
          love_xp?: number
          streak?: number
          wife_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "couples_husband_id_fkey"
            columns: ["husband_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couples_wife_id_fkey"
            columns: ["wife_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_answers: {
        Row: {
          answer: string
          couple_id: string
          day: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          couple_id: string
          day: string
          id?: string
          user_id: string
        }
        Update: {
          answer?: string
          couple_id?: string
          day?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_answers_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reward_claims: {
        Row: {
          amount: number
          day: string
          id: string
          kind: string
          streak: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          day: string
          id?: string
          kind: string
          streak?: number
          user_id: string
        }
        Update: {
          amount?: number
          day?: string
          id?: string
          kind?: string
          streak?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_reward_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      matches_and_coupons: {
        Row: {
          cost: number
          couple_id: string
          created_at: string
          from_user: string
          id: string
          redeemed_at: string | null
          status: string
          title: string
          to_user: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          couple_id: string
          created_at?: string
          from_user: string
          id?: string
          redeemed_at?: string | null
          status?: string
          title: string
          to_user: string
        }
        Update: {
          cost?: number
          couple_id?: string
          created_at?: string
          from_user?: string
          id?: string
          redeemed_at?: string | null
          status?: string
          title?: string
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_and_coupons_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_and_coupons_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_and_coupons_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms_config: {
        Row: {
          category: string
          description: string
          description_en: string | null
          engine_type: string
          has_secret_hints: boolean
          heat_level: number
          icon: string
          id: string
          key_cost: number
          level: number
          published: boolean
          title: string
          title_en: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          description?: string
          description_en?: string | null
          engine_type?: string
          has_secret_hints?: boolean
          heat_level?: number
          icon?: string
          id?: string
          key_cost?: number
          level?: number
          published?: boolean
          title: string
          title_en?: string | null
        }
        Update: {
          category?: string
          description?: string
          description_en?: string | null
          engine_type?: string
          has_secret_hints?: boolean
          heat_level?: number
          icon?: string
          id?: string
          key_cost?: number
          level?: number
          published?: boolean
          title?: string
          title_en?: string | null
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          couple_id: string | null
          created_at: string
          currency: string
          external_id: string | null
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          couple_id?: string | null
          created_at?: string
          currency: string
          external_id?: string | null
          id?: string
          kind: string
          user_id: string
        }
        Update: {
          amount?: number
          couple_id?: string | null
          created_at?: string
          currency?: string
          external_id?: string | null
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: string
          user_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_id: string
          couple_id: string | null
          daily_coins: number
          free_key: number
          id: string
          last_refill_at: string | null
          nickname: string
          permanent_keys: number
          pin_attempts: number
          pin_blocked_until: string | null
          pin_hash: string | null
          referred_by: number | null
          role: string
          tg_id: number
          tg_verified: boolean
          tg_verified_at: string | null
          vault_coins: number
          welcome_granted: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_id?: string
          couple_id?: string | null
          daily_coins?: number
          free_key?: number
          id?: string
          last_refill_at?: string | null
          nickname: string
          permanent_keys?: number
          pin_attempts?: number
          pin_blocked_until?: string | null
          pin_hash?: string | null
          referred_by?: number | null
          role: string
          tg_id: number
          tg_verified?: boolean
          tg_verified_at?: string | null
          vault_coins?: number
          welcome_granted?: boolean
        }
        Update: {
          avatar_id?: string
          couple_id?: string | null
          daily_coins?: number
          free_key?: number
          id?: string
          last_refill_at?: string | null
          nickname?: string
          permanent_keys?: number
          pin_attempts?: number
          pin_blocked_until?: string | null
          pin_hash?: string | null
          referred_by?: number | null
          role?: string
          tg_id?: number
          tg_verified?: boolean
          tg_verified_at?: string | null
          vault_coins?: number
          welcome_granted?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "users_couple_fk"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      lailatna_admin_gift: {
        Args: {
          p_avatar: string
          p_coins: number
          p_keys: number
          p_user: string
        }
        Returns: undefined
      }
      lailatna_buy_avatar: {
        Args: { p_avatar: string; p_user: string }
        Returns: boolean
      }
      lailatna_convert: {
        Args: { p_rate: number; p_user: string }
        Returns: undefined
      }
      lailatna_credit_avatar: {
        Args: { p_avatar: string; p_charge: string; p_user: string }
        Returns: boolean
      }
      lailatna_credit_pack: {
        Args: {
          p_charge: string
          p_coins: number
          p_keys: number
          p_user: string
        }
        Returns: boolean
      }
      lailatna_credit_stars: {
        Args: { p_charge: string; p_keys: number; p_user: string }
        Returns: boolean
      }
      lailatna_daily_rewards: {
        Args: { p_claim?: string; p_user: string }
        Returns: Json
      }
      lailatna_draw: {
        Args: { p_exclude: string; p_room: string; p_tiers: string[] }
        Returns: {
          card_text_en: string | null
          id: string
          partner_secret_hint: string | null
          partner_secret_hint_en: string | null
          prompt: string
          room_id: string
          target_role: string
          tier: string
          timer_seconds: number
        }
        SetofOptions: {
          from: "*"
          to: "cards_library"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lailatna_econ: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      lailatna_gift_avatar: {
        Args: { p_avatar: string; p_from: string; p_to: string }
        Returns: boolean
      }
      lailatna_onboard: {
        Args: { p_nickname: string; p_role: string; p_tg_id: number }
        Returns: string
      }
      lailatna_pair: {
        Args: { p_code: string; p_user: string }
        Returns: string
      }
      lailatna_referral: {
        Args: { p_ref_tg: number; p_user: string }
        Returns: boolean
      }
      lailatna_refill: { Args: { p_user: string }; Returns: undefined }
      lailatna_room_act: {
        Args: { p_action: string; p_text: string; p_user: string }
        Returns: undefined
      }
      lailatna_room_end: {
        Args: { p_force: boolean; p_user: string }
        Returns: boolean
      }
      lailatna_room_open: {
        Args: { p_room: string; p_user: string }
        Returns: string
      }
      lailatna_select_avatar: {
        Args: { p_avatar: string; p_user: string }
        Returns: undefined
      }
      lailatna_send_coupon: {
        Args: { p_cost: number; p_title: string; p_user: string }
        Returns: string
      }
      lailatna_spend_coins: {
        Args: { p_amount: number; p_kind: string; p_user: string }
        Returns: undefined
      }
      lailatna_tier: { Args: { p_heat: number }; Returns: string[] }
      lailatna_unlink: { Args: { p_user: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
