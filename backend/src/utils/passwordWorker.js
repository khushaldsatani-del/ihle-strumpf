import bcrypt from 'bcryptjs'
import { parentPort } from 'node:worker_threads'

// The thread behind passwordThreads.js: one calculation after the other
parentPort.on('message', ({ id, task, args }) => {
  try {
    parentPort.postMessage({ id, result: task === 'hash' ? bcrypt.hashSync(...args) : bcrypt.compareSync(...args) })
  } catch (error) {
    parentPort.postMessage({ id, error: error.message })
  }
})
