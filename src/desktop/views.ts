import type { AtlasNode } from '../studio/interactionTypes'
import type { library } from './content'
import type { ShowcaseTab } from './Showcase'

export type AppViews = {
  strategy: 'Early stop' | 'Extend stint' | 'Protect tires'
  branch: AtlasNode
  sourceBranch: boolean
  synthesisBranch: boolean
  file: (typeof library)[number]['id']
  showcase: ShowcaseTab
}
export type ChangeView = <K extends keyof AppViews>(key: K, value: AppViews[K]) => void
export const initialViews: AppViews = { strategy: 'Early stop', branch: 'question', sourceBranch: false, synthesisBranch: false, file: 'pitwall', showcase: 'Overview' }
