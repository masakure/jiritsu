import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

// ─────────────────────────────────────────────────────────────
// 週次データから「今週の3つの問い」を生成する
// ─────────────────────────────────────────────────────────────
export async function generateWeeklyQuestions(data: {
  companyName: string
  revenue: number
  costRate: number
  grossProfit: number
  revenuePrevMonth: number | null
  costRatePrevMonth: number | null
}): Promise<{ question1: string; question2: string; question3: string }> {

  const revenueChange = data.revenuePrevMonth
    ? (((data.revenue - data.revenuePrevMonth) / data.revenuePrevMonth) * 100).toFixed(1)
    : null

  const costRateChange = data.costRatePrevMonth
    ? (data.costRate - data.costRatePrevMonth).toFixed(1)
    : null

  const prompt = `あなたは製造業の中小企業経営者を支援するAIアドバイザーです。

以下は${data.companyName}の今週の財務データです：

・売上：${data.revenue.toLocaleString()}円${revenueChange ? `（前月比${revenueChange}%）` : ''}
・原価率：${data.costRate}%${costRateChange ? `（前月比${Number(costRateChange) > 0 ? '+' : ''}${costRateChange}ポイント）` : ''}
・粗利：${data.grossProfit.toLocaleString()}円

このデータを見て、社長自身に考えてもらうための「問い」を3つ生成してください。

【条件】
- 答えを教えるのではなく、社長自身に考えさせる問い
- 「〜について心当たりはありますか？」「なぜ〜と思いますか？」という形式
- 数字の根拠を必ず含める
- 専門用語は使わない
- 1つの問いは1〜2文以内
- 製造業特有の視点（原価・在庫・受注・仕入れ）を意識する

【出力形式（JSON）】
{
  "question1": "問い1のテキスト",
  "question2": "問い2のテキスト",
  "question3": "問い3のテキスト"
}`

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })

  const content = response.content[0]
  if (content.type !== 'text') throw new Error('Unexpected response type')

  // JSON部分を抽出してパース
  const jsonMatch = content.text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('JSONが見つかりませんでした')

  return JSON.parse(jsonMatch[0])
}

// ─────────────────────────────────────────────────────────────
// 社長の回答に対して深掘り質問を生成する
// ─────────────────────────────────────────────────────────────
export async function generateFollowup(data: {
  originalQuestion: string
  presidentAnswer: string
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
}): Promise<string> {

  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
    ...data.conversationHistory,
    {
      role: 'user',
      content: `元の問い：${data.originalQuestion}\n\n社長の回答：${data.presidentAnswer}`,
    },
  ]

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 512,
    system: `あなたは製造業の中小企業経営者を支援するAIアドバイザーです。
社長の回答を受けて、さらに深く考えてもらうための質問を1つだけ返してください。
- 簡潔に（1〜2文）
- 「なぜ」「どのくらい」「いつから」などで深掘りする
- 答えを提示しない・アドバイスをしない
- 社長自身が気づけるよう誘導する`,
    messages,
  })

  const content = response.content[0]
  if (content.type !== 'text') throw new Error('Unexpected response type')
  return content.text
}

// ─────────────────────────────────────────────────────────────
// 「決断した」メッセージを受けて、決断を整理する
// ─────────────────────────────────────────────────────────────
export async function summarizeDecision(data: {
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
  presidentMessage: string
}): Promise<string> {

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 256,
    system: `社長が決断を報告してきました。
その決断を1〜2文で簡潔に確認し、「3ヶ月後に結果を一緒に振り返りましょう」と励ます短いメッセージを返してください。`,
    messages: [
      ...data.conversationHistory,
      { role: 'user', content: data.presidentMessage },
    ],
  })

  const content = response.content[0]
  if (content.type !== 'text') throw new Error('Unexpected response type')
  return content.text
}
