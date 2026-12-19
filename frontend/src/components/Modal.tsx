import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface ModalProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  labelledBy: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** 是否展示右上角关闭按钮 */
  showClose?: boolean
  closeOnOverlay?: boolean
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * 基础弹窗：焦点陷阱、Esc 关闭、点击遮罩关闭、关闭后归还焦点、锁定页面滚动。
 */
export function Modal({
  open,
  onClose,
  children,
  labelledBy,
  size = 'md',
  className = '',
  showClose = true,
  closeOnOverlay = true,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const close = useCallback(() => onCloseRef.current(), [])

  useEffect(() => {
    if (!open) return
    const previousActive = document.activeElement as HTMLElement | null
    const hadModalOpen = document.body.classList.contains('modal-open')
    document.body.classList.add('modal-open')

    const panel = panelRef.current
    const focusTimer = window.setTimeout(() => {
      if (!panel) return
      const preferred =
        panel.querySelector<HTMLElement>('[data-autofocus]') ??
        panel.querySelector<HTMLElement>(FOCUSABLE) ??
        panel
      preferred.focus({ preventScroll: true })
    }, 30)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (nodes.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    const handleKeyDownCapture = (event: KeyboardEvent) => handleKeyDown(event)
    document.addEventListener('keydown', handleKeyDownCapture, true)

    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDownCapture, true)
      if (!hadModalOpen) document.body.classList.remove('modal-open')
      if (previousActive && typeof previousActive.focus === 'function') {
        previousActive.focus({ preventScroll: true })
      }
    }
  }, [open, close])

  if (!open) return null

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (closeOnOverlay && event.target === event.currentTarget) close()
      }}
    >
      <div
        ref={panelRef}
        className={`modal-panel modal-${size} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {showClose && (
          <button type="button" className="modal-close icon-btn" aria-label="关闭弹窗" onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}
