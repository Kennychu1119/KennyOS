import { translate } from '../locale/context'
import type { Language } from '../locale/context'
import { appName, appearanceNames, desktopAbout, lightingNames } from '../locale/labels'
import { site } from '../site'
import { library } from './content'
import type { PowerAction } from './power'
import { appIds, apps } from './registry'
import type { AppId } from './registry'
import type { PreferenceProps } from './Preferences'

export type TerminalControls = Pick<PreferenceProps, 'changePreferences' | 'changeLighting'> & {
  open: (id: AppId) => void
  systemAction: (action: PowerAction) => void
  leave?: () => void
}

type Reply = { text: string; act?: () => void; clear?: boolean; links?: ReadonlyArray<readonly [string, string]> }
type Command = { usage: string; run: (arg: string, controls: TerminalControls, language: Language) => Reply }

const wrongArgs = (usage: string, language: Language): Reply => ({ text: translate(language, 'Usage: ', '用法：') + usage })
const noArgs = (usage: string, run: Command['run']): Command => ({
  usage,
  run: (arg, controls, language) => arg ? wrongArgs(usage, language) : run(arg, controls, language),
})
const openIntelligence: Command['run'] = (_arg, { open }, language) => ({
  text: translate(language, 'Opening KennyOS Intelligence.', '正在打开 KennyOS Intelligence。'),
  act: () => open('intelligence'),
})

const commands = {
  intelligence: noArgs('intelligence', openIntelligence),
  ai: noArgs('ai', openIntelligence),
  help: noArgs('help', () => ({ text: commandHelp() })),
  clear: noArgs('clear', () => ({ text: '', clear: true })),
  apps: noArgs('apps', (_arg, _controls, language) => ({ text: appIds.map(id => appName(id, language)).join(' · ') })),
  projects: noArgs('projects', (_arg, _controls, language) => ({ text: translate(language, 'PITWALL · race strategy. Atlas Research · research mapping.', 'PITWALL · 赛事策略。Atlas Research · 研究图谱。') })),
  ls: {
    usage: 'ls [projects]',
    run: (arg, _controls, language) => arg && arg !== 'projects' ? wrongArgs('ls [projects]', language) : ({
      text: (arg ? library.filter(note => note.group === 'Projects') : library).map(note => note.filename).join(' · '),
    }),
  },
  whoami: noArgs('whoami', (_arg, _controls, language) => ({ text: translate(language, 'Guest session on KennyOS.', 'KennyOS 访客会话。') })),
  about: noArgs('about', (_arg, _controls, language) => ({ text: site.name + ' ' + site.version + ' · ' + translate(language, site.tagline + '. ', '交互式数字工作室。') + desktopAbout(language) })),
  links: noArgs('links', (_arg, _controls, language) => ({
    text: translate(language, 'Official destinations', '官方链接'),
    links: [[site.name, site.url], [apps.pitwall.name, site.links.pitwall], [apps.atlas.name, site.links.atlas], [apps.skyrift.name, site.skyrift.url],
      [apps.github.name, site.links.github], [site.links.contact.slice(7), site.links.contact]],
  })),
  open: {
    usage: 'open <app>',
    run: (arg, { open }, language) => {
      const id = appIds.find(id => id === arg || apps[id].name.toLowerCase() === arg || appName(id, 'zh-CN').toLowerCase() === arg)
      return id ? { text: translate(language, 'Opening ' + apps[id].name + '.', '正在打开 ' + appName(id, language) + '。'), act: () => open(id) }
        : { text: translate(language, 'App not found. Run apps to see the available names.', '未找到该应用，输入 apps 查看可用列表。') }
    },
  },
  theme: {
    usage: 'theme <light|dark|day|night>',
    run: (arg, controls, language) => {
      if (arg === 'light' || arg === 'dark') return { text: translate(language, 'Appearance: ' + arg + '.', '外观：' + appearanceNames[arg] + '。'), act: () => controls.changePreferences({ theme: arg }) }
      if (arg === 'day' || arg === 'night') return { text: translate(language, 'Studio lighting: ' + arg + '.', '工作室光照：' + lightingNames[arg] + '。'), act: () => controls.changeLighting(arg) }
      return wrongArgs('theme <light|dark|day|night>', language)
    },
  },
  studio: noArgs('studio', (_arg, { leave }, language) => leave ? { text: translate(language, 'Returning to studio.', '正在返回工作室。'), act: leave } : { text: translate(language, 'Studio is unavailable in this desktop mode.', '当前直达模式下无法返回工作室。') }),
  reboot: noArgs('reboot', (_arg, controls, language) => ({ text: translate(language, 'Restarting the KennyOS session.', '正在重启 KennyOS 会话。'), act: () => controls.systemAction('restart') })),
  sleep: noArgs('sleep', (_arg, controls, language) => ({ text: translate(language, 'Putting the virtual display to sleep.', '正在让虚拟显示器休眠。'), act: () => controls.systemAction('sleep') })),
  shutdown: noArgs('shutdown', (_arg, controls, language) => ({ text: translate(language, 'Waiting for shutdown confirmation.', '等待关机确认。'), act: () => controls.systemAction('shutdown') })),
} satisfies Record<string, Command>

function commandHelp(): string {
  return Object.values(commands).map(command => command.usage).join(' · ')
}

export function runCommand(input: string, controls: TerminalControls, language: Language = 'en'): Reply {
  const [name, ...args] = input.trim().toLowerCase().split(/\s+/)
  if (!Object.hasOwn(commands, name)) return { text: translate(language, 'Unknown command. Run help to list commands.', '未知命令，输入 help 查看支持的操作。') }
  return commands[name as keyof typeof commands].run(args.join(' '), controls, language)
}
