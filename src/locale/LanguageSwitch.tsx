import { useLocale } from './context'
import './language.css'

export function LanguageSwitch() {
  const { language, setLanguage, t } = useLocale()
  const target = language === 'en' ? 'zh-CN' : 'en'
  const label = t('Switch to Simplified Chinese', '切换为英文')
  return <button type="button" className="language-switch" aria-label={label} title={label} onClick={() => setLanguage(target)}>
    <span lang={target}>{target === 'en' ? 'EN' : '中文'}</span>
  </button>
}
