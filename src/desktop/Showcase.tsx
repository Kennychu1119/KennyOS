import { useLocale } from '../locale/context'
import { site } from '../site'
import { desktopAbout } from '../locale/labels'
import { projectNotesZh } from './content.zh'
import { Mark } from '../identity/Mark'
import { projectNotes } from './content'
import { ModdingCaseStudy } from './ModdingCaseStudy'
import { apps, desktopContent } from './registry'
import type { AppId } from './registry'

const showcaseTabs = ['Overview', 'Projects', 'Modding', 'Engineering', 'About', 'Contact'] as const
const tabNames = { Modding: '模组开发', Overview: '概览', Projects: '项目', Engineering: '工程手记', About: '关于', Contact: '联系' } as const
export type ShowcaseTab = typeof showcaseTabs[number]

export function Showcase({ section, select, open }: { section: ShowcaseTab; select: (value: ShowcaseTab) => void; open: (id: AppId) => void }) {
  const { language, t } = useLocale()
  const notes = language === 'zh-CN' ? projectNotesZh : projectNotes
  const { contact, github } = desktopContent.links
  return <article className="showcase-app">
    <nav aria-label={t("Showcase sections", "作品展示导航")}>{showcaseTabs.map(tab => <button key={tab} type="button" aria-current={tab === section ? 'page' : undefined} onClick={() => select(tab)}>{t(tab, tabNames[tab])}</button>)}</nav>
    <div className="showcase-page">
      {section === 'Modding' && <ModdingCaseStudy />}
      {section === 'Overview' && <>
        <div className="showcase-identity"><Mark /><span>C-PRISM / FUSION</span></div>
        <h3>{t("Kenny’s digital studio", "Kenny 的数字工作室")}</h3><p>{desktopAbout(language)}</p>
        <button type="button" className="os-secondary" onClick={() => select('Projects')}>{t("View projects", "浏览项目")}</button>
      </>}
      {section === 'Projects' && <><h3>{t("Projects", "项目")}</h3><ul>
        {(['pitwall', 'atlas'] as const).map(id => <li key={id}><div><strong>{apps[id].name}</strong><p>{notes[id].body}</p></div>
          <div className="workbench-actions"><button type="button" className="os-secondary" onClick={() => open(id)}>{t('Open ' + apps[id].name, '打开 ' + apps[id].name)}</button>
          <a className="os-secondary" href={desktopContent.links[id]} target="_blank" rel="noopener noreferrer">{t("Visit site ↗", "访问网站 ↗")}</a></div></li>)}
        <li><div><strong>KennyOS</strong><p>{t("I built a virtual studio where you can pick up an object or sit down at the monitor to explore my projects.", "我搭建了一间可交互的虚拟工作室：你可以走近端详桌上的摆件，也能坐到显示器前翻看我的项目与笔记。")}</p></div>
          <button type="button" className="os-secondary" onClick={() => open('about')}>{t("About KennyOS", "关于 KennyOS")}</button></li>
        <li><div><strong>SKYRIFT</strong><p>{t(site.skyrift.en, site.skyrift.zh)}</p></div>
          <div className="workbench-actions">
            <button type="button" className="os-secondary" onClick={() => open('skyrift')}>{t('Play on KennyOS', '在 KennyOS 中游玩')}</button>
            <a className="os-secondary" href={site.skyrift.url} target="_blank" rel="noopener noreferrer">{t('Open standalone ↗', '打开独立版 ↗')}</a>
            <small>{t('Mouse + keyboard', '需使用键盘和鼠标')}</small>
          </div>
        </li>
      </ul></>}
      {section === 'Engineering' && <><h3>{t("Engineering", "工程手记")}</h3><p>{t("My engineering notes cover the PITWALL race model, Atlas Research’s search and graph pipeline, and the virtual monitor and sculpture in KennyOS.", "工程手记整理了 PITWALL 的赛道仿真与策略推演、Atlas Research 的检索与图谱管线，以及 KennyOS 虚拟显示器和雕塑的实现细节。")}</p>
        <button type="button" className="os-secondary" onClick={() => open('files')}>{t("Browse engineering notes", "阅读工程手记")}</button></>}
      {section === 'About' && <><h3>{t("About Kenny", "关于 Kenny")}</h3><p>{t("Kenny built this digital studio to host software projects, interactive experiments and engineering notes.", "我是 Kenny，这间数字工作室用来存放我的软件项目、交互实验与工程手记。")}</p></>}
      {section === 'Contact' && <><h3>{t("Contact", "联系")}</h3><div className="workbench-actions"><a className="os-secondary" href={contact}>{contact.slice(7)}</a><a className="os-secondary" href={github} target="_blank" rel="noopener noreferrer">GitHub ↗</a></div></>}
    </div>
  </article>
}
