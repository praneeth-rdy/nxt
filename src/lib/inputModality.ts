// Tracks whether the person is using a pointer or the keyboard, so focus rings
// (and focus restoration after a sheet closes) only show up for keyboard use.
let keyboard = false

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (keyboard = false), true)
  window.addEventListener(
    'keydown',
    (e) => {
      // Escape and shortcut letters close/open things; only real navigation keys count as keyboard use.
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) keyboard = true
    },
    true,
  )
}

export const usingKeyboard = () => keyboard
