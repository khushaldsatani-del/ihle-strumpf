import pg from 'pg'

// One shared pool. DATABASE_URL comes from .env locally and from the Vercel project settings online.
// Neon's pooled connection string already handles many short-lived serverless connections.
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see backend/.env.example)')

// NUMERIC columns (prices) come back as numbers instead of strings
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => Number.parseFloat(value))

// Neon's link carries sslmode=require; TLS with full certificate checks is set below instead,
// which also avoids pg's warning about how it will read sslmode in its next major version
const url = new URL(process.env.DATABASE_URL)
url.searchParams.delete('sslmode')
// A database on this computer (the local test database) has no TLS; everything else must use it
export const isLocalDatabase = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname)

export const pool = new pg.Pool({
  connectionString: url.toString(),
  // Connections per server process; raise together with the database plan (see docs on scaling)
  max: Number(process.env.DB_POOL_MAX) || 5,
  ssl: isLocalDatabase ? false : { rejectUnauthorized: true },
})

// A connection waiting in the pool can be cut at any time (Neon closes idle ones, a network drop). The pool has already
// thrown it away and opens a new one for the next query; without this listener Node would stop the whole server.
pool.on('error', (error) => console.error('Idle database connection lost:', error.code || error.message))

export const query = (text, params) => pool.query(text, params)

// Runs fn inside one transaction: everything is saved, or nothing is
export async function transaction(fn) {
  const client = await pool.connect()
  // The same for a connection in use: the running query fails with an error, the server goes on
  let broken = false
  const onError = () => {
    broken = true
  }
  client.on('error', onError)
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    // no rollback on a lost connection: the database has already undone everything, and the first error counts
    await client.query('ROLLBACK').catch(onError)
    throw error
  } finally {
    client.off('error', onError)
    client.release(broken) // a broken connection is not used again
  }
}
