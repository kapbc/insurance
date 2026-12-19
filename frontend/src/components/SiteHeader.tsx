import { LogIn, LogOut, Menu, UserRound, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Logo } from './Logo'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'

interface SiteHeaderProps {
  onLoginClick?: () => void
  /** 商城模式：带一级导航；顾问模式：展示用户与「返回商城」 */
  variant?: 'site' | 'advisor'
  onToggleSidebar?: () => void
  sidebarOpen?: boolean
}

export function SiteHeader({ onLoginClick, variant = 'site', onToggleSidebar, sidebarOpen }: SiteHeaderProps) {
  const { session, logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast('已退出登录', 'info')
    if (variant === 'advisor') navigate('/')
  }

  return (
    <header className={`site-header ${variant === 'advisor' ? 'site-header-advisor' : ''}`}>
      <div className="container site-header-inner">
        {variant === 'advisor' && onToggleSidebar && (
          <button
            type="button"
            className="icon-btn advisor-menu-btn"
            aria-label={sidebarOpen ? '收起会话列表' : '展开会话列表'}
            aria-expanded={sidebarOpen}
            onClick={onToggleSidebar}
          >
            {sidebarOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        )}

        <Link to="/" className="brand-link" aria-label="安心保首页">
          <Logo subtitle={variant === 'advisor' ? '智能顾问' : '保险优选平台'} />
        </Link>

        {variant === 'site' && (
          <nav className="main-nav" aria-label="主导航">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              保险产品
            </NavLink>
            <NavLink to="/services" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              服务保障
            </NavLink>
          </nav>
        )}

        <div className="header-right">
          {variant === 'site' &&
            (session ? (
              <>
                <span className="user-chip" title={`当前用户：${session.user.nickname}`}>
                  <UserRound size={17} aria-hidden="true" />
                  <span className="user-chip-name">{session.user.nickname}</span>
                </span>
                <button type="button" className="header-text-btn" onClick={handleLogout}>
                  <LogOut size={15} aria-hidden="true" />
                  退出
                </button>
              </>
            ) : (
              <button type="button" className="header-login-btn" onClick={onLoginClick}>
                <LogIn size={17} aria-hidden="true" />
                登录
              </button>
            ))}

          {variant === 'advisor' && (
            <>
              {session && (
                <span className="user-chip" title={`当前用户：${session.user.nickname}`}>
                  <span className="avatar avatar-sm" aria-hidden="true">
                    {session.user.nickname.slice(0, 1)}
                  </span>
                  <span className="user-chip-name">{session.user.nickname}</span>
                </span>
              )}
              <Link to="/" className="btn btn-outline btn-sm back-mall-btn">
                <span aria-hidden="true">←</span>
                返回商城
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
