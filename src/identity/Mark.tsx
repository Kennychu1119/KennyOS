import { prismPath } from './prism'

export function Mark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d={prismPath} fill="currentColor" />
    </svg>
  )
}
