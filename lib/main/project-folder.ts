import { promises as filesystem } from 'original-fs'
import { join } from 'node:path'

// Electron's patched fs treats .asar files as directories and caches open archive
// handles. Inspect physical files so size scans cannot lock projects against trashing.
const { lstat, opendir } = filesystem

async function directorySize(path: string): Promise<number> {
  let bytes = 0
  const directory = await opendir(path)
  for await (const entry of directory) {
    const child = join(path, entry.name)
    const info = await lstat(child)
    if (info.isSymbolicLink()) continue
    if (info.isDirectory()) bytes += await directorySize(child)
    else if (info.isFile()) bytes += info.size
  }
  return bytes
}

export async function folderDetails(path: string) {
  let folderCreatedAt: string | null = null
  let sizeBytes: number | null = null
  try {
    const info = await lstat(path)
    if (info.isDirectory() && !info.isSymbolicLink()) {
      folderCreatedAt = info.birthtimeMs > 0 ? info.birthtime.toISOString() : null
      sizeBytes = await directorySize(path)
    }
  } catch {
    // Missing or unreadable folders remain visible with unavailable metadata.
  }
  return { folderCreatedAt, sizeBytes }
}
