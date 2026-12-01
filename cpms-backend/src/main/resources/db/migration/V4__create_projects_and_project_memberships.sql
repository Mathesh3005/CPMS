-- CPMS projects, project-team links, and current employee project membership
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    description TEXT,
    manager_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNING',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    start_date DATE,
    end_date DATE,
    repository_url TEXT,
    archived_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_projects_status CHECK (status IN ('PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED')),
    CONSTRAINT ck_projects_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT ck_projects_dates CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date),
    CONSTRAINT ck_projects_name_nonblank CHECK (length(trim(name)) > 0),
    CONSTRAINT ck_projects_code_nonblank CHECK (length(trim(project_code)) > 0)
);

CREATE INDEX ix_projects_manager_status ON projects (manager_id, status);
CREATE INDEX ix_projects_status_priority ON projects (status, priority);
CREATE INDEX ix_projects_archived_at ON projects (archived_at);

-- The project manager is not implicitly an employee project member.
-- Manager role/active-state validation belongs in the transactional service layer.
CREATE TABLE project_teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    removed_at TIMESTAMPTZ,
    CONSTRAINT ck_project_teams_dates CHECK (removed_at IS NULL OR removed_at >= assigned_at)
);

CREATE UNIQUE INDEX ux_project_teams_current
    ON project_teams (project_id, team_id)
    WHERE removed_at IS NULL;

CREATE INDEX ix_project_teams_team_current
    ON project_teams (team_id, project_id)
    WHERE removed_at IS NULL;

-- Current membership only. Removal is recorded in activity_logs.
-- This ordinary UNIQUE constraint is required as the target of tasks' composite FK.
CREATE TABLE project_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT uq_project_members_project_employee UNIQUE (project_id, employee_id)
);

CREATE INDEX ix_project_members_employee_project
    ON project_members (employee_id, project_id);
CREATE INDEX ix_project_members_project_employee
    ON project_members (project_id, employee_id);
