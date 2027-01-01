'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Renders overlays, drawers, and modals directly into document.body
 * after client hydration to escape parent stacking contexts, sticky headers,
 * overflow clipping, and backdrop-filter compositing bugs.
 */
export function Portal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  if (!mounted || typeof document === 'undefined') return null
  return createPortal(children, document.body)
}

/**
 * Locks background page scroll while an overlay/drawer/modal is open.
 * Uses a global reference count so nested modals restore scroll cleanly.
 */
let openOverlayCount = 0

export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return
    openOverlayCount += 1
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      openOverlayCount = Math.max(0, openOverlayCount - 1)
      if (openOverlayCount === 0) {
        document.body.style.overflow = prevOverflow || ''
      }
    }
  }, [active])
}

export function useEscapeKey(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onEscape()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, onEscape])
}
