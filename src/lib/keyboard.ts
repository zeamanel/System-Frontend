/**
 * The Latin letter of a key press for a shortcut, whatever keyboard layout is
 * on: with an Amharic layout, Ctrl+P arrives as Ctrl+"ፕ" on the same key.
 */
export function shortcutLetter(event: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const key = event.key.toLowerCase()
  if (/^[\x20-\x7e]$/.test(key)) return key
  return /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : key
}

/** Ctrl (or Cmd) and one letter, with no other modifier. */
export function isShortcut(event: KeyboardEvent, letter: string): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && shortcutLetter(event) === letter
}

/** A dialog is open over the page: its own controls come first. */
export const dialogOpen = (): boolean => document.querySelector('dialog[open]') !== null
