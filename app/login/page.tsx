'use client'
import { useState } from 'react'
import { createBrowserClient } from '@/lib/supabase'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const supabase = createBrowserClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setMessage(error.message)
      else setMessage('確認メールを送信しました。メールのリンクをクリックしてください。')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMessage('メールアドレスまたはパスワードが正しくありません')
      else window.location.href = '/dashboard'
    }
    setLoading(false)
  }

  const s = styles
  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>Jiritsu<span style={{ color: '#3B82F6' }}>.</span></div>
        <h1 style={s.title}>{mode === 'login' ? 'ログイン' : 'アカウント作成'}</h1>
        <form onSubmit={handleSubmit} style={s.form}>
          <input
            style={s.input} type="email" placeholder="メールアドレス"
            value={email} onChange={e => setEmail(e.target.value)} required
          />
          <input
            style={s.input} type="password" placeholder="パスワード（8文字以上）"
            value={password} onChange={e => setPassword(e.target.value)} required
          />
          {message && <p style={s.msg}>{message}</p>}
          <button style={s.btn} type="submit" disabled={loading}>
            {loading ? '処理中...' : mode === 'login' ? 'ログイン' : '登録する'}
          </button>
        </form>
        <p style={s.toggle}>
          {mode === 'login' ? 'アカウントをお持ちでない方：' : 'すでにアカウントがある方：'}
          <button style={s.link} onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? '新規登録' : 'ログイン'}
          </button>
        </p>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh', background: '#0A0F1E',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  card: {
    background: '#111827', border: '1px solid #1F2937',
    borderRadius: 16, padding: '48px 40px', width: '100%', maxWidth: 400,
  },
  logo: { fontSize: 24, fontWeight: 900, color: '#F9FAFB', marginBottom: 8 },
  title: { fontSize: 22, fontWeight: 700, color: '#F9FAFB', margin: '0 0 28px' },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: {
    background: '#1a2236', border: '1px solid #374151', borderRadius: 8,
    padding: '12px 16px', color: '#F9FAFB', fontSize: 15, outline: 'none',
  },
  btn: {
    background: '#3B82F6', color: '#fff', border: 'none', borderRadius: 8,
    padding: '13px', fontSize: 15, fontWeight: 700, cursor: 'pointer', marginTop: 4,
  },
  msg: { color: '#60A5FA', fontSize: 13, margin: 0 },
  toggle: { color: '#9CA3AF', fontSize: 14, textAlign: 'center', marginTop: 20 },
  link: {
    background: 'none', border: 'none', color: '#3B82F6',
    cursor: 'pointer', fontSize: 14, fontWeight: 600, padding: 0,
  },
}
