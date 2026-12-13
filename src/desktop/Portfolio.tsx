import { useLocale } from '../locale/context'
import { atlasNode } from '../locale/labels'
import { notesZh, projectNotesZh } from './content.zh'
import { library, projectNotes } from './content'
import type { NoteSection } from './content'
import { Icon } from './Icons'
import { apps, desktopContent } from './registry'
import type { AppId } from './registry'
import type { AppViews, ChangeView } from './views'

const strategies = {
  'Early stop': ['Take fresh tires now', 'Trade pit-lane time for an earlier run on fresh rubber. Clear air makes this useful, while getting stuck in traffic can erase the gain.'],
  'Extend stint': ['Stay out for track position', 'Keep your position for now and leave room to react to traffic. This depends on the current tires holding enough pace.'],
  'Protect tires': ['Run a managed pace', 'Give up some immediate pace to preserve the current tires. This keeps more options open later in the stint.'],
} as const

const strategiesZh = {
  'Early stop': ['提前进站', '立即进站换新胎', '用进站时间换取新胎的速度优势。出站后若前方净空可有效拉开节奏，若陷入慢车车阵则收益可能被抵消。'],
  'Extend stint': ['延迟进站', '留场守住赛道位置', '暂不进站以守住当前顺位，继续观察车流走势；前提是现有轮胎仍能维持足够配速。'],
  'Protect tires': ['保护轮胎', '放缓配速保胎', '主动让渡部分当下圈速以减缓轮胎衰减，为后半程策略保留更多主动权。'],
} as const

const research = ['question', 'evidence', 'connections', 'notes', 'synthesis'] as const

