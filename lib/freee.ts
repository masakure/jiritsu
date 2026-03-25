import axios from 'axios'

const FREEE_API = 'https://api.freee.co.jp'
const FREEE_AUTH = 'https://accounts.secure.freee.co.jp'

// ─────────────────────────────────────────────────────────────
// freee OAuth 認証URLを生成する
// ─────────────────────────────────────────────────────────────
export function getFreeeAuthUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.FREEE_CLIENT_ID!,
    redirect_uri: process.env.FREEE_REDIRECT_URI!,
    state,
  })
  return `${FREEE_AUTH}/public_api/oauth/authorize?${params}`
}

// ─────────────────────────────────────────────────────────────
// 認証コードをアクセストークンに交換する
// ─────────────────────────────────────────────────────────────
export async function exchangeCodeForToken(code: string) {
  const response = await axios.post(`${FREEE_AUTH}/public_api/token`, {
    grant_type: 'authorization_code',
    client_id: process.env.FREEE_CLIENT_ID,
    client_secret: process.env.FREEE_CLIENT_SECRET,
    code,
    redirect_uri: process.env.FREEE_REDIRECT_URI,
  })
  return response.data as {
    access_token: string
    refresh_token: string
    expires_in: number
    token_type: string
  }
}

// ─────────────────────────────────────────────────────────────
// freeeから月次損益データを取得する
// ─────────────────────────────────────────────────────────────
export async function fetchMonthlyPL(
  accessToken: string,
  companyId: string,
  year: number,
  month: number
) {
  try {
    const response = await axios.get(
      `${FREEE_API}/api/1/reports/trial_pl_sections`,
      {
        params: {
          company_id: companyId,
          fiscal_year: year,
          start_month: month,
          end_month: month,
          breakdown_display_type: 'partner',
          add_display_type: 'none',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )
    return response.data
  } catch (error) {
    console.error('freee APIエラー:', error)
    throw error
  }
}

// ─────────────────────────────────────────────────────────────
// freeeの損益データから売上・原価率・粗利を抽出する
// ─────────────────────────────────────────────────────────────
export function extractFinancialData(plData: Record<string, unknown>) {
  // freeeのAPIレスポンス構造に合わせて調整が必要
  // 以下は典型的な構造のサンプル実装
  const sections = (plData as { sections?: Array<{ account_category_name: string; closing_balance: number }> }).sections || []

  let revenue = 0
  let costOfSales = 0

  for (const section of sections) {
    if (section.account_category_name === '売上高') {
      revenue = Math.abs(section.closing_balance)
    }
    if (section.account_category_name === '売上原価') {
      costOfSales = Math.abs(section.closing_balance)
    }
  }

  const grossProfit = revenue - costOfSales
  const costRate = revenue > 0 ? (costOfSales / revenue) * 100 : 0

  return {
    revenue,
    costOfSales,
    grossProfit,
    costRate: Math.round(costRate * 10) / 10, // 小数点1桁
  }
}

// ─────────────────────────────────────────────────────────────
// freeeからログインユーザーの会社一覧を取得する
// ─────────────────────────────────────────────────────────────
export async function fetchFreeeCompanies(accessToken: string) {
  const response = await axios.get(`${FREEE_API}/api/1/companies`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  return response.data.companies as Array<{ id: number; display_name: string }>
}
