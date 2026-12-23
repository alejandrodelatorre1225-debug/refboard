import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// builds sw.js with the list of files to save for offline use
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      // skip .woff, since every phone we support uses .woff2
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.woff') && !f.endsWith('.html'))
      const files = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-icon.png', ...built]

      // file names change when the code does, so the version does too
      const page = readFileSync('index.html', 'utf8')
      const version = createHash('sha256').update(files.join() + page).digest('hex').slice(0, 8)

      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// relative paths, so it works under any GitHub Pages repo name
export default defineConfig({ base: './', plugins: [react(), offline()] })