export function Project({ id, open, views, changeView }: { id: 'pitwall' | 'atlas'; open: (id: AppId) => void; views: AppViews; changeView: ChangeView }) {
  const { language, t } = useLocale()
  const project = language === 'zh-CN' ? projectNotesZh[id] : projectNotes[id]
  const { strategy, branch } = views
  const href = desktopContent.links[id]
  return (
    <article className="workbench project-app" data-project={id}>
      <header className="workbench-hero">
        <div><p className="os-kicker">{apps[id].name}</p><h3>{id === 'pitwall' ? t("Race strategy simulator", "赛事策略模拟器") : t("Evidence-aware research workspace", "可溯源的研究图谱工作区")}</h3><p>{project.summary}</p></div>
        <span className="workbench-symbol app-glyph" data-icon={id}><Icon name={id} /></span>
      </header>
      <section className="workbench-demo" aria-label={id === 'pitwall' ? t("Strategy example", "策略示例") : t("Research map example", "研究图谱示例")}>
        <header><h4>{id === 'pitwall' ? t("Compare a pit call", "推演进站策略") : t("Explore a research branch", "探索研究分支")}</h4><span>{t("Local guided example", "本地交互示例")}</span></header>
        {id === 'pitwall' ? (
          <>
            <div className="workbench-options" role="group" aria-label={t("Pit strategy", "进站策略")}>
              {(Object.keys(strategies) as (keyof typeof strategies)[]).map(value => (
                <button key={value} type="button" aria-pressed={strategy === value} onClick={() => changeView('strategy', value)}>{t(value, strategiesZh[value][0])}</button>
              ))}
            </div>
            <dl className="strategy-readout"><div><dt>{t("Tire plan", "换胎方案")}</dt><dd>{strategy === 'Early stop' ? t("Fresh set", "换新胎") : t("Current set", "沿用当前轮胎")}</dd></div><div><dt>{t("Pit call", "进站指令")}</dt><dd>{strategy === 'Early stop' ? t("Box now", "立即进站") : t("Stay on track", "继续留场")}</dd></div></dl>
            <div aria-live="polite" className="workbench-result"><strong>{t(strategies[strategy][0], strategiesZh[strategy][1])}</strong><p>{t(strategies[strategy][1], strategiesZh[strategy][2])}</p></div>
          </>
        ) : (
          <>
            <div className="workbench-options atlas-graph" role="group" aria-label={t("Research branch", "研究分支")}>
              {research.filter(value => value === 'notes' ? views.sourceBranch : value === 'synthesis' ? views.synthesisBranch : true).map(value => (
                <button key={value} type="button" data-node={value} aria-pressed={branch === value} onClick={() => changeView('branch', value)}>{atlasNode(value, language).name}</button>
              ))}
            </div>
            <div aria-live="polite" className="workbench-result atlas-detail"><p className="os-kicker">{t("Selected node", "当前节点")}</p><strong>{atlasNode(branch, language).name}</strong><p>{atlasNode(branch, language).text}</p></div>
            <div className="workbench-actions atlas-tools">
              <button type="button" className="os-secondary" aria-expanded={views.sourceBranch} onClick={() => {
                if (views.sourceBranch && branch === 'notes') changeView('branch', 'evidence')
                changeView('sourceBranch', !views.sourceBranch)
              }}>{t("Evidence notes", "依据摘录")}</button>
              <button type="button" className="os-secondary" aria-expanded={views.synthesisBranch} onClick={() => {
                if (views.synthesisBranch && branch === 'synthesis') changeView('branch', 'connections')
                changeView('synthesisBranch', !views.synthesisBranch)
              }}>{t("Synthesis branch", "综合分支")}</button>
              <button type="button" className="os-secondary" onClick={() => {
                changeView('branch', 'question'); changeView('sourceBranch', false); changeView('synthesisBranch', false)
              }}>{t("Reset map", "重置图谱")}</button>
            </div>
          </>
        )}
      </section>
      <dl className="workbench-details">{project.details.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
      <footer className="workbench-actions">
        <button className="os-secondary" type="button" onClick={() => {
          changeView('file', id)
          open('files')
        }}>{t("Read engineering notes", "阅读工程手记")}</button>
        <a className="os-secondary" href={href} target="_blank" rel="noopener noreferrer">{t('Open ' + apps[id].name, '访问 ' + apps[id].name)} ↗</a>

      </footer>
    </article>
  )
}

export function Files({ selected, select }: { selected: AppViews['file']; select: (file: AppViews['file']) => void }) {
  const { language, t } = useLocale()
  const file = library.find(item => item.id === selected) ?? library[0]
  const note = language === 'zh-CN' ? notesZh[file.id] : file
  const sections: readonly NoteSection[] = note.sections
  const groupLabel = (group: typeof file.group) => group === 'Projects' ? t(group, '项目') : t(group, '工作室')
  const author = t('By ' + desktopContent.owner, '作者 ' + desktopContent.owner)

  function download() {
    const blocks = sections.map(({ heading, text, items }) => [heading, text,
      ...(items ?? []).map(([label, description]) => '• ' + label + ' — ' + description),
    ].join('\n'))
    const transcript = [note.title + '\n' + author, ...blocks].join('\n\n') + '\n'
    const url = URL.createObjectURL(new Blob([transcript], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = file.filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="workbench file-browser">
      <nav aria-label={t("Workspace files", "工作区文件")}>
        {(['Projects', 'Studio'] as const).map(group => <div key={group}>
          <p className="os-kicker archive-group"><Icon name="files" />{groupLabel(group)}</p>
          {library.filter(item => item.group === group).map(item => (
            <button key={item.id} type="button" aria-pressed={item.id === selected} onClick={() => select(item.id)}><Icon name="document" />{t(item.title, notesZh[item.id].title)}</button>
          ))}
        </div>)}
      </nav>
      <article className="file-reading" aria-label={t("File preview", "文件预览")}>
        <nav className="file-path" aria-label={t("Archive path", "档案路径")}>{t("Archive", "档案库")} / {groupLabel(file.group)} / {file.filename}</nav>
        <header>
          <p className="os-kicker">{t("Development notes", "工程手记")}</p>
          <h3>{note.title}</h3>
          <div className="file-reading-meta">
            <span>{author}</span>
            <button className="os-secondary" type="button" onClick={download}>{t("Download text", "导出文本")}</button>
          </div>
        </header>
        {sections.map(({ heading, text, items }) => (
          <section className="file-reading-section" key={heading}>
            <h4>{heading}</h4>
            <p>{text}</p>
            {items && <dl className="file-reading-fields">{items.map(([label, description]) => (
              <div key={label}><dt>{label}</dt><dd>{description}</dd></div>
            ))}</dl>}
          </section>
        ))}
      </article>
    </div>
  )
}

export function Lab({ open }: { open: (id: AppId) => void }) {
  const { t } = useLocale()
  return (
    <article className="workbench lab-workspace">
      <header className="workbench-hero"><div><p className="os-kicker">{t("Lab", "实验台")}</p><h3>{t("Experiments on the workbench", "工作台上的实验项目")}</h3><p>{t("Try the models and notes behind KennyOS.", "体验 KennyOS 背后的交互模型与工程手记。")}</p></div><span className="workbench-symbol"><Icon name="lab" /></span></header>
      <ul className="lab-list">
        <li><div><strong>{t("C-PRISM materials study", "C-PRISM 材质实验")}</strong><p>{t("In the studio, select the C-PRISM sculpture to separate its parts or compare titanium and optical glass.", "在工作室中点选 C-PRISM 雕塑，可拆解结构或对比钛金属与光学玻璃质感。")}</p></div></li>
        <li><div><strong>{t("Race strategy", "赛事策略")}</strong><p>{t("Compare the trade-offs of pitting early or extending a stint.", "对比提前进站与延迟进站之间的时间取舍。")}</p></div><button type="button" className="os-secondary" onClick={() => open('pitwall')}>{t("Open PITWALL", "打开 PITWALL")}</button></li>
        <li><div><strong>{t("Research branching", "研究分支")}</strong><p>{t("Follow a sample engineering question through its evidence and related ideas.", "顺着一个工程问题，层层查看支撑依据与关联推导。")}</p></div><button type="button" className="os-secondary" onClick={() => open('atlas')}>{t("Open Atlas", "打开 Atlas")}</button></li>
      </ul>
    </article>
  )
}
