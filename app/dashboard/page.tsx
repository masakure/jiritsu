'use client'
import { useEffect, useState } from 'react'
import { createBrowserClient } from '@/lib/supabase'
import type { Company, Question, DecisionLog, WeeklyData } from '@/lib/supabase'

export default function DashboardPage() {
  const supabase = createBrowserClient()
  const [company, setCompany] = useState<Company | null>(null)
  const [weeklyData, setWeeklyData] = useState<WeeklyData | null>(null)
  const [latestQuestion, setLatestQuestion] = useState<Question | null>(null)
  const [decisionLogs, setDecisionLogs] = useState<DecisionLog[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setTab] = useState<'home' | 'logs' | 'settings'>('home')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }

    const { data: comp } = await supabase
      .from('companies').select('*').eq('user_id', user.id).single()
    if (!comp) { window.location.href = '/onboarding'; return }
    setCompany(comp)

    const { data: wd } = await supabase
      .from('weekly_data').select('*').eq('company_id', comp.id)
      .order('fetch_date', { ascending: false }).limit(1).single()
    setWeeklyData(wd)

    const { data: q } = await supabase
      .from('questions').select('*').eq('company_id', comp.id)
      .order('created_at', { ascending: false }).limit(1).single()
    setLatestQuestion(q)

    const { data: logs } = await supabase
      .from('decision_logs').select('*').eq('company_id', comp.id)
      .order('created_at', { ascending: false }).limit(20)
    setDecisionLogs(logs || [])

    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  if (loading) return <div style={s.loading}>読み込み中...</div>

  const revenueChange = weeklyData?.revenue_prev_month
    ? (((weeklyData.revenue - weeklyData.revenue_prev_month) / weeklyData.revenue_prev_month) * 100).toFixed(1)
    : null

  return (
    <div style={s.page}>
      {/* ナビゲーション */}
      <nav style={s.nav}>
        <span style={s.navLogo}>Jiritsu<span style={{ color: '#3B82F6' }}>.</span></span>
        <span style={s.navCompany}>{company?.company_name}</span>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <span style={s.planBadge}>{company?.plan}</span>
          <button style={s.logoutBtn} onClick={handleLogout}>ログアウト</button>
        </div>
      </nav>

      <div style={s.container}>
        {/* タブ */}
        <div style={s.tabs}>
          {(['home', 'logs', 'settings'] as const).map(tab => (
            <button key={tab} style={{ ...s.tab, ...(activeTab === tab ? s.tabActive : {}) }}
              onClick={() => setTab(tab)}>
              {{ home: 'ホーム', logs: '決断ログ', settings: '設定' }[tab]}
            </button>
          ))}
        </div>

        {/* ホームタブ */}
        {activeTab === 'home' && (
          <div>
            {/* 数値サマリー */}
            {weeklyData && (
              <div style={s.metricsRow}>
                <MetricCard label="売上" value={`¥${weeklyData.revenue.toLocaleString()}`}
                  change={revenueChange ? `前月比 ${Number(revenueChange) > 0 ? '+' : ''}${revenueChange}%` : undefined}
                  positive={revenueChange ? Number(revenueChange) >= 0 : undefined} />
                <MetricCard label="原価率" value={`${weeklyData.cost_rate}%`}
                  change={weeklyData.cost_rate_prev_month
                    ? `前月比 ${weeklyData.cost_rate > weeklyData.cost_rate_prev_month ? '+' : ''}${(weeklyData.cost_rate - weeklyData.cost_rate_prev_month).toFixed(1)}pt`
                    : undefined}
                  positive={weeklyData.cost_rate_prev_month ? weeklyData.cost_rate <= weeklyData.cost_rate_prev_month : undefined} />
                <MetricCard label="粗利" value={`¥${weeklyData.gross_profit.toLocaleString()}`} />
              </div>
            )}

            {/* 今週の問い */}
            <div style={s.card}>
              <h2 style={s.cardTitle}>今週の問い</h2>
              {latestQuestion ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {[latestQuestion.question_1, latestQuestion.question_2, latestQuestion.question_3].map((q, i) => (
                    <div key={i} style={s.questionItem}>
                      <span style={s.questionNum}>{i + 1}</span>
                      <p style={s.questionText}>{q}</p>
                    </div>
                  ))}
                  <div style={s.lineHint}>
                    <span style={s.lineIcon}>💬</span>
                    LINEで返信して、AIと一緒に深掘りしましょう
                  </div>
                </div>
              ) : (
                <div style={s.emptyState}>
                  <p style={{ color: '#9CA3AF', fontSize: 15 }}>
                    まだ問いが生成されていません。<br />
                    freeeを連携すると毎週月曜日に届きます。
                  </p>
                  <a href="/api/freee/auth" style={s.connectBtn}>freeeを連携する</a>
                </div>
              )}
            </div>

            {/* 最近の決断ログ（3件） */}
            {decisionLogs.length > 0 && (
              <div style={s.card}>
                <h2 style={s.cardTitle}>最近の決断</h2>
                {decisionLogs.slice(0, 3).map(log => (
                  <LogItem key={log.id} log={log} />
                ))}
                <button style={s.moreBtn} onClick={() => setTab('logs')}>
                  すべての決断ログを見る →
                </button>
              </div>
            )}
          </div>
        )}

        {/* 決断ログタブ */}
        {activeTab === 'logs' && (
          <div style={s.card}>
            <h2 style={s.cardTitle}>決断ログ</h2>
            {decisionLogs.length === 0 ? (
              <p style={{ color: '#9CA3AF' }}>まだ決断ログがありません。LINEで問いに答えてみましょう。</p>
            ) : (
              decisionLogs.map(log => <LogItem key={log.id} log={log} />)
            )}
          </div>
        )}

        {/* 設定タブ */}
        {activeTab === 'settings' && (
          <div style={s.card}>
            <h2 style={s.cardTitle}>設定</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <SettingRow label="会社名" value={company?.company_name || ''} />
              <SettingRow label="プラン" value={company?.plan || ''} />
              <SettingRow
                label="freee連携"
                value={company?.freee_access_token ? '✅ 連携済み' : '❌ 未連携'}
                action={!company?.freee_access_token ? { label: 'freeeを連携する', href: '/api/freee/auth' } : undefined}
              />
              <SettingRow
                label="LINE連携"
                value={company?.line_user_id ? '✅ 連携済み' : '❌ 未連携'}
              />
              <SettingRow label="データ品質スコア" value={`${company?.data_score || 0} / 100`} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── サブコンポーネント ───────────────────────────────────────

function MetricCard({ label, value, change, positive }: {
  label: string; value: string; change?: string; positive?: boolean
}) {
  return (
    <div style={s.metricCard}>
      <div style={s.metricLabel}>{label}</div>
      <div style={s.metricValue}>{value}</div>
      {change && (
        <div style={{ ...s.metricChange, color: positive ? '#10B981' : '#F87171' }}>
          {change}
        </div>
      )}
    </div>
  )
}

function LogItem({ log }: { log: DecisionLog }) {
  return (
    <div style={s.logItem}>
      <div style={s.logDate}>
        {log.decision_date || log.created_at.slice(0, 10)}
      </div>
      {log.question_text && <p style={s.logQuestion}>問い：{log.question_text}</p>}
      {log.president_decision && <p style={s.logDecision}>決断：{log.president_decision}</p>}
      {log.result_note && (
        <p style={s.logResult}>結果：{log.result_note}</p>
      )}
      {!log.result_note && log.decision_date && (
        <span style={s.pendingBadge}>結果待ち</span>
      )}
    </div>
  )
}

function SettingRow({ label, value, action }: {
  label: string; value: string; action?: { label: string; href: string }
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #1F2937' }}>
      <span style={{ color: '#9CA3AF', fontSize: 14 }}>{label}</span>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <span style={{ color: '#F9FAFB', fontSize: 15, fontWeight: 600 }}>{value}</span>
        {action && (
          <a href={action.href} style={s.connectBtn}>{action.label}</a>
        )}
      </div>
    </div>
  )
}

// ─── スタイル ────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: '#0A0F1E', color: '#F9FAFB' },
  loading: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0A0F1E', color: '#9CA3AF', fontSize: 16 },
  nav: { position: 'sticky', top: 0, background: 'rgba(10,15,30,0.9)', backdropFilter: 'blur(16px)', borderBottom: '1px solid #1F2937', padding: '0 24px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 10 },
  navLogo: { fontSize: 20, fontWeight: 900 },
  navCompany: { fontSize: 14, color: '#9CA3AF' },
  planBadge: { background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', color: '#60A5FA', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase' },
  logoutBtn: { background: 'none', border: '1px solid #374151', borderRadius: 6, color: '#9CA3AF', padding: '4px 12px', cursor: 'pointer', fontSize: 13 },
  container: { maxWidth: 800, margin: '0 auto', padding: '24px 16px' },
  tabs: { display: 'flex', gap: 4, marginBottom: 24, background: '#111827', border: '1px solid #1F2937', borderRadius: 10, padding: 4 },
  tab: { flex: 1, padding: '8px 0', background: 'none', border: 'none', color: '#9CA3AF', fontSize: 14, fontWeight: 600, cursor: 'pointer', borderRadius: 7 },
  tabActive: { background: '#1a2236', color: '#F9FAFB' },
  metricsRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 },
  metricCard: { background: '#111827', border: '1px solid #1F2937', borderRadius: 12, padding: '20px 16px' },
  metricLabel: { fontSize: 12, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 },
  metricValue: { fontSize: 24, fontWeight: 900, letterSpacing: '-0.03em' },
  metricChange: { fontSize: 12, marginTop: 4, fontWeight: 600 },
  card: { background: '#111827', border: '1px solid #1F2937', borderRadius: 12, padding: '24px', marginBottom: 20 },
  cardTitle: { fontSize: 18, fontWeight: 800, marginBottom: 20, margin: '0 0 20px' },
  questionItem: { display: 'flex', gap: 12, padding: '14px 0', borderBottom: '1px solid #1F2937' },
  questionNum: { width: 28, height: 28, borderRadius: 8, background: 'rgba(59,130,246,0.15)', color: '#60A5FA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, flexShrink: 0 },
  questionText: { margin: 0, fontSize: 15, lineHeight: 1.65, color: '#E5E7EB' },
  lineHint: { display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)', borderRadius: 8, fontSize: 14, color: '#60A5FA', marginTop: 4 },
  lineIcon: { fontSize: 18 },
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '24px 0', textAlign: 'center' },
  connectBtn: { background: '#3B82F6', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 700, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' },
  moreBtn: { background: 'none', border: 'none', color: '#3B82F6', fontSize: 14, cursor: 'pointer', marginTop: 12, padding: 0, fontWeight: 600 },
  logItem: { padding: '16px 0', borderBottom: '1px solid #1F2937' },
  logDate: { fontSize: 12, color: '#9CA3AF', marginBottom: 6 },
  logQuestion: { margin: '0 0 6px', fontSize: 13, color: '#9CA3AF' },
  logDecision: { margin: '0 0 6px', fontSize: 15, fontWeight: 600, color: '#F9FAFB' },
  logResult: { margin: 0, fontSize: 14, color: '#10B981' },
  pendingBadge: { background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#FBBF24', borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 600 },
}
