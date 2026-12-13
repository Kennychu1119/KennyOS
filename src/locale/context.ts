import { createContext, useContext } from 'react'

export type Language = 'en' | 'zh-CN'
export const languageKey = 'kennyos.language'

export function translate(language: Language, en: string, zh: string) {
  return language === 'zh-CN' ? zh : en
}

export const LocaleContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
  t: (en: string, zh: string) => string
} | null>(null)

export function useLocale() {
  const locale = useContext(LocaleContext)
  if (!locale) throw new Error('LocaleProvider is required')
  return locale
}
