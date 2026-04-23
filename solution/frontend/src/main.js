import './style.css'

// VITE_API_URL is injected at build time by Docker via --build-arg
// In development it falls back to the Compose service name via the Vite proxy
const API_URL = import.meta.env.VITE_API_URL || ''

let tasks = []
let currentFilter = 'all'

// ── DOM refs ──────────────────────────────────────────────────────────────────

const taskList       = document.getElementById('task-list')
const emptyState     = document.getElementById('empty-state')
const addTaskForm    = document.getElementById('add-task-form')
const taskInput      = document.getElementById('task-input')
const prioritySelect = document.getElementById('priority-select')
const openCount      = document.getElementById('open-count')
const closedCount    = document.getElementById('closed-count')
const filterBtns     = document.querySelectorAll('.filter-btn')

// ── API helpers ───────────────────────────────────────────────────────────────

async function fetchTasks() {
  const res = await fetch(`${API_URL}/tasks`)
  if (!res.ok) throw new Error('Failed to load tasks')
  return res.json()
}

async function createTask(title, priority) {
  const res = await fetch(`${API_URL}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, priority }),
  })
  if (!res.ok) throw new Error('Failed to create task')
  return res.json()
}

async function toggleTask(id, done) {
  const res = await fetch(`${API_URL}/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ done }),
  })
  if (!res.ok) throw new Error('Failed to update task')
  return res.json()
}

async function deleteTask(id) {
  const res = await fetch(`${API_URL}/tasks/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete task')
}

// ── Render ────────────────────────────────────────────────────────────────────

function getFilteredTasks() {
  if (currentFilter === 'open')   return tasks.filter(t => !t.done)
  if (currentFilter === 'closed') return tasks.filter(t => t.done)
  return tasks
}

function renderTasks() {
  const filtered = getFilteredTasks()

  taskList.innerHTML = ''

  if (filtered.length === 0) {
    emptyState.classList.remove('hidden')
  } else {
    emptyState.classList.add('hidden')
    filtered.forEach(task => {
      taskList.appendChild(createTaskEl(task))
    })
  }

  const open   = tasks.filter(t => !t.done).length
  const closed = tasks.filter(t => t.done).length
  openCount.textContent   = `${open} open`
  closedCount.textContent = `${closed} closed`
}

function createTaskEl(task) {
  const li = document.createElement('li')
  li.className = `task-item${task.done ? ' done' : ''}`
  li.dataset.id = task.id

  li.innerHTML = `
    <input type="checkbox" class="task-checkbox" ${task.done ? 'checked' : ''} />
    <span class="task-text">${escapeHtml(task.title)}</span>
    <span class="priority-badge ${task.priority}">${task.priority}</span>
    <button class="task-delete" title="Delete task">×</button>
  `

  li.querySelector('.task-checkbox').addEventListener('change', async e => {
    await toggleTask(task.id, e.target.checked)
    task.done = e.target.checked
    renderTasks()
  })

  li.querySelector('.task-delete').addEventListener('click', async () => {
    await deleteTask(task.id)
    tasks = tasks.filter(t => t.id !== task.id)
    renderTasks()
  })

  return li
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// ── Events ────────────────────────────────────────────────────────────────────

addTaskForm.addEventListener('submit', async e => {
  e.preventDefault()
  const title    = taskInput.value.trim()
  const priority = prioritySelect.value
  if (!title) return

  const newTask = await createTask(title, priority)
  tasks.unshift(newTask)
  taskInput.value = ''
  renderTasks()
})

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    currentFilter = btn.dataset.filter
    renderTasks()
  })
})

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  tasks = await fetchTasks()
  renderTasks()
}

init()
