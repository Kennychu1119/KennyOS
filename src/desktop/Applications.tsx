import { Intelligence } from '../intelligence/Intelligence'
import { useLocale } from '../locale/context'
import { appName, desktopAbout } from '../locale/labels'
import { site } from '../site'
import { Mark } from '../identity/Mark'
import { Icon } from './Icons'
import { Files, Lab, Project } from './Portfolio'
import { Showcase } from './Showcase'
import { SkyriftGame } from './SkyriftGame'
import type { AppViews, ChangeView } from './views'
import type { PowerAction } from './power'
import { Terminal } from './Terminal'
import type { TerminalEntry } from './Terminal'
import { PreferencesPanel } from './Preferences'
import type { PreferenceProps } from './Preferences'
import { appLink, apps, desktopContent } from './registry'
import type { AppId } from './registry'

export function ApplicationBody({ id, gameActive, closeGame, controls, open, terminalEntries, setTerminalEntries, replayStartup, systemAction, leave, views, changeView }: {
  id: AppId; gameActive: boolean; closeGame: () => void; controls: PreferenceProps; open: (id: AppId) => void
  replayStartup: () => void
  systemAction: (action: PowerAction) => void; leave?: () => void
  views: AppViews; changeView: ChangeView
  terminalEntries: TerminalEntry[]; setTerminalEntries: (entries: TerminalEntry[]) => void
}) {
  const { language, t } = useLocale()
  if (id === 'skyrift') return <SkyriftGame active={gameActive} close={closeGame} />
  if (id === 'intelligence') return <Intelligence />
  if (id === 'showcase') return <Showcase open={open} section={views.showcase} select={section => changeView('showcase', section)} />
  if (id === 'pitwall' || id === 'atlas') return <Project id={id} open={open} views={views} changeView={changeView} />
  if (id === 'files') return <Files selected={views.file} select={file => changeView('file', file)} />
  if (id === 'lab') return <Lab open={open} />
  if (id === 'terminal') return <Terminal entries={terminalEntries} setEntries={setTerminalEntries} controls={{ open, systemAction, leave, changePreferences: controls.changePreferences, changeLighting: controls.changeLighting }} />
  const item = apps[id]
  if (item.kind === 'settings') return (
    <article className="os-settings">
      <PreferencesPanel {...controls} />
      <button className="os-secondary os-replay" type="button" onClick={replayStartup}>{t("Replay Startup", "重播启动动画")}</button>
    </article>
  )
  if (item.kind === 'about') return (
    <article className="os-about">
      <div className="os-about-art"><Mark /></div>
      <div>
        <p className="os-kicker">C-PRISM / FUSION</p>
        <h3 id="about-title">{site.name}</h3>
        <p>{t(site.tagline, '交互式数字工作室')}</p>
        <p>{desktopAbout(language)}</p>
        <dl><div><dt>{t("Created by", "作者")}</dt><dd>{desktopContent.owner}</dd></div><div><dt>{t("Release", "版本")}</dt><dd>{site.version}</dd></div></dl>
      </div>
    </article>
  )

  const href = appLink(id)
  return (
    <article className="os-preview">
      <span className="os-preview-icon"><Icon name={id} /></span>
      <p className="os-kicker">{t(item.category, id === 'contact' ? '联系方式' : '代码与仓库')}</p>
      <h3>{appName(id, language)}</h3>
      <p>{t(item.description, id === 'contact' ? '对我的项目感兴趣？欢迎来信交流。' : '在 GitHub 上查看我的开源项目与代码仓库。')}</p>
      <div className="workbench-actions">
        {href ? <a className="os-secondary" href={href} target={href.startsWith('https:') ? '_blank' : undefined} rel="noopener noreferrer">{id === 'contact' ? t('Email ', '发送邮件至 ') + site.links.contact.slice(7) : t('Open ', '访问 ') + item.name + ' ↗'}</a>
          : null}
        <button type="button" className="os-secondary" onClick={() => open('files')}>{t("Browse workspace files", "浏览工程档案")}</button>
      </div>
    </article>
  )
}
