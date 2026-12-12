import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const svg = await readFile(join(root, 'public/favicon.svg'))
const icons = join(root, 'public/icons')

await mkdir(icons, { recursive: true })

async function render(size, name) {
  await sharp(svg).resize(size, size).png().toFile(join(icons, name))
}

await render(192, 'icon-192.png')
await render(512, 'icon-512.png')
await render(180, 'apple-touch-icon.png')
// The clock already sits inside the maskable safe zone, so the same artwork is used.
await render(512, 'icon-512-maskable.png')

const faviconPng = await sharp(svg).resize(32, 32).png().toBuffer()
await writeFile(join(root, 'public/favicon.ico'), pngToIco(faviconPng))

function pngToIco(png) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  const entry = Buffer.alloc(16)
  entry.writeUInt8(32, 0)
  entry.writeUInt8(32, 1)
  entry.writeUInt8(0, 2)
  entry.writeUInt8(0, 3)
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(png.length, 8)
  entry.writeUInt32LE(22, 12)
  return Buffer.concat([header, entry, png])
}
