
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_policy_versions": {
                  Row: {
                    "privacy_version": string,"singleton": boolean,"terms_version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "privacy_version": string,"singleton"?: boolean,"terms_version": string
                  }
                  Update: {
                    "privacy_version"?: string,"singleton"?: boolean,"terms_version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocked_users": {
                  Row: {
                    "blocked_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"created_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocked_users_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocked_users_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bookmarks": {
                  Row: {
                    "created_at": string,"event_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookmarks_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookmarks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "icon": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "icon": string,"id": string,"name": string,"sort_order": number
                  }
                  Update: {
                    "icon"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"event_participants": {
                  Row: {
                    "event_id": string,"joined_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"joined_at"?: string,"user_id": string
                  }
                  Update: {
                    "event_id"?: string,"joined_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_participants_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_participants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "accessibility_note": string | null,"capacity": number,"category_id": string,"cover_path": string | null,"created_at": string,"description": string,"id": string,"owner_id": string,"participant_count": number,"place": string,"settlement_id": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accessibility_note"?: string | null,"capacity": number,"category_id": string,"cover_path"?: string | null,"created_at"?: string,"description": string,"id"?: string,"owner_id": string,"participant_count"?: number,"place": string,"settlement_id": string,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "accessibility_note"?: string | null,"capacity"?: number,"category_id"?: string,"cover_path"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"owner_id"?: string,"participant_count"?: number,"place"?: string,"settlement_id"?: string,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_settlement_id_fkey"
      columns: ["settlement_id"]
isOneToOne: false
      referencedRelation: "settlements"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_consents": {
                  Row: {
                    "accepted_at": string,"privacy_version": string,"terms_version": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"privacy_version": string,"terms_version": string,"user_id": string
                  }
                  Update: {
                    "accepted_at"?: string,"privacy_version"?: string,"terms_version"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"settlement_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"settlement_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"settlement_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_settlement_id_fkey"
      columns: ["settlement_id"]
isOneToOne: false
      referencedRelation: "settlements"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"event_description": string | null,"event_id": string | null,"event_place": string | null,"event_title": string | null,"expires_at": string | null,"id": string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"event_description"?: string | null,"event_id"?: string | null,"event_place"?: string | null,"event_title"?: string | null,"expires_at"?: string | null,"id"?: string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"event_description"?: string | null,"event_id"?: string | null,"event_place"?: string | null,"event_title"?: string | null,"expires_at"?: string | null,"id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"settlements": {
                  Row: {
                    "community_name": string | null,"district_name": string | null,"id": string,"is_active": boolean,"is_launched": boolean,"is_occupied": boolean,"name": string,"popular_rank": number | null,"region_name": string | null,"search_name": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "community_name"?: string | null,"district_name"?: string | null,"id": string,"is_active"?: boolean,"is_launched"?: boolean,"is_occupied"?: boolean,"name": string,"popular_rank"?: number | null,"region_name"?: string | null,"search_name"?: never,"type": string
                  }
                  Update: {
                    "community_name"?: string | null,"district_name"?: string | null,"id"?: string,"is_active"?: boolean,"is_launched"?: boolean,"is_occupied"?: boolean,"name"?: string,"popular_rank"?: number | null,"region_name"?: string | null,"search_name"?: never,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "cancel_event":
{ Args: { "p_event_id": string }; Returns: undefined
                           },
"complete_profile":
{ Args: { "p_display_name": string,"p_privacy_version": string,"p_settlement_id": string,"p_terms_version": string }; Returns: undefined
                           },
"create_event":
{ Args: { "p_accessibility_note"?: string,"p_capacity": number,"p_category_id": string,"p_description": string,"p_place": string,"p_settlement_id": string,"p_starts_at": string,"p_title": string }; Returns: string
                           },
"delete_account_data":
{ Args: { "p_user": string }; Returns: undefined
                           },
"discard_draft":
{ Args: { "p_event_id": string }; Returns: undefined
                           },
"has_current_profile":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_connected_app":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_event":
{ Args: { "p_event_id": string }; Returns: number
                           },
"leave_event":
{ Args: { "p_event_id": string }; Returns: number
                           },
"normalize_settlement_text":
{ Args: { "p_text": string }; Returns: string
                           },
"publish_event":
{ Args: { "p_event_id": string }; Returns: undefined
                           },
"report_event":
{ Args: { "p_details"?: string,"p_event_id": string,"p_reason": Database["public"]['Enums']["report_reason"] }; Returns: string
                           },
"search_settlements":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "community_name": string | null,
"district_name": string | null,
"id": string,
"is_active": boolean,
"is_launched": boolean,
"is_occupied": boolean,
"name": string,
"popular_rank": number | null,
"region_name": string | null,
"search_name": string,
"type": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "settlements"
        isOneToOne: false
        isSetofReturn: true
      } },
"set_event_cover":
{ Args: { "p_event_id": string,"p_path": string }; Returns: undefined
                           },
"update_event":
{ Args: { "p_accessibility_note"?: string,"p_capacity": number,"p_category_id": string,"p_description": string,"p_event_id": string,"p_place": string,"p_settlement_id": string,"p_starts_at": string,"p_title": string }; Returns: undefined
                           }
          }
          Enums: {
            "event_status": "draft"|"published"|"cancelled"|"hidden","report_reason": "spam"|"fraud"|"unsafe"|"other"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "event_status": ["draft", "published", "cancelled", "hidden"],"report_reason": ["spam", "fraud", "unsafe", "other"]
          }
        }
} as const
