"use client"

import { useEffect } from 'react'
import { fallbackUrl } from '../lib/imageUrls'

// Capture also covers sanitized Markdown and images rendered by server components.
export default function ImageFallback() {
  useEffect(() => {
    function recover(target: EventTarget | null) {
      const attr = target instanceof HTMLImageElement ? 'src'
        : target instanceof HTMLLinkElement && target.rel.includes('icon') ? 'href' : null
      if (!attr || !(target instanceof Element)) return
      const replacement = fallbackUrl(target.getAttribute(attr) || '')
      if (replacement) target.setAttribute(attr, replacement)
    }
    const onError = (event: Event) => recover(event.target)
    document.addEventListener('error', onError, true)
    for (const img of Array.from(document.images)) {
      if (img.complete && !img.naturalWidth) recover(img)
    }
    return () => document.removeEventListener('error', onError, true)
  }, [])
  return null
}
