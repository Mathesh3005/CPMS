-- CPMS tasks
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assignee_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'TODO',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    start_date DATE,
    due_date DATE,
    completed_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_tasks_status CHECK (status IN ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED')),
    CONSTRAINT ck_tasks_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
    CONSTRAINT ck_tasks_dates CHECK (start_date IS NULL OR due_date IS NULL OR due_date >= start_date),
    CONSTRAINT ck_tasks_title_nonblank CHECK (length(trim(title)) > 0),
    CONSTRAINT fk_tasks_assignee_project_member
        FOREIGN KEY (project_id, assignee_id)
        REFERENCES project_members (project_id, employee_id)
        ON DELETE RESTRICT
);

CREATE INDEX ix_tasks_project_status ON tasks (project_id, status);
CREATE INDEX ix_tasks_assignee_status ON tasks (assignee_id, status);
CREATE INDEX ix_tasks_due_status ON tasks (due_date, status);
CREATE INDEX ix_tasks_project_due ON tasks (project_id, due_date);

-- The composite FK guarantees that a non-null assignee is a member of this task's project.
-- Active employment validation and reassignment/unassignment workflow remain service-layer rules.
-- When removing a project member, first reassign or set assignee_id = NULL for their tasks.
