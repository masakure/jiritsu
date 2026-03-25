import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { exchangeCodeForToken, fetchFreeeCompanies } from '@/lib/freee'

/**
 * freee OAuth コールバックエンドポイント
 * freeeの認証後にリダイレクトされる
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')

  if (!code || !state) {
    return NextResponse.redirect(new URL('/dashboard?error=freee_auth_failed', request.url))
  }

  // stateからcompany_idを取得
  const companyId = state.split(':')[0]

  try {
    const supabase = createServerClient()

    // 認証コードをアクセストークンに交換
    const tokenData = await exchangeCodeForToken(code)

    // freeeの会社一覧を取得
    const freeCompanies = await fetchFreeeCompanies(tokenData.access_token)
    const freeeCompany = freeCompanies[0] // 最初の会社を使用

    // tokenの有効期限を計算
    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString()

    // companies テーブルを更新
    await supabase.from('companies').update({
      freee_company_id: String(freeeCompany.id),
      freee_access_token: tokenData.access_token,
      freee_refresh_token: tokenData.refresh_token,
      freee_token_expires_at: expiresAt,
      data_score: 60, // freee連携でスコアアップ
    }).eq('id', companyId)

    return NextResponse.redirect(new URL('/dashboard?connected=freee', request.url))
  } catch (error) {
    console.error('freee OAuth エラー:', error)
    return NextResponse.redirect(new URL('/dashboard?error=freee_token_failed', request.url))
  }
}
