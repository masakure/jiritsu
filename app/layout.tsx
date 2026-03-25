import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Jiritsu - 自社データが最強の経営参謀になる',
  description: '中小企業の経営者がコンサルなしで、自社データとAIで意思決定できる経営自律化プラットフォーム',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body style={{ margin: 0, fontFamily: "'Helvetica Neue', 'Hiragino Sans', sans-serif" }}>
        {children}
      </body>
    </html>
  )
}
