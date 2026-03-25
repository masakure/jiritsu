import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { fetchMonthlyPL, extractFinancialData } from '@/lib/freee'
import { generateWeeklyQuestions } from '@/lib/claude'
import { sendWeeklyQuestions } from '@/lib/line'

/**
 * 週次バッチ処理：全企業のfreeeデータを取得→問いを生成→LINEで送信
 * Vercel Cron Jobs で毎週月曜 7:00 に自動実行
 * 手動実行: GET /api/weekly?secret=CRON_SECRET
 */
export async function GET(request: NextRequest) {
  // セキュリティ：cronシークレットで認証
  const secret = request.nextUrl.searchParams.get('secret')
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServerClient()
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const prevMonth = month === 1 ? 12 : month - 1
  const prevYear = month === 1 ? year - 1 : year

  // freeeが連携済みの全企業を取得
  const { data: companies, error } = await supabase
    .from('companies')
    .select('*')
    .not('freee_access_token', 'is', null)
    .not('freee_company_id', 'is', null)

  if (error || !companies) {
    console.error('企業取得エラー:', error)
    return NextResponse.json({ error: 'DB error' }, { status: 500 })
  }

  const results = []

  for (const company of companies) {
    try {
      // 今月と先月のデータを取得
      const [currentPL, prevPL] = await Promise.all([
        fetchMonthlyPL(company.freee_access_token, company.freee_company_id, year, month),
        fetchMonthlyPL(company.freee_access_token, company.freee_company_id, prevYear, prevMonth),
      ])

      const current = extractFinancialData(currentPL)
      const prev = extractFinancialData(prevPL)

      // weekly_data に保存
      const { data: wd } = await supabase
        .from('weekly_data')
        .insert({
          company_id: company.id,
          fetch_date: now.toISOString().slice(0, 10),
          revenue: current.revenue,
          cost_rate: current.costRate,
          gross_profit: current.grossProfit,
          revenue_prev_month: prev.revenue,
          cost_rate_prev_month: prev.costRate,
          raw_data: currentPL,
        })
        .select().single()

      // Claudeで問いを生成
      const questions = await generateWeeklyQuestions({
        companyName: company.company_name,
        revenue: current.revenue,
        costRate: current.costRate,
        grossProfit: current.grossProfit,
        revenuePrevMonth: prev.revenue,
        costRatePrevMonth: prev.costRate,
      })

      // questions テーブルに保存
      await supabase.from('questions').insert({
        company_id: company.id,
        weekly_data_id: wd?.id,
        question_1: questions.question1,
        question_2: questions.question2,
        question_3: questions.question3,
        sent_at: now.toISOString(),
        status: company.line_user_id ? 'sent' : 'pending',
      })

      // LINE連携済みなら送信
      if (company.line_user_id) {
        await sendWeeklyQuestions(company.line_user_id, {
          question1: questions.question1,
          question2: questions.question2,
          question3: questions.question3,
        })
      }

      results.push({ company: company.company_name, status: 'success' })
    } catch (err) {
      console.error(`${company.company_name} でエラー:`, err)
      results.push({ company: company.company_name, status: 'error' })
    }
  }

  return NextResponse.json({ processed: results.length, results })
}
