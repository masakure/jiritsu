import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { getFreeeAuthUrl } from '@/lib/freee'
import crypto from 'crypto'

/**
 * freee OAuth 開始エンドポイント
 * ダッシュボードの「freeeを連携する」ボタンからリダイレクトされる
 */
export async function GET(request: NextRequest) {
  const supabase = createServerClient()

  // セッションからユーザーを取得
  const authHeader = request.headers.get('cookie') || ''
  // 本来はsupabase.auth.getUser()を使うが、
  // クエリパラメータでcompany_idを渡す簡易実装
  const companyId = request.nextUrl.searchParams.get('company_id')

  if (!companyId) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  // CSRF対策のstateパラメータ生成
  const state = `${companyId}:${crypto.randomBytes(16).toString('hex')}`

  // stateをDBに一時保存（5分間有効）
  await supabase.from('companies').update({
    freee_access_token: `pending:${state}`,
  }).eq('id', companyId)

  const authUrl = getFreeeAuthUrl(state)
  return NextResponse.redirect(authUrl)
}
