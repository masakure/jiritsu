import axios from 'axios'
import crypto from 'crypto'

const LINE_API = 'https://api.line.me/v2/bot'

// ─────────────────────────────────────────────────────────────
// LINEにメッセージを送信する
// ─────────────────────────────────────────────────────────────
export async function sendLineMessage(userId: string, text: string) {
  await axios.post(
    `${LINE_API}/message/push`,
    {
      to: userId,
      messages: [{ type: 'text', text }],
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`,
      },
    }
  )
}

// ─────────────────────────────────────────────────────────────
// 週次の問いをLINEで送信する（フォーマット付き）
// ─────────────────────────────────────────────────────────────
export async function sendWeeklyQuestions(
  userId: string,
  questions: { question1: string; question2: string; question3: string }
) {
  const text = `おはようございます。今週の問いが届きました。

━━━━━━━━━━━━━━━
① ${questions.question1}

② ${questions.question2}

③ ${questions.question3}
━━━━━━━━━━━━━━━

気になる問いに返信してください。
一緒に深掘りしましょう。`

  await sendLineMessage(userId, text)
}

// ─────────────────────────────────────────────────────────────
// LINE Webhookの署名を検証する（セキュリティ）
// ─────────────────────────────────────────────────────────────
export function verifyLineSignature(body: string, signature: string): boolean {
  const channelSecret = process.env.LINE_CHANNEL_SECRET!
  const hash = crypto
    .createHmac('SHA256', channelSecret)
    .update(body)
    .digest('base64')
  return hash === signature
}

// ─────────────────────────────────────────────────────────────
// LINEのWebhookイベント型定義
// ─────────────────────────────────────────────────────────────
export type LineWebhookEvent = {
  type: string
  source: {
    type: string
    userId: string
  }
  message?: {
    type: string
    text: string
  }
  replyToken?: string
}

// 「決断した」「決めた」などのキーワードを含むか判定
export function isDecisionMessage(text: string): boolean {
  const keywords = ['決めた', '決断', '決定', 'にする', 'することにした', 'やってみる']
  return keywords.some(kw => text.includes(kw))
}
