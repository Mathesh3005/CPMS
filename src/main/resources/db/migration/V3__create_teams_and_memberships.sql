-- CPMS teams and employee-team memberships
CREATE TABLE teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_teams_name_nonblank CHECK (length(trim(name)) > 0)
);

CREATE TABLE team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    removed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_team_members_dates CHECK (removed_at IS NULL OR removed_at >= joined_at)
);

CREATE UNIQUE INDEX ux_team_members_current
    ON team_members (team_id, employee_id)
    WHERE removed_at IS NULL;

CREATE INDEX ix_team_members_employee_current
    ON team_members (employee_id, team_id)
    WHERE removed_at IS NULL;

CREATE INDEX ix_team_members_team_current
    ON team_members (team_id, employee_id)
    WHERE removed_at IS NULL;
