import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const runFile = promisify(execFile)

export async function githubRepositoryUrl(cwd: string): Promise<string | null> {
  try {
    const { stdout } = await runFile('git', ['config', '--local', '--get-regexp', '^remote\\..*\\.url$'], {
      cwd,
      timeout: 5000,
      windowsHide: true,
    })
    let fallback: string | null = null
    for (const line of stdout.split(/\r?\n/)) {
      const entry = /^(\S+)\s+(.+)$/.exec(line)
      if (!entry) continue
      const [, key, remote] = entry
      const scp = /^git@github\.com:(.+)$/i.exec(remote)
      const url = URL.parse(scp ? `ssh://github.com/${scp[1]}` : remote)
      if (!url || url.hostname !== 'github.com' || !['https:', 'http:', 'ssh:', 'git:'].includes(url.protocol)) continue
      const repository = url.pathname.replace(/\/$/, '').replace(/\.git$/i, '')
      if (!/^\/[\w.-]+\/[\w.-]+$/.test(repository)) continue
      const link = `https://github.com${repository}`
      if (key === 'remote.origin.url') return link
      fallback ??= link
    }
    return fallback
  } catch {
    return null
  }
}
