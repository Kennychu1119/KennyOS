export type PrismPoint = readonly [number, number]

export const prismOutline = [
  [26, 5], [12, 4], [4, 11], [4, 23], [12, 29], [26, 27],
  [26, 21], [14, 23], [10, 20], [10, 14], [15, 10], [26, 11],
] as const satisfies readonly PrismPoint[]

export const prismUpper = [[4, 11], [12, 4], [26, 5], [26, 11], [15, 10], [10, 14]] as const
export const prismLower = [[4, 23], [12, 29], [26, 27], [26, 21], [14, 23], [10, 20]] as const

export const prismPath = `M${prismOutline.map(point => point.join(' ')).join('L')}Z`
