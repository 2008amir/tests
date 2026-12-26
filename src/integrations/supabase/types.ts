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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      answer_browser_accounts: {
        Row: {
          browser_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser_id: string
          user_id: string
        }
        Update: {
          browser_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_browser_accounts_browser_id_fkey"
            columns: ["browser_id"]
            isOneToOne: false
            referencedRelation: "answer_browsers"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_browsers: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      answer_credit_grants: {
        Row: {
          created_at: string
          credits: number | null
          expires_at: string | null
          id: string
          source: string
          starts_at: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number | null
          expires_at?: string | null
          id?: string
          source: string
          starts_at?: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number | null
          expires_at?: string | null
          id?: string
          source?: string
          starts_at?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_credit_grants_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "member_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_requests: {
        Row: {
          answer: string | null
          answer_day: string
          browser_id: string | null
          completed: boolean
          confidence: string | null
          created_at: string
          credit_grant_id: string | null
          credit_source: string
          explanation: string | null
          id: string
          is_test: boolean
          provider: string | null
          question: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answer_day?: string
          browser_id?: string | null
          completed?: boolean
          confidence?: string | null
          created_at?: string
          credit_grant_id?: string | null
          credit_source?: string
          explanation?: string | null
          id?: string
          is_test?: boolean
          provider?: string | null
          question?: string | null
          user_id: string
        }
        Update: {
          answer?: string | null
          answer_day?: string
          browser_id?: string | null
          completed?: boolean
          confidence?: string | null
          created_at?: string
          credit_grant_id?: string | null
          credit_source?: string
          explanation?: string | null
          id?: string
          is_test?: boolean
          provider?: string | null
          question?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_requests_browser_id_fkey"
            columns: ["browser_id"]
            isOneToOne: false
            referencedRelation: "answer_browsers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_requests_credit_grant_id_fkey"
            columns: ["credit_grant_id"]
            isOneToOne: false
            referencedRelation: "answer_credit_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      extension_feedback: {
        Row: {
          created_at: string
          details: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          reason: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      member_referrals: {
        Row: {
          created_at: string
          grant_id: string | null
          referred_user_id: string
          referrer_id: string
          rewarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grant_id?: string | null
          referred_user_id: string
          referrer_id: string
          rewarded_at?: string | null
        }
        Update: {
          created_at?: string
          grant_id?: string | null
          referred_user_id?: string
          referrer_id?: string
          rewarded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_referrals_grant_id_fkey"
            columns: ["grant_id"]
            isOneToOne: false
            referencedRelation: "answer_credit_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      member_subscriptions: {
        Row: {
          ends_at: string
          expires_at: string
          id: string
          interval: string
          plan: string
          starts_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          expires_at: string
          id?: string
          interval: string
          plan: string
          starts_at: string
          status?: string
          user_id: string
        }
        Update: {
          ends_at?: string
          expires_at?: string
          id?: string
          interval?: string
          plan?: string
          starts_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ai_provider: string
          created_at: string
          display_name: string
          human_typing: boolean
          id: string
          referral_code: string
          theme: string
        }
        ComputedFields: never
        Insert: {
          ai_provider?: string
          created_at?: string
          display_name?: string
          human_typing?: boolean
          id: string
          referral_code?: string
          theme?: string
        }
        Update: {
          ai_provider?: string
          created_at?: string
          display_name?: string
          human_typing?: boolean
          id?: string
          referral_code?: string
          theme?: string
        }
        Relationships: []
      }
      visitor_trial_requests: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          visitor_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visitor_trial_requests_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "visitor_trials"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_trials: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_credit_balance: { Args: { p_user_id: string }; Returns: Json }
      answer_stats: { Args: { p_user_id: string }; Returns: Json }
      browser_answer_stats: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: Json
      }
      claim_member_referral: {
        Args: { p_code: string; p_user_id: string }
        Returns: boolean
      }
      complete_member_answer: {
        Args: {
          p_answer: string
          p_confidence: string
          p_explanation: string
          p_provider: string
          p_question: string
          p_request_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      finish_answer: {
        Args: { p_request_id: string; p_success: boolean; p_user_id: string }
        Returns: boolean
      }
      member_usage_chart: {
        Args: { p_end: string; p_start: string; p_user_id: string }
        Returns: {
          daily: number
          day: string
          referral: number
          subscription: number
          tests: number
          total: number
        }[]
      }
      register_answer_browser: {
        Args: { p_browser_id?: string; p_user_id: string }
        Returns: string
      }
      reserve_answer: { Args: { p_user_id: string }; Returns: string }
      reserve_browser_answer: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: string
      }
      reserve_member_answer: {
        Args: { p_browser_id: string; p_test: boolean; p_user_id: string }
        Returns: string
      }
      reserve_test_answer: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: string
      }
      reserve_visitor_test: { Args: { p_visitor_id: string }; Returns: string }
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
