export const OPEN_PALETTE_EVENT = 'fileora:open-palette'

export function openToolPalette() {
  window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))
}
