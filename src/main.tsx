import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Lock mobile screen against pinch-to-zoom and double-tap zoom (iOS Safari & Android)
const preventZoomGesture = (e: Event) => {
  e.preventDefault()
}
document.addEventListener('gesturestart', preventZoomGesture, { passive: false })
document.addEventListener('gesturechange', preventZoomGesture, { passive: false })
document.addEventListener('gestureend', preventZoomGesture, { passive: false })

document.addEventListener(
  'touchmove',
  (e: TouchEvent) => {
    if (e.touches.length > 1) {
      e.preventDefault()
    }
  },
  { passive: false }
)

let lastTouchEndTime = 0
document.addEventListener(
  'touchend',
  (e: TouchEvent) => {
    const now = Date.now()
    if (now - lastTouchEndTime <= 300) {
      const target = e.target as HTMLElement | null
      const interactive = target?.closest('button, a, label, input, textarea, select')
      if (!interactive) {
        e.preventDefault()
      }
    }
    lastTouchEndTime = now
  },
  { passive: false }
)

// Register offline PWA service worker when running in production / supported contexts
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
