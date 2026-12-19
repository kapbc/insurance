import { useEffect, useState, type FormEvent } from 'react'
import { CircleAlert, Eye, EyeOff, Lock, Mail, UserRound } from 'lucide-react'
import { Modal } from './Modal'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import type { Session } from '../types'

interface LoginModalProps {
  open: boolean
  onClose: () => void
  onSuccess?: (session: Session) => void
  /** 触发登录的场景说明，例如「登录后即可让智能顾问帮你选产品」 */
  reason?: string
}

type Mode = 'login' | 'register'

interface FieldErrors {
  username?: string
  email?: string
  password?: string
}

const DEMO_ACCOUNT = { username: 'admin', password: '123456' }

export function LoginModal({ open, onClose, onSuccess, reason }: LoginModalProps) {
  const { login, register } = useAuth()
  const { toast } = useToast()
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // 每次打开重置表单状态
  useEffect(() => {
    if (!open) return
    setMode('login')
    setUsername('')
    setEmail('')
    setPassword('')
    setShowPassword(false)
    setErrors({})
    setFormError('')
    setSubmitting(false)
  }, [open])

  const switchMode = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    setErrors({})
    setFormError('')
    setPassword('')
  }

  const validate = (): FieldErrors => {
    const next: FieldErrors = {}
    if (!username.trim()) next.username = '请输入用户名'
    if (mode === 'register' && (!email.trim() || !email.includes('@'))) next.email = '请输入正确的邮箱地址，例如 name@example.com'
    if (!password) next.password = '请输入密码'
    else if (password.length < 6) next.password = '密码至少 6 位，请检查后重试'
    return next
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const nextErrors = validate()
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) {
      const first = nextErrors.username ? 'login-username' : nextErrors.email ? 'login-email' : 'login-password'
      document.getElementById(first)?.focus()
      return
    }
    setSubmitting(true)
    try {
      const result =
        mode === 'login'
          ? await login(username, password)
          : await register(username, email, password)
      toast(mode === 'login' ? `欢迎回来，${result.session.user.nickname}` : `注册成功，欢迎加入安心保，${result.session.user.nickname}`, 'success')
      onClose()
      onSuccess?.(result.session)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : mode === 'login' ? '登录失败，请稍后重试' : '注册失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = () => {
    setMode('login')
    setUsername(DEMO_ACCOUNT.username)
    setPassword(DEMO_ACCOUNT.password)
    setErrors({})
    setFormError('')
    document.getElementById('login-password')?.focus()
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="login-title" size="sm" className="login-modal">
      <div className="login-head">
        <h2 id="login-title" className="login-title">
          {mode === 'login' ? '欢迎来到安心保' : '创建安心保账号'}
        </h2>
        <p className="login-subtitle">
          {reason ?? (mode === 'login' ? '登录后可使用智能顾问服务' : '注册后即可使用智能顾问服务')}
        </p>
      </div>

      <form className="login-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="form-alert" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="field">
          <label htmlFor="login-username" className="field-label">
            用户名
          </label>
          <div className={`input-shell ${errors.username ? 'has-error' : ''}`}>
            <UserRound size={17} className="input-icon" aria-hidden="true" />
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="请输入用户名"
              value={username}
              data-autofocus
              aria-invalid={Boolean(errors.username)}
              aria-describedby={errors.username ? 'login-username-error' : undefined}
              onChange={(event) => {
                setUsername(event.target.value)
                if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }))
                if (formError) setFormError('')
              }}
            />
          </div>
          {errors.username && (
            <p id="login-username-error" className="field-error" role="alert">
              {errors.username}
            </p>
          )}
        </div>

        {mode === 'register' && (
          <div className="field field-animate">
            <label htmlFor="login-email" className="field-label">
              邮箱
            </label>
            <div className={`input-shell ${errors.email ? 'has-error' : ''}`}>
              <Mail size={17} className="input-icon" aria-hidden="true" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                  if (formError) setFormError('')
                }}
              />
            </div>
            {errors.email && (
              <p id="login-email-error" className="field-error" role="alert">
                {errors.email}
              </p>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="login-password" className="field-label">
            密码
          </label>
          <div className={`input-shell ${errors.password ? 'has-error' : ''}`}>
            <Lock size={17} className="input-icon" aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? '请输入密码' : '请设置至少 6 位密码'}
              value={password}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              onChange={(event) => {
                setPassword(event.target.value)
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                if (formError) setFormError('')
              }}
            />
            <button
              type="button"
              className="input-action"
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
          {errors.password && (
            <p id="login-password-error" className="field-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <button type="submit" className="btn btn-primary btn-block login-submit" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          {submitting ? (mode === 'login' ? '登录中…' : '注册中…') : mode === 'login' ? '登录' : '注册并登录'}
        </button>

        {mode === 'login' ? (
          <div className="login-demo-hint">
            <span>演示账号：admin / 123456</span>
            <button type="button" className="link-btn" onClick={fillDemo}>
              一键填入
            </button>
          </div>
        ) : (
          <p className="login-switch-note">注册即表示同意平台服务说明，投保前请以保险条款为准。</p>
        )}

        <p className="login-switch">
          {mode === 'login' ? (
            <>
              还没有账号？
              <button type="button" className="link-btn" onClick={() => switchMode('register')}>
                立即注册
              </button>
            </>
          ) : (
            <>
              已有账号？
              <button type="button" className="link-btn" onClick={() => switchMode('login')}>
                返回登录
              </button>
            </>
          )}
        </p>
      </form>
    </Modal>
  )
}
