import { useEffect, useRef, useState } from 'react'

const REVEAL_FALLBACK_MS = 4000

export function useInView<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const element = ref.current

    if (typeof IntersectionObserver === 'undefined' || !element) {
      setVisible(true)
      return
    }

    let observer: IntersectionObserver
    try {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setVisible(true)
            observer.disconnect()
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
      )
      observer.observe(element)
    } catch {
      setVisible(true)
      return
    }

    // Guarantee content is reachable even if the observer never reports.
    const fallback = window.setTimeout(() => {
      setVisible(true)
      observer.disconnect()
    }, REVEAL_FALLBACK_MS)

    return () => {
      window.clearTimeout(fallback)
      observer.disconnect()
    }
  }, [])

  return { ref, visible }
}
