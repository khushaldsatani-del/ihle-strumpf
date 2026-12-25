import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'

// Checking or saving a password takes about a quarter of a second of pure calculation, on purpose (bcrypt). It runs in
// its own thread: when many customers log in or set their password at the same time, they wait for each other, but the
// rest of the shop (catalogue, cart, orders) goes on as usual.
const ROUNDS = 12
const THREADS = availableParallelism() > 2 ? 2 : 1

const threads = [] // { worker, pending: Map id → { resolve, reject } }
let lastId = 0

function startThread() {
  const worker = new Worker(new URL('./passwordWorker.js', import.meta.url))
  const thread = { worker, pending: new Map() }
  worker.on('message', ({ id, result, error }) => {
    const { resolve, reject } = thread.pending.get(id)
    thread.pending.delete(id)
    if (!thread.pending.size) worker.unref()
    if (error) reject(new Error(error))
    else resolve(result)
  })
  // a crashed thread: its requests fail, the next request starts a new one
  const ended = (error) => {
    const index = threads.indexOf(thread)
    if (index >= 0) threads.splice(index, 1)
    for (const { reject } of thread.pending.values()) reject(error instanceof Error ? error : new Error('password thread stopped'))
    thread.pending.clear()
  }
  worker.on('error', ended)
  worker.on('exit', ended)
  worker.unref() // an idle thread doesn't keep the process from ending (only after 'message' above, which undoes it)
  threads.push(thread)
  return thread
}

function run(task, ...args) {
  const free = threads.find((thread) => thread.pending.size === 0)
  // the free thread, a new one while there may be more, or the one with the shortest line
  const thread = free || (threads.length < THREADS ? startThread() : threads.reduce((a, b) => (b.pending.size < a.pending.size ? b : a)))
  return new Promise((resolve, reject) => {
    const id = ++lastId
    thread.pending.set(id, { resolve, reject })
    thread.worker.ref()
    thread.worker.postMessage({ id, task, args })
  })
}

export const bcryptHash = (password) => run('hash', password, ROUNDS)
export const bcryptCompare = (password, hash) => run('compare', password, hash)
