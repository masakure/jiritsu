import { createClient } from '@supabase/supabase-js'

// ブラウザ用クライアント（ログイン・セッション管理）
export const createBrowserClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

// サーバー用クライアント（API Route内で使用）
export const createServerClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

// 型定義
export type Company = {
  id: string
  user_id: string
  company_name: string
  contact_name: string | null
  plan: 'starter' | 'growth' | 'enterprise'
  freee_company_id: string | null
  freee_access_token: string | null
  freee_refresh_token: string | null
  line_user_id: string | null
  data_score: number
  created_at: string
}

export type WeeklyData = {
  id: string
  company_id: string
  fetch_date: string
  revenue: number
  cost_rate: number
  gross_profit: number
  revenue_prev_month: number | null
  cost_rate_prev_month: number | null
}

export type Question = {
  id: string
  company_id: string
  weekly_data_id: string
  question_1: string
  question_2: string
  question_3: string
  sent_at: string | null
  status: 'pending' | 'sent' | 'answered'
  created_at: string
}

export type DecisionLog = {
  id: string
  company_id: string
  question_id: string | null
  question_text: string | null
  president_answer: string | null
  ai_followup: string | null
  president_decision: string | null
  decision_date: string | null
  result_note: string | null
  result_date: string | null
  created_at: string
}
