import pg from 'pg'

const { Pool } = pg

let pool = null

/**
 * Returns a pg Pool connected to DATABASE_URL, or null if the variable
 * isn't set. The API falls back to in-memory storage when null.
 */
export function getDb() {
  if (!process.env.DATABASE_URL) return null

  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL })

    pool.on('error', err => {
      console.error('[db] Unexpected pool error:', err.message)
    })

    // Log which mode we're in on first connection
    pool.connect().then(client => {
      console.log('[db] Connected to PostgreSQL')
      client.release()
    }).catch(err => {
      console.error('[db] Connection failed:', err.message)
    })
  }

  return pool
}
