import { userInfo } from 'node:os'
import { execFile } from 'node:child_process'
import { readlink } from 'node:fs/promises'
import { promisify } from 'node:util'

const execute = promisify(execFile)
async function run(file: string, ...args: string[]) {
  const { stdout, stderr } = await execute(file, args, {
    timeout: 20000,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, LC_ALL: 'C' },
  })
  if (!stdout && stderr) throw Error(stderr)
  return stdout
}

type Endpoint = { protocol: string; address: string; port: number; pid?: number }
type Details = {
  started: string
  mine: boolean
  name: string
  user?: string
  memory?: number
  cpu?: number
  elapsed?: string
  cwd?: string
}
type Row = Endpoint & Partial<Details>

export function parseSockets(output: string, mac = false) {
  const rows: Endpoint[] = []
  for (const line of output.trim().split('\n')) {
    const fields = line.trim().split(/\s+/)
    const transport = mac ? fields[7] : fields[0]
    if (!transport || !/^(tcp|udp)$/i.test(transport)) continue
    const protocol = transport.toUpperCase()
    if (mac && protocol === 'TCP' && !line.endsWith('(LISTEN)')) continue
    const local = (mac ? fields[8] : fields[4])?.split('->')[0]
    const match = local?.match(/^(.+):(\d+)$/)
    if (!match) continue
    const endpoint = { protocol, address: match[1], port: Number(match[2]) }
    const owners = mac ? [Number(fields[1])] : Array.from(line.matchAll(/pid=(\d+)/g), (m) => Number(m[1]))
    if (!owners.length) rows.push(endpoint)
    for (const pid of new Set(owners)) rows.push({ ...endpoint, pid })
  }
  return rows
}

const windowsScript = `
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$apps=@{}
Get-Process | ForEach-Object { $apps[$_.Id]=$_ }
$tcp=@(Get-NetTCPConnection -State Listen)
$udp=@(Get-NetUDPEndpoint)
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$owners=@{}
$ids=($tcp+$udp).OwningProcess
Get-CimInstance Win32_Process | Where-Object { $ids -contains $_.ProcessId } | ForEach-Object {
 try {
  $owner=Invoke-CimMethod -InputObject $_ -MethodName GetOwner
  if ($owner.User) { $owners[[int]$_.ProcessId]=$owner.Domain+'\\'+$owner.User }
 } catch {}
}
$rows=foreach ($socket in ($tcp+$udp)) {
 $p=$apps[[int]$socket.OwningProcess]
 $age=$null
 try { if ($p.StartTime) { $age=(Get-Date)-$p.StartTime } } catch {}
 [pscustomobject]@{
 protocol=if ($socket.State) {'TCP'} else {'UDP'}
 address=$socket.LocalAddress
 port=$socket.LocalPort
 pid=$socket.OwningProcess
 name=$p.ProcessName
 user=$owners[[int]$socket.OwningProcess]
 mine=$owners[[int]$socket.OwningProcess] -eq $identity
 started=if ($age) { $p.StartTime.Ticks.ToString() }
 memory=$p.WorkingSet64
 cpu=if ($age.TotalSeconds -gt 0 -and $null -ne $p.CPU) { [math]::Round(100*$p.CPU/$age.TotalSeconds,1) }
 elapsed=if ($age) { $age.ToString('d\\.hh\\:mm\\:ss') }
 }
}
ConvertTo-Json -InputObject @($rows) -Compress`

async function unixPorts() {
  const mac = process.platform === 'darwin'
  const sockets = parseSockets(
    mac ? await run('/usr/sbin/lsof', '-nP', '-iTCP', '-iUDP', '+c', '0') : await run('ss', '-H', '-lntup'),
    mac
  )
  const apps = new Map<number, Details>()
  const current = userInfo()
  const processes = await run('ps', '-A', '-o', 'pid=,uid=,user=,rss=,pcpu=,etime=,lstart=,comm=')
  for (const line of processes.trim().split('\n')) {
    const [, pid, uid, user, rss, cpu, elapsed, started, name] =
      line.trim().match(/^(\d+)\s+(\d+)\s+(\S+)\s+(\d+)\s+([\d.]+)\s+(\S+)\s+((?:\S+\s+){4}\S+)\s+(.+)$/) ?? []
    if (pid)
      apps.set(+pid, {
        name,
        started,
        mine: +uid === current.uid,
        user: +uid === current.uid ? current.username : user,
        memory: +rss * 1024,
        cpu: +cpu,
        elapsed,
      })
  }
  const ids = [...new Set(sockets.flatMap((s) => (s.pid ? [s.pid] : [])))]
  const dirs = new Map<number, string>()
  if (mac && ids.length) {
    const output = await run('/usr/sbin/lsof', '-a', '-p', ids.join(','), '-d', 'cwd', '-Fpn').catch(() => '')
    let pid = 0
    for (const line of output.split('\n')) {
      if (line.startsWith('p')) pid = Number(line.slice(1))
      if (line.startsWith('n/')) dirs.set(pid, line.slice(1))
    }
  } else if (!mac) {
    await Promise.all(
      ids.map(async (pid) => {
        const path = await readlink(`/proc/${pid}/cwd`).catch(() => null)
        if (path) dirs.set(pid, path)
      })
    )
  }
  return sockets.map((s) => ({ ...s, ...apps.get(s.pid ?? 0), cwd: dirs.get(s.pid ?? 0) }))
}

export async function listPorts() {
  const windows = process.platform === 'win32'
  const rows: Row[] = windows
    ? JSON.parse(await run('powershell.exe', '-NoProfile', '-NonInteractive', '-Command', windowsScript))
    : await unixPorts()
  return rows
    .sort((a, b) => a.port - b.port)
    .map((row) => ({
      ...row,
      target:
        row.mine && row.started && row.pid && row.pid > 1 && row.pid !== process.pid && !(windows && row.pid === 4)
          ? JSON.stringify([row.pid, row.started, row.name, row.protocol, row.address, row.port])
          : undefined,
      stop:
        row.pid && row.pid > 1 && row.pid !== process.pid && !(windows && row.pid === 4)
          ? windows
            ? `taskkill /PID ${row.pid}`
            : `kill -TERM ${row.pid}`
          : undefined,
    }))
}

export async function stopPort(input: string) {
  const row = (await listPorts()).find((r) => r.target && r.target === input)
  if (!row?.pid) throw Error('Process changed or no longer available.')
  process.kill(row.pid, 'SIGTERM')
}
