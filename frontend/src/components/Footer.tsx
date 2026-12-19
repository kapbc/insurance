import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo />
          <p className="footer-slogan">汇集多家保险公司产品，按需清晰比较；智能顾问陪你梳理保障方案。</p>
        </div>
        <nav className="footer-links" aria-label="页脚导航">
          <div className="footer-col">
            <h3>保险商城</h3>
            <Link to="/">保险产品</Link>
            <Link to="/services">服务保障</Link>
          </div>
          <div className="footer-col">
            <h3>智能服务</h3>
            <Link to="/advisor">智能顾问</Link>
            <Link to="/services#claim">理赔指引</Link>
            <Link to="/services#faq">常见问题</Link>
          </div>
        </nav>
        <div className="footer-note">
          <ShieldCheck size={18} aria-hidden="true" />
          <p>
            本平台展示的产品信息与保费测算仅供参考，实际保障责任、费率及承保结论以保险公司条款、健康告知及核保结果为准。
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} 安心保 · 保险优选平台</span>
        <span>理性投保，认真读条款</span>
      </div>
    </footer>
  )
}
