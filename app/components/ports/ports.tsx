import { useState } from 'react'
import { PiArrowClockwise, PiArrowUp, PiArrowDown, PiArrowsDownUp, PiStop } from 'react-icons/pi'
import { conveyor } from '@/conveyor/client'
import { Button } from '../ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'

const columns = {
  name: 'Application',
  port: 'Port',
  memory: 'Memory',
  cpu: 'CPU',
  user: 'User',
  cwd: 'Working directory',
  elapsed: 'Uptime',
  protocol: 'Protocol',
  address: 'Address',
  pid: 'PID',
  stop: 'Stop command',
}
type Column = keyof typeof columns
const keys = Object.keys(columns) as Column[]
function uptimeSeconds(value: string) {
  const [seconds, minutes, hours = 0, days = 0] = value.split(/[.:-]/).map(Number).reverse()
  return seconds + 60 * (minutes + 60 * (hours + 24 * days))
}
export function Ports() {
  const [auto, setAuto] = useState(true)
  const [user, setUser] = useState(':mine')
  const [protocol, setProtocol] = useState('')
  const [sort, setSort] = useState<Column>('port')
  const [desc, setDesc] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const { data, error, isFetching, refetch } = conveyor.ports.list.useQuery({
    retry: false,
    refetchInterval: auto ? 5000 : false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const all = data ?? []
  const mine = all.filter((r) => r.mine)
  const users = [...new Set(all.map((r) => r.user).filter((u): u is string => !!u))].sort()
  const rows = all
    .filter((r) => (!user || (user === ':mine' ? r.mine : r.user === user)) && (!protocol || r.protocol === protocol))
    .sort((a, b) => {
      const x = a[sort],
        y = b[sort]
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      const delta =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : sort === 'elapsed'
            ? uptimeSeconds(String(x)) - uptimeSeconds(String(y))
            : String(x).localeCompare(String(y), undefined, { numeric: true })
      return desc ? -delta : delta
    })
  async function stop(target: string) {
    setPending(true)
    setFailure('')
    try {
      await conveyor.ports.stop(target)
    } catch (e) {
      setFailure(String(e))
    } finally {
      setPending(false)
      void refetch()
    }
  }
  return (
    <section className="p-6 lg:p-8">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-2 text-2xl font-semibold">Ports</h1>
        {(
          [
            ['Total running', all.length],
            ['Current user', mine.length],
          ] as const
        ).map(([label, count]) => (
          <div key={label} className="flex items-center gap-3 border bg-card px-3 py-2 text-xs text-muted-foreground">
            {label}
            <strong className="text-base text-foreground tabular-nums">{data ? count : '—'}</strong>
          </div>
        ))}
        <Button
          className="ml-auto"
          variant="outline"
          aria-pressed={auto}
          onClick={() => {
            setAuto(!auto)
            if (!auto) void refetch()
          }}
        >
          <PiArrowClockwise className={isFetching ? 'animate-spin' : ''} />
          {auto ? 'Auto-refresh · 5s' : 'Resume · 5s'}
        </Button>
      </header>
      <div className="mb-3 flex gap-2 text-xs">
        <select
          aria-label="User"
          className="border bg-background p-2"
          value={user}
          onChange={(e) => setUser(e.target.value)}
        >
          <option value=":mine">Current user</option>
          <option value="">All users</option>
          {users.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        <select
          aria-label="Protocol"
          className="border bg-background p-2"
          value={protocol}
          onChange={(e) => setProtocol(e.target.value)}
        >
          <option value="">All protocols</option>
          <option>TCP</option>
          <option>UDP</option>
        </select>
      </div>
      {(failure || error) && (
        <p role="alert" className="text-destructive">
          {failure || error?.message}
        </p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            {keys.map((k) => {
              const Icon = k !== sort ? PiArrowsDownUp : desc ? PiArrowDown : PiArrowUp
              return (
                <TableHead key={k} aria-sort={k === sort ? (desc ? 'descending' : 'ascending') : 'none'}>
                  <button
                    className="flex items-center gap-1"
                    onClick={() => {
                      setDesc(k === sort && !desc)
                      setSort(k)
                    }}
                  >
                    {columns[k]}
                    <Icon />
                  </button>
                </TableHead>
              )
            })}
            <TableHead className="sticky right-0 bg-card">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.target ?? i}>
              {keys.map((k) => (
                <TableCell key={k} title={String(r[k] ?? '')} className="max-w-60 truncate select-text tabular-nums">
                  {r[k] == null
                    ? '—'
                    : k === 'memory'
                      ? `${(Number(r.memory) / 1048576).toFixed(1)} MiB`
                      : k === 'cpu'
                        ? `${r.cpu}%`
                        : r[k]}
                </TableCell>
              ))}
              <TableCell className="sticky right-0 bg-card">
                <Button
                  size="xs"
                  variant="destructive"
                  disabled={!r.target || pending}
                  title={r.target ? `Stop PID ${r.pid} on all ports` : 'Unavailable for this process'}
                  aria-label={`Stop ${r.name ?? 'process'} on port ${r.port}`}
                  onClick={() => r.target && void stop(r.target)}
                >
                  <PiStop />
                  Stop
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {data && !rows.length && <p className="py-4 text-sm text-muted-foreground">No matching ports.</p>}
    </section>
  )
}
