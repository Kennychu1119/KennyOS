import { mkdir, writeFile } from 'node:fs/promises'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { createPrismModel } from '../src/studio/prismModel.ts'

// The exporter uses the browser FileReader API to assemble its binary GLB.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(result => {
      this.result = result
      this.onloadend()
    })
  }
}

const assets = new URL('../public/studio-assets/', import.meta.url)
await mkdir(assets, { recursive: true })
const glb = await new GLTFExporter().parseAsync(createPrismModel(), { binary: true })
await writeFile(new URL('c-prism.glb', assets), new Uint8Array(glb))
process.stdout.write(`c-prism.glb · ${glb.byteLength} bytes\n`)
