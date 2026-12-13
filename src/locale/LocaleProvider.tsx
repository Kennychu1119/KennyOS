import { useLayoutEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { site } from '../site'
import { languageKey, LocaleContext, translate } from './context'
import type { Language } from './context'

function readLanguage(): Language {
  try {
    return localStorage.getItem(languageKey) === 'zh-CN' ? 'zh-CN' : 'en'
  } catch {
    return 'en'
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(readLanguage)
  const value = useMemo(() => ({
    language, setLanguage, t: (en: string, zh: string) => translate(language, en, zh),
  }), [language])

  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.title = site.name + ' — ' + translate(language, site.tagline, '交互式数字工作室')
    try {
      localStorage.setItem(languageKey, language)
    } catch { /* Language is still available for this session. */ }
  }, [language])

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
