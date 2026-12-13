import { expect, test } from 'vitest'
import { parseSockets } from '@/lib/main/ports'

test('Linux keeps shared listeners and sockets without visible owners', () => {
  expect(
    parseSockets(
      'tcp LISTEN 0 10 [::]:80 [::]:* users:(("a",pid=10,fd=1),("b",pid=11,fd=1))\nudp UNCONN 0 0 *:53 *:*'
    ).map((r) => [r.port, r.pid])
  ).toEqual([
    [80, 10],
    [80, 11],
    [53, undefined],
  ])
})
test('macOS excludes established connections', () => {
  const line = 'node 42 user 1u IPv4 0x0 0t0 TCP *:3000'
  expect(parseSockets(line + ' (LISTEN)\n' + line + '->localhost:42 (ESTABLISHED)', true)).toEqual([
    { pid: 42, address: '*', protocol: 'TCP', port: 3000 },
  ])
})
