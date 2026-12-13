import { apps, desktopContent } from '../desktop/registry'
import type { AppId } from '../desktop/registry'
import { atlasNodes, studioObjects } from '../studio/interactionTypes'
import type { AtlasNode, ObjectId } from '../studio/interactionTypes'
import { translate } from './context'
import type { Language } from './context'

const appLabels: Record<AppId, string> = {
  intelligence: 'KennyOS Intelligence',
  showcase: '作品展示', about: '关于', pitwall: 'PITWALL', atlas: 'Atlas Research',
  lab: '实验室', files: '文件', terminal: '终端', github: 'GitHub', contact: '联系', settings: '设置',
}
export function appName(id: AppId, language: Language) {
  return translate(language, apps[id].name, appLabels[id])
}
export function desktopAbout(language: Language) {
  return translate(language, desktopContent.about, '我的个人工作站，用来展示项目、做实验，也收着一些还在做的东西。')
}

const objects: Record<ObjectId, string> = {
  github: '开源项目',
  monitor: '显示器', pitwall: 'PITWALL', prism: 'C-PRISM', atlas: 'Atlas Research',
  lamp: '台灯', keyboard: '键盘', window: '全景窗', artwork: '墙上照片', gallery: '开发照片',
}
export function objectName(id: ObjectId, language: Language) {
  return translate(language, studioObjects[id], objects[id])
}

const nodes: Record<AtlasNode, { name: string; text: string }> = {
  question: { name: '研究问题', text: '怎样减少太阳能赛车在一场比赛中的能耗？' },
  evidence: { name: '证据', text: '比较关于风阻、滚动阻力和功耗的观测。' },
  connections: { name: '关联', text: '梳理车速、空气动力学设定和策略如何相互影响。' },
  notes: { name: '来源笔记', text: '示例笔记记录测试条件、测量结果以及不确定性。' },
  synthesis: { name: '综合判断', text: '示例假设：适当降低巡航速度，可能比小幅调整赛车设定更省能。' },
}
export function atlasNode(id: AtlasNode, language: Language) {
  return language === 'zh-CN' ? nodes[id] : atlasNodes[id]
}

export const appearanceNames = { system: '跟随系统', light: '浅色', dark: '深色' } as const
export const lightingNames = { day: '白天', night: '夜晚' } as const
