import { apps, desktopContent } from '../desktop/registry'
import type { AppId } from '../desktop/registry'
import { atlasNodes, studioObjects } from '../studio/interactionTypes'
import type { AtlasNode, ObjectId } from '../studio/interactionTypes'
import { translate } from './context'
import type { Language } from './context'

const appLabels: Record<AppId, string> = {
  intelligence: 'KennyOS Intelligence',
  skyrift: 'SKYRIFT',
  showcase: '作品集', about: '关于', pitwall: 'PITWALL', atlas: 'Atlas Research',
  lab: '实验台', files: '文件', terminal: '终端', github: 'GitHub', contact: '联系', settings: '设置',
}
export function appName(id: AppId, language: Language) {
  return translate(language, apps[id].name, appLabels[id])
}
export function desktopAbout(language: Language) {
  return translate(language, desktopContent.about, '我的个人数字工作台，用来收纳项目作品、交互实验与工程手记。')
}

const objects: Record<ObjectId, string> = {
  skyrift: 'SKYRIFT',
  github: '开源主页',
  monitor: '主显示器', pitwall: 'PITWALL', prism: 'C-PRISM', atlas: 'Atlas Research',
  lamp: '台灯', keyboard: '机械键盘', window: '全景落地窗', artwork: '墙面照片', gallery: '开发留影',
}
export function objectName(id: ObjectId, language: Language) {
  return translate(language, studioObjects[id], objects[id])
}

const nodes: Record<AtlasNode, { name: string; text: string }> = {
  question: { name: '核心问题', text: '如何降低太阳能赛车在整场比赛中的能耗？' },
  evidence: { name: '依据', text: '对比空气阻力、滚动阻力与电功率消耗的实测数据。' },
  connections: { name: '关联', text: '梳理巡航车速、气动设定与能量策略之间的耦合关系。' },
  notes: { name: '来源摘录', text: '示例摘录记录了测试工况、实测读数及其不确定度范围。' },
  synthesis: { name: '综合推论', text: '示例假设：适当降低巡航速度，往往比微调气动套件更节省总能耗。' },
}
export function atlasNode(id: AtlasNode, language: Language) {
  return language === 'zh-CN' ? nodes[id] : atlasNodes[id]
}

export const appearanceNames = { system: '跟随系统', light: '浅色', dark: '深色' } as const
export const lightingNames = { day: '日间', night: '夜间' } as const
