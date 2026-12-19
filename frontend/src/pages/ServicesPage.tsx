import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CircleCheck,
  ClipboardList,
  type LucideIcon,
  FileSearch,
  Headset,
  HeartHandshake,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react'
import { SiteHeader } from '../components/SiteHeader'
import { Footer } from '../components/Footer'
import { LoginModal } from '../components/LoginModal'
import { CLAIM_STEPS, FAQS, SERVICES } from '../data/services'
import { fetchServices } from '../api/catalog'
import { useAuth } from '../store/AuthContext'
import type { ServiceItem } from '../types'

const SERVICE_ICONS: Record<ServiceItem['icon'], LucideIcon> = {
  advisor: Headset,
  claim: ClipboardList,
  policy: ShieldCheck,
  clause: FileSearch,
  health: Stethoscope,
  compare: Scale,
}

export function ServicesPage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [services, setServices] = useState<ServiceItem[]>(SERVICES)
  const [loginOpen, setLoginOpen] = useState(false)

  useEffect(() => {
    let alive = true
    fetchServices().then((list) => {
      if (alive && list.length > 0) setServices(list)
    })
    return () => {
      alive = false
    }
  }, [])

  const goAdvisor = () => {
    if (session) navigate('/advisor')
    else setLoginOpen(true)
  }

  return (
    <div className="page-shell">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <SiteHeader onLoginClick={() => setLoginOpen(true)} />

      <main id="main-content">
        <section className="services-hero" aria-labelledby="services-title">
          <div className="container services-hero-inner">
            <div>
              <p className="hero-eyebrow">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                服务保障
              </p>
              <h1 id="services-title" className="services-title">
                从选产品到理赔，每一步都有人帮你把关
              </h1>
              <p className="services-subtitle">
                保险不是买完就结束。安心保把需求梳理、条款解读、理赔指引都做成看得懂、用得上的服务，让保障真正落地。
              </p>
              <button type="button" className="btn btn-primary btn-lg" onClick={goAdvisor}>
                <Headset size={18} aria-hidden="true" />
                让顾问帮我选
              </button>
            </div>
            <div className="services-hero-badges" aria-label="服务承诺">
              <div className="promise-badge">
                <ShieldCheck size={20} aria-hidden="true" />
                <div>
                  <strong>产品信息透明</strong>
                  <span>责任、免赔、续保条件逐条列明</span>
                </div>
              </div>
              <div className="promise-badge">
                <HeartHandshake size={20} aria-hidden="true" />
                <div>
                  <strong>不推销、不捆绑</strong>
                  <span>先梳理需求，再谈产品</span>
                </div>
              </div>
              <div className="promise-badge">
                <MessageSquareText size={20} aria-hidden="true" />
                <div>
                  <strong>随时可追问</strong>
                  <span>智能顾问 7×24 小时在线答疑</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="services-section" aria-labelledby="services-list-title">
          <div className="container">
            <div className="section-heading">
              <h2 id="services-list-title">我们提供的服务</h2>
              <p>把复杂留给我们，把清楚交给你。</p>
            </div>
            <div className="service-grid">
              {services.map((service) => {
                const Icon = SERVICE_ICONS[service.icon] ?? ShieldCheck
                return (
                  <article key={service.id} className="service-card">
                    <span className="service-icon" style={{ backgroundColor: `${service.accent}14`, color: service.accent }}>
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <h3>{service.title}</h3>
                    <p className="service-desc">{service.description}</p>
                    <ul className="service-points">
                      {service.points.map((point) => (
                        <li key={point}>
                          <CircleCheck size={15} aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="claim-section" id="claim" aria-labelledby="claim-title">
          <div className="container">
            <div className="section-heading">
              <h2 id="claim-title">理赔其实就四步</h2>
              <p>提前了解流程和材料，出险时少走弯路。</p>
            </div>
            <ol className="claim-steps">
              {CLAIM_STEPS.map((item) => (
                <li key={item.step} className="claim-step">
                  <span className="claim-step-no" aria-hidden="true">
                    {item.step}
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="faq-section" id="faq" aria-labelledby="faq-title">
          <div className="container faq-container">
            <div className="section-heading">
              <h2 id="faq-title">常见问题</h2>
              <p>投保前大家最关心的几个问题。</p>
            </div>
            <div className="faq-list">
              {FAQS.map((faq) => (
                <details key={faq.q} className="faq-item">
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="cta-band" aria-labelledby="cta-title">
          <div className="container cta-band-inner">
            <div>
              <h2 id="cta-title">还不确定怎么配？和智能顾问聊聊</h2>
              <p>说说年龄、预算和家庭责任，几分钟得到一份清晰的配置思路。</p>
            </div>
            <button type="button" className="btn btn-lg cta-band-btn" onClick={goAdvisor}>
              开始咨询
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <Footer />
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => navigate('/advisor')}
        reason="登录后即可让智能顾问帮你选产品"
      />
    </div>
  )
}
