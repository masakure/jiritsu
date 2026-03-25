-- ================================================================
-- Jiritsu MVP データベーススキーマ
-- Supabase の SQL Editor にそのまま貼り付けて実行してください
-- ================================================================

-- 企業情報
CREATE TABLE companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  contact_name TEXT,
  plan TEXT DEFAULT 'starter' CHECK (plan IN ('starter', 'growth', 'enterprise')),
  freee_company_id TEXT,
  freee_access_token TEXT,
  freee_refresh_token TEXT,
  freee_token_expires_at TIMESTAMPTZ,
  line_user_id TEXT,
  data_score INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 週次財務データ（freeeから取得）
CREATE TABLE weekly_data (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  fetch_date DATE NOT NULL,
  revenue BIGINT DEFAULT 0,         -- 売上（円）
  cost_rate DECIMAL(5,2) DEFAULT 0, -- 原価率（%）
  gross_profit BIGINT DEFAULT 0,    -- 粗利（円）
  revenue_prev_month BIGINT,        -- 前月売上
  cost_rate_prev_month DECIMAL(5,2),-- 前月原価率
  raw_data JSONB,                   -- freeeから取得したJSON全体
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- AIが生成した「問い」
CREATE TABLE questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  weekly_data_id UUID REFERENCES weekly_data(id),
  question_1 TEXT NOT NULL,
  question_2 TEXT NOT NULL,
  question_3 TEXT NOT NULL,
  sent_at TIMESTAMPTZ,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'answered')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 決断ログ（社長の回答・決断の記録）
CREATE TABLE decision_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id),
  question_text TEXT,          -- 元の問い（参照用）
  president_answer TEXT,       -- 社長の最初の回答
  ai_followup TEXT,            -- AIの深掘り質問
  president_decision TEXT,     -- 社長の最終決断
  decision_date DATE,
  result_note TEXT,            -- 3ヶ月後の結果メモ
  result_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- LINE対話の履歴（深掘りのコンテキスト保持用）
CREATE TABLE line_conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  line_user_id TEXT NOT NULL,
  role TEXT CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ================================================================
-- Row Level Security（データの安全性設定）
-- ================================================================

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE decision_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE line_conversations ENABLE ROW LEVEL SECURITY;

-- 自社のデータしか見えないポリシー
CREATE POLICY "自社データのみ参照可能" ON companies
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "自社データのみ参照可能" ON weekly_data
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

CREATE POLICY "自社データのみ参照可能" ON questions
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

CREATE POLICY "自社データのみ参照可能" ON decision_logs
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

-- ================================================================
-- 便利なビュー（ダッシュボード表示用）
-- ================================================================

-- 最新の週次データと問いを結合したビュー
CREATE VIEW latest_weekly_summary AS
SELECT
  c.id AS company_id,
  c.company_name,
  c.plan,
  wd.fetch_date,
  wd.revenue,
  wd.cost_rate,
  wd.gross_profit,
  wd.revenue_prev_month,
  wd.cost_rate_prev_month,
  ROUND(((wd.revenue - wd.revenue_prev_month)::DECIMAL / NULLIF(wd.revenue_prev_month, 0)) * 100, 1) AS revenue_change_pct,
  q.question_1,
  q.question_2,
  q.question_3,
  q.status AS question_status
FROM companies c
LEFT JOIN LATERAL (
  SELECT * FROM weekly_data WHERE company_id = c.id ORDER BY fetch_date DESC LIMIT 1
) wd ON true
LEFT JOIN LATERAL (
  SELECT * FROM questions WHERE company_id = c.id ORDER BY created_at DESC LIMIT 1
) q ON true;
