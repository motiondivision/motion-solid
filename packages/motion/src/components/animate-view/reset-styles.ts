import { isServer } from '@solidjs/web'

let hasInsertedTransitionResetStyle = false

/**
 * Force all view transition pseudo-elements to linear timing so Motion
 * transitions fully control the easing via `updateTiming`.
 */
export function injectViewTransitionResetStyles(nonce?: string): void {
  if (hasInsertedTransitionResetStyle || isServer || typeof document === 'undefined')
    return
  hasInsertedTransitionResetStyle = true

  const style = document.createElement('style')
  if (nonce)
    style.nonce = nonce
  style.textContent = `
    ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
        animation-timing-function: linear !important;
    }
    `
  document.head.appendChild(style)
}
