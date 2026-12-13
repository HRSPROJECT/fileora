import { zipSync, strToU8 } from 'fflate'

export type ZipEntry = { name: string; blob: Blob }

const uniqueName = (name: string, used: Set<string>) => {
  if (!used.has(name)) { used.add(name); return name }
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  let index = 2
  let candidate = `${base}-${index}${ext}`
  while (used.has(candidate)) { index += 1; candidate = `${base}-${index}${ext}` }
  used.add(candidate)
  return candidate
}

export const zipFiles = async (entries: ZipEntry[]): Promise<Blob> => {
  const used = new Set<string>()
  const files: Record<string, Uint8Array> = {}
  for (const entry of entries) {
    files[uniqueName(entry.name, used)] = new Uint8Array(await entry.blob.arrayBuffer())
  }
  const zipped = zipSync(files, { level: 6 })
  return new Blob([zipped], { type: 'application/zip' })
}

export const downloadZip = async (entries: ZipEntry[], filename = 'fileora-output.zip') => {
  const blob = await zipFiles(entries)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
  return blob
}
