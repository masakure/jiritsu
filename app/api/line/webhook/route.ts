import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { generateFollowup, summarizeDecision } from '@/lib/claude'
import { sendLineMessage, verifyLineSignature, isDecisionMessage, LineWebhookEvent } from '@/lib/line'

/**
 * LINE Webhook エンドポイント
 * 社長がLINEで返信 → AIが深掘り → 決断ログに記録
 */
export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('x-line-signature') || ''

  // LINE署名の検証（セキュリティ）
  if (!verifyLineSignature(body, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const payload = JSON.parse(body)
  const events: LineWebhookEvent[] = payload.events || []

  for (const event of events) {
    if (event.type !== 'message' || event.message?.type !== 'text') continue

    const lineUserId = event.source.userId
    const userMessage = event.message.text

    await handleMessage(lineUserId, userMessage)
  }

  return NextResponse.json({ ok: true })
}

async function handleMessage(lineUserId: string, userMessage: string) {
  const supabase = createServerClient()

  // LINE IDから企業を特定
  const { data: company } = await supabase
    .from('companies')
    .select('*')
    .eq('line_user_id', lineUserId)
    .single()

  // 未登録ユーザー
  if (!company) {
    await sendLineMessage(lineUserId,
      'アカウントが見つかりません。\nJiritsuのダッシュボードからLINE連携を行ってください。\n' +
      process.env.NEXT_PUBLIC_APP_URL + '/dashboard'
    )
    return
  }

  // 最新の問いを取得
  const { data: latestQuestion } = await supabase
    .from('questions')
    .select('*')
    .eq('company_id', company.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  // 対話履歴を取得（直近10件）
  const { data: history } = await supabase
    .from('line_conversations')
    .select('role, content')
    .eq('company_id', company.id)
    .order('created_at', { ascending: false })
    .limit(10)

  const conversationHistory = (history || []).reverse().map(h => ({
    role: h.role as 'user' | 'assistant',
    content: h.content,
  }))

  // ユーザーのメッセージを履歴に保存
  await supabase.from('line_conversations').insert({
    company_id: company.id,
    line_user_id: lineUserId,
    role: 'user',
    content: userMessage,
  })

  let aiResponse = ''

  if (isDecisionMessage(userMessage)) {
    // 「決めた」系のメッセージ → 決断を記録
    aiResponse = await summarizeDecision({
      conversationHistory,
      presidentMessage: userMessage,
    })

    // 決断ログに保存
    await supabase.from('decision_logs').insert({
      company_id: company.id,
      question_id: latestQuestion?.id,
      question_text: latestQuestion?.question_1,
      president_decision: userMessage,
      decision_date: new Date().toISOString().slice(0, 10),
    })

    // questionのstatusを更新
    if (latestQuestion) {
      await supabase.from('questions')
        .update({ status: 'answered' })
        .eq('id', latestQuestion.id)
    }
  } else {
    // 通常の返信 → 深掘り質問を生成
    aiResponse = await generateFollowup({
      originalQuestion: latestQuestion?.question_1 || '',
      presidentAnswer: userMessage,
      conversationHistory,
    })

    // decision_logsにupsert（回答を記録）
    const { data: existingLog } = await supabase
      .from('decision_logs')
      .select('id')
      .eq('company_id', company.id)
      .eq('question_id', latestQuestion?.id)
      .single()

    if (existingLog) {
      await supabase.from('decision_logs')
        .update({ ai_followup: aiResponse })
        .eq('id', existingLog.id)
    } else {
      await supabase.from('decision_logs').insert({
        company_id: company.id,
        question_id: latestQuestion?.id,
        question_text: latestQuestion?.question_1,
        president_answer: userMessage,
        ai_followup: aiResponse,
      })
    }
  }

  // AIの返答を履歴に保存
  await supabase.from('line_conversations').insert({
    company_id: company.id,
    line_user_id: lineUserId,
    role: 'assistant',
    content: aiResponse,
  })

  // LINEで返信
  await sendLineMessage(lineUserId, aiResponse)
}
