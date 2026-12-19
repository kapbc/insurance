interface LogoProps {
  subtitle?: string
  size?: 'md' | 'sm'
}

export function Logo({ subtitle = '保险优选平台', size = 'md' }: LogoProps) {
  return (
    <span className={`logo logo-${size}`}>
      <svg
        className="logo-mark"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M20 3.5 33.5 8.7v10.6c0 8.9-5.6 15.2-13.5 18.3C12.1 34.5 6.5 28.2 6.5 19.3V8.7L20 3.5Z"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="m13.8 19.6 4.3 4.3 8.2-9"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="logo-text">
        <span className="logo-name">安心保</span>
        <span className="logo-sub">{subtitle}</span>
      </span>
    </span>
  )
}
