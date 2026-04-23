import express from 'express'
import cors from 'cors'

const app  = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

// ── In-memory store ───────────────────────────────────────────────────────────

let tasks = [
  { id: '1', title: 'Read the WORKSHOP.md guide', priority: 'high',   done: false, createdAt: new Date().toISOString() },
  { id: '2', title: 'Install Docker Desktop',      priority: 'high',   done: false, createdAt: new Date().toISOString() },
  { id: '3', title: 'Run: docker run hello-world', priority: 'medium', done: false, createdAt: new Date().toISOString() },
]

let nextId = 4

// ── Routes ────────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() })
})

app.get('/tasks', (_req, res) => {
  res.json(tasks)
})

app.post('/tasks', (req, res) => {
  const { title, priority = 'medium' } = req.body

  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({ error: 'title is required' })
  }

  const task = {
    id:        String(nextId++),
    title:     title.trim(),
    priority,
    done:      false,
    createdAt: new Date().toISOString(),
  }

  tasks.unshift(task)
  res.status(201).json(task)
})

app.patch('/tasks/:id', (req, res) => {
  const task = tasks.find(t => t.id === req.params.id)
  if (!task) return res.status(404).json({ error: 'Task not found' })

  if (typeof req.body.done === 'boolean') task.done = req.body.done
  if (typeof req.body.title === 'string') task.title = req.body.title.trim()

  res.json(task)
})

app.delete('/tasks/:id', (req, res) => {
  const index = tasks.findIndex(t => t.id === req.params.id)
  if (index === -1) return res.status(404).json({ error: 'Task not found' })

  tasks.splice(index, 1)
  res.status(204).end()
})

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`)
})
