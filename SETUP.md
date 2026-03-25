# Jiritsu セットアップ手順書
## PhD友人向け：ゼロからデプロイまで

---

## 必要なアカウント（全て無料枠あり）

- [ ] GitHub（コード管理）
- [ ] Supabase（データベース）→ supabase.com
- [ ] Vercel（ホスティング）→ vercel.com
- [ ] Anthropic（Claude API）→ console.anthropic.com
- [ ] LINE Developers → developers.line.biz
- [ ] freee Developer → developer.freee.co.jp

---

## STEP 1：Supabase セットアップ（30分）

1. supabase.com でプロジェクトを作成
   - Project name: `jiritsu`
   - Database password: 安全なパスワードを設定

2. SQL Editor を開く（左メニュー）

3. `supabase/schema.sql` の内容を全部コピーして実行

4. 以下の値をメモ：
   - Project URL: `https://xxxx.supabase.co`
   - anon key: Settings → API → `anon public`
   - service_role key: Settings → API → `service_role`

---

## STEP 2：環境変数の設定

`.env.example` をコピーして `.env.local` を作成：

```bash
cp .env.example .env.local
```

メモした値を `.env.local` に入力する。

---

## STEP 3：ローカルで動作確認（10分）

```bash
# 依存パッケージのインストール
npm install

# 開発サーバー起動
npm run dev

# ブラウザで確認
open http://localhost:3000/login
```

---

## STEP 4：Vercel にデプロイ（20分）

1. GitHubにリポジトリを作成してpush：
```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/yourname/jiritsu.git
git push -u origin main
```

2. vercel.com でプロジェクトを作成
   - GitHubリポジトリを選択
   - Framework: Next.js（自動検出される）

3. 環境変数を追加
   - Vercel ダッシュボード → Settings → Environment Variables
   - `.env.local` の全項目を入力

4. デプロイ完了後のURL（例）：
   `https://jiritsu.vercel.app`

---

## STEP 5：LINE Messaging API 設定（20分）

1. developers.line.biz でチャンネルを作成
   - Messaging API を選択

2. Webhook URLを設定：
   `https://jiritsu.vercel.app/api/line/webhook`

3. チャンネルアクセストークン（長期）を発行

4. `.env.local` に追加：
   - `LINE_CHANNEL_ACCESS_TOKEN`
   - `LINE_CHANNEL_SECRET`

---

## STEP 6：freee アプリ登録（30分）

1. developer.freee.co.jp でアプリを作成

2. コールバックURLを設定：
   `https://jiritsu.vercel.app/api/freee/callback`

3. `.env.local` に追加：
   - `FREEE_CLIENT_ID`
   - `FREEE_CLIENT_SECRET`
   - `FREEE_REDIRECT_URI`

---

## STEP 7：Vercel Cron Job 設定

`vercel.json` の CRON_SECRET を実際の値に変更：
```json
{
  "crons": [{
    "path": "/api/weekly?secret=あなたのCRON_SECRET",
    "schedule": "0 22 * * 0"
  }]
}
```

スケジュール説明：毎週日曜22時（UTC）= 月曜朝7時（JST）

---

## STEP 8：最初のユーザーを作成

1. `https://jiritsu.vercel.app/login` にアクセス
2. 「新規登録」でアカウントを作成
3. Supabase の SQL Editor で会社情報を手動追加：

```sql
INSERT INTO companies (user_id, company_name, contact_name, plan)
VALUES (
  'auth.usersテーブルのid',
  'テスト製造株式会社',
  '田中社長',
  'growth'
);
```

---

## 動作確認チェックリスト

- [ ] `/login` でログインできる
- [ ] `/dashboard` でダッシュボードが表示される
- [ ] freee連携ボタンを押すとfreeeに遷移する
- [ ] freee認証後に「連携済み」になる
- [ ] `/api/weekly?secret=CRON_SECRET` を叩くと問いが生成される
- [ ] LINEでメッセージを送るとAIが返信する

---

## よくあるエラーと対処法

**「アカウントが見つかりません」（LINE）**
→ companiesテーブルのline_user_idが未設定
→ LINEのユーザーIDをSupabaseに手動登録する

**freee APIが401エラー**
→ アクセストークンの有効期限切れ
→ 再度freee連携を行う

**Vercel Cronが動かない**
→ vercel.json のCRON_SECRETを確認
→ Vercel の Cron Jobs ログを確認
