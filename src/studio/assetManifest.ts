export type StudioAsset = { file: string; maxBytes: number; enabled: boolean }

export const studioAssets = {
  prism: { file: 'c-prism.glb', maxBytes: 256_000, enabled: true },
  walnutColor: { file: 'walnut-color.jpg', maxBytes: 300_000, enabled: true },
  walnutRoughness: { file: 'walnut-roughness.jpg', maxBytes: 200_000, enabled: true },
  walnutNormal: { file: 'walnut-normal.png', maxBytes: 600_000, enabled: true },
  walnutAO: { file: 'walnut-ao.jpg', maxBytes: 400_000, enabled: false },
  dayHDR: { file: 'day.hdr', maxBytes: 1_500_000, enabled: false },
  nightHDR: { file: 'night.hdr', maxBytes: 1_500_000, enabled: false },
} satisfies Record<string, StudioAsset>
