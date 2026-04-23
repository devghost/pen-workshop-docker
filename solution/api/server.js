import express from 'express'
import cors from 'cors'
import { getDb } from './db.js'

const app  = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

// ── In-memory fallback ────────────────────────────────────────────────────────
// Used when DATABASE_URL is not set (e.g. running the API outside Compose).

let memTasks = [
  { id: '1', title: 'Read the WORKSHOP.md guide', priority: 'high',   done: false, createdAt: new Date().toISOString() },
  { id: '2', title: 'Install Docker Desktop',      priority: 'high',   done: false, createdAt: new Date().toISOString() },
  { id: '3', title: 'Run: docker run hello-world', priority: 'medium', done: false, createdAt: new Date().toISOString() },
]
let nextId = 4

// ── Storage abstraction ───────────────────────────────────────────────────────
// Each method transparently delegates to PostgreSQL or the in-memory store.

const store = {
  async getAll() {
    const db = getDb()
    if (db) {
      const { rows } = await db.query(
        'SELECT id, title, priority, done, created_at FROM tasks ORDER BY created_at DESC'
      )
      return rows.map(normalise)
    }
    return memTasks
  },

  async create(title, priority) {
    const db = getDb()
    if (db) {
      const { rows } = await db.query(
        'INSERT INTO tasks (title, priority) VALUES ($1, $2) RETURNING *',
        [title, priority]
      )
      return normalise(rows[0])
    }
    const task = { id: String(nextId++), title, priority, done: false, createdAt: new Date().toISOString() }
    memTasks.unshift(task)
    return task
  },

  async patch(id, { done, title }) {
    const db = getDb()
    if (db) {
      const sets = []; const vals = []; let i = 1
      if (typeof done  === 'boolean') { sets.push(`done  = $${i++}`); vals.push(done) }
      if (typeof title === 'string')  { sets.push(`title = $${i++}`); vals.push(title.trim()) }
      if (!sets.length) return null
      vals.push(id)
      const { rows } = await db.query(
        `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
        vals
      )
      return rows.length ? normalise(rows[0]) : null
    }
    const task = memTasks.find(t => t.id === id)
    if (!task) return null
    if (typeof done  === 'boolean') task.done  = done
    if (typeof title === 'string')  task.title = title.trim()
    return task
  },

  async delete(id) {
    const db = getDb()
    if (db) {
      const { rowCount } = await db.query('DELETE FROM tasks WHERE id = $1', [id])
      return rowCount > 0
    }
    const i = memTasks.findIndex(t => t.id === id)
    if (i === -1) return false
    memTasks.splice(i, 1)
    return true
  },
}

// Convert snake_case Postgres row to camelCase API response
function normalise(row) {
  return {
    id:        String(row.id),
    title:     row.title,
    priority:  row.priority,
    done:      row.done,
    createdAt: row.created_at ?? row.createdAt,
  }
}

// ── Routes ────────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({
    status:  'ok',
    uptime:  process.uptime(),
    storage: getDb() ? 'postgres' : 'memory',
  })
})

app.get('/tasks', async (_req, res) => {
  res.json(await store.getAll())
})

app.post('/tasks', async (req, res) => {
  const { title, priority = 'medium' } = req.body
  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({ error: 'title is required' })
  }
  res.status(201).json(await store.create(title.trim(), priority))
})

app.patch('/tasks/:id', async (req, res) => {
  const task = await store.patch(req.params.id, req.body)
  if (!task) return res.status(404).json({ error: 'Task not found' })
  res.json(task)
})

app.delete('/tasks/:id', async (req, res) => {
  const deleted = await store.delete(req.params.id)
  if (!deleted) return res.status(404).json({ error: 'Task not found' })
  res.status(204).end()
})

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  const mode = getDb() ? 'postgres' : 'in-memory'
  console.log(`API running on http://localhost:${PORT}  [storage: ${mode}]`)
})
