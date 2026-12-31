// Unit tests: writing an order file into NAV's folder.  Run: node --test tests/unit
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

// only the file writing is tested; the module needs a database address to load, but never connects to it
process.env.DATABASE_URL ||= 'postgres://nobody@127.0.0.1:1/none'
const { orderFiles, writeOrderFile } = await import('../../backend/src/integrations/nav/export/orderFolder.js')

describe('writeOrderFile', () => {
  let folder
  before(async () => (folder = await mkdtemp(path.join(tmpdir(), 'nav-orders-'))))
  after(() => rm(folder, { recursive: true, force: true }))

  it('writes one complete file per order that the web server may not read', async () => {
    await writeOrderFile(folder, '1300100001', '<order/>')
    assert.deepEqual(await readdir(folder), ['1300100001.xml'])
    assert.equal(await readFile(path.join(folder, '1300100001.xml'), 'utf8'), '<order/>')
    assert.equal((await stat(path.join(folder, '1300100001.xml'))).mode & 0o777, 0o640)
  })

  it('replaces a half-written file of an earlier attempt', async () => {
    await writeFile(path.join(folder, '1300100002.xml'), '<ord')
    await writeOrderFile(folder, '1300100002', '<order>2</order>')
    assert.equal(await readFile(path.join(folder, '1300100002.xml'), 'utf8'), '<order>2</order>')
  })

  it('fails when the folder is missing, so the order stays waiting', async () => {
    await assert.rejects(writeOrderFile(path.join(folder, 'missing'), '1300100003', '<order/>'), { code: 'ENOENT' })
  })
})

describe('orderFiles', () => {
  let folder
  before(async () => (folder = await mkdtemp(path.join(tmpdir(), 'nav-orders-'))))
  after(() => rm(folder, { recursive: true, force: true }))

  it('lists the orders waiting for NAV and leaves other files out', async () => {
    assert.deepEqual([...(await orderFiles(folder))], [])
    await writeFile(path.join(folder, '1300100001.xml'), '<order/>')
    await writeFile(path.join(folder, '.htaccess'), 'Deny from all')
    assert.deepEqual([...(await orderFiles(folder))], ['1300100001'])
  })

  it('fails when the folder is missing, so no order counts as collected', async () => {
    await assert.rejects(orderFiles(path.join(folder, 'missing')), { code: 'ENOENT' })
  })
})
