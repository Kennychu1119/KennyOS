// Optional companion module for the independent SKYRIFT source project.
// Keep this with the game source and include it in future releases.
// It does not change standalone gameplay or assume the parent is trusted.
export function createKennyOSHost({ onActiveChange, onLanguageChange } = {}, win = window, doc = document) {
  const channel = 'kennyos:skyrift'
  const allowed = new Set(['https://kennyos.com', 'https://www.kennyos.com'])
  const embedded = win.parent !== win && new URLSearchParams(win.location.search).get('embedded') === '1'
  let active = !embedded
  let parentOrigin = null
  let boot = 'loading'

  function emit(type, extra = {}) {
    if (embedded && parentOrigin) win.parent.postMessage({ channel, type, ...extra }, parentOrigin)
  }

  function message(event) {
    if (!embedded || event.source !== win.parent || !allowed.has(event.origin)) return
    const data = event.data
    if (!data || data.channel !== channel || data.type !== 'state') return
    parentOrigin = event.origin
    if (typeof data.active === 'boolean' && data.active !== active) {
      active = data.active
      onActiveChange?.(active)
      if (!active && doc.pointerLockElement) doc.exitPointerLock()
    }
    if (data.language === 'en' || data.language === 'zh-CN') onLanguageChange?.(data.language)
    if (boot !== 'loading') emit(boot)
  }

  if (embedded) win.addEventListener('message', message)
  return {
    embedded,
    get active() { return active },
    ready() { boot = 'ready'; emit(boot) },
    error() { boot = 'error'; emit(boot) },
    exit() { if (doc.pointerLockElement) doc.exitPointerLock(); emit('exit') },
    language(language) { if (language === 'en' || language === 'zh-CN') emit('language', { language }) },
    dispose() { if (embedded) win.removeEventListener('message', message) },
  }
}
