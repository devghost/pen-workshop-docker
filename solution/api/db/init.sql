-- init.sql — runs automatically when the postgres container starts for the first time.
-- Docker mounts any *.sql file in /docker-entrypoint-initdb.d/ and executes it.
-- This only runs when the data volume is empty (fresh start).

CREATE TABLE IF NOT EXISTS tasks (
  id         SERIAL       PRIMARY KEY,
  title      TEXT         NOT NULL,
  priority   TEXT         NOT NULL DEFAULT 'medium'
                          CHECK (priority IN ('low', 'medium', 'high')),
  done       BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Seed data — inserted only when the table is empty
INSERT INTO tasks (title, priority)
SELECT * FROM (VALUES
  ('Read the WORKSHOP.md guide',                'high'),
  ('Install Docker Desktop',                    'high'),
  ('Run: docker run hello-world',               'medium'),
  ('Add the postgres service to docker-compose','high'),
  ('Open Adminer at http://localhost:8081',     'medium')
) AS seed(title, priority)
WHERE NOT EXISTS (SELECT 1 FROM tasks);
