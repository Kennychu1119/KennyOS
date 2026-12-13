type Legend = readonly [code: string, label: string, width?: number, second?: string]
type Key = { code: string; label: string; second?: string; x: number; z: number; width: number; depth: number }

const letters = (line: string): Legend[] => [...line].map(letter => ['Key' + letter, letter])
const numbers = '1234567890'
const shifted = '!@#$%^&*()'
const numpadX = 15.22
const numpadUnit = .85
export const keyboardWidth = numpadX + 4 * numpadUnit
export const keyboardDepth = 6.75

export function keyboardLayout() {
  const keys: Key[] = []
  function row(index: number, legends: readonly Legend[], start = 0, unit = 1) {
    let x = start
    const z = index === 0 ? .41 : index + .26
    for (const [code, label, units = 1, second] of legends) {
      const width = units * unit
      keys.push({ code, label, second, x: x + width / 2, z, width, depth: index === 0 ? .76 : 1 })
      x += width
    }
  }

  const functions: Legend[] = [
    ['Escape', 'Esc'],
    ...Array.from({ length: 12 }, (_, i): Legend => ['F' + (i + 1), 'F' + (i + 1)]),
    ['Insert', 'Ins'], ['PrintScreen', 'PrtSc'], ['Delete', 'Del'],
    ['Home', 'Home'], ['End', 'End'], ['PageUp', 'PgUp'], ['PageDown', 'PgDn'],
  ]
  row(0, functions, 0, keyboardWidth / functions.length)
  row(1, [
    ['Backquote', '~', 1, '`'],
    ...Array.from(numbers, (key, i): Legend => ['Digit' + key, shifted[i], 1, key]),
    ['Minus', '_', 1, '-'], ['Equal', '+', 1, '='], ['Backspace', 'Backspace', 2],
  ])
  row(2, [
    ['Tab', 'Tab', 1.5], ...letters('QWERTYUIOP'),
    ['BracketLeft', '{', 1, '['], ['BracketRight', '}', 1, ']'], ['Backslash', '|', 1.5, '\\'],
  ])
  row(3, [
    ['CapsLock', 'Caps Lock', 1.75], ...letters('ASDFGHJKL'),
    ['Semicolon', ':', 1, ';'], ['Quote', '"', 1, "'"], ['Enter', 'Enter', 2.25],
  ])
  row(4, [
    ['ShiftLeft', 'Shift', 2.25], ...letters('ZXCVBNM'),
    ['Comma', '<', 1, ','], ['Period', '>', 1, '.'], ['Slash', '?', 1, '/'], ['ShiftRight', 'Shift', 2.75],
  ])
  row(5, [
    ['ControlLeft', 'Ctrl', 1.15], ['Fn', 'Fn', 1.05], ['MetaLeft', 'Super', 1.15], ['AltLeft', 'Alt', 1.15],
    ['Space', '', 5.65], ['AltRight', 'Alt', 1.1], ['ContextMenu', 'Menu', 1.05],
  ])
  row(5, [['ArrowUp', '↑']], 13.2, .9)
  row(6, [['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']], 12.3, .9)

  row(1, [['NumLock', 'Num', 1, 'Lock'], ['NumpadDivide', '/'], ['NumpadMultiply', '*'], ['NumpadSubtract', '−']], numpadX, numpadUnit)
  row(2, [['Numpad7', '7', 1, 'Home'], ['Numpad8', '8', 1, '↑'], ['Numpad9', '9', 1, 'PgUp']], numpadX, numpadUnit)
  row(3, [['Numpad4', '4', 1, '←'], ['Numpad5', '5'], ['Numpad6', '6', 1, '→']], numpadX, numpadUnit)
  row(4, [['Numpad1', '1', 1, 'End'], ['Numpad2', '2', 1, '↓'], ['Numpad3', '3', 1, 'PgDn']], numpadX, numpadUnit)
  row(5, [['Numpad0', '0', 2, 'Ins'], ['NumpadDecimal', '.', 1, 'Del']], numpadX, numpadUnit)
  for (const [code, label, z] of [['NumpadAdd', '+', 2.76], ['NumpadEnter', 'Enter', 4.76]] as const) {
    keys.push({ code, label, x: numpadX + 3.5 * numpadUnit, z, width: numpadUnit, depth: 2 })
  }
  return keys
}
