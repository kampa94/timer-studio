import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const regular = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#1c1814"/>
  <circle cx="198" cy="256" r="104" fill="none" stroke="#e89455" stroke-width="32"/>
  <circle cx="314" cy="256" r="104" fill="none" stroke="#7ec8c4" stroke-width="32"/>
  <circle cx="256" cy="256" r="18" fill="#f4efe6"/>
</svg>`

const maskable = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#1c1814"/>
  <circle cx="214" cy="256" r="78" fill="none" stroke="#e89455" stroke-width="26"/>
  <circle cx="298" cy="256" r="78" fill="none" stroke="#7ec8c4" stroke-width="26"/>
  <circle cx="256" cy="256" r="14" fill="#f4efe6"/>
</svg>`

await mkdir('public/icons', { recursive: true })
await sharp(Buffer.from(regular)).resize(192, 192).png().toFile('public/icons/icon-192.png')
await sharp(Buffer.from(regular)).resize(512, 512).png().toFile('public/icons/icon-512.png')
await sharp(Buffer.from(regular)).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png')
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile('public/icons/icon-512-maskable.png')
