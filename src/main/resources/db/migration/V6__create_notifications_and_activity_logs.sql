-- CPMS in-app notifications and append-only activity history
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    resource_type VARCHAR(40),
    resource_id UUID,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_notifications_read_state
        CHECK ((is_read = FALSE AND read_at IS NULL) OR (is_read = TRUE AND read_at IS NOT NULL)),
    CONSTRAINT ck_notifications_resource_type
        CHECK (resource_type IS NULL OR resource_type IN ('PROJECT', 'TASK', 'EMPLOYEE', 'TEAM'))
);

CREATE INDEX ix_notifications_recipient_read_created
    ON notifications (recipient_user_id, is_read, created_at DESC);

CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(60) NOT NULL,
    target_type VARCHAR(40) NOT NULL,
    target_id UUID NOT NULL,
    project_id UUID REFERENCES projects(id) ON DELETE RESTRICT,
    old_values JSONB,
    new_values JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_activity_target_type
        CHECK (target_type IN ('PROJECT', 'TASK', 'EMPLOYEE', 'TEAM', 'USER', 'PROJECT_MEMBER', 'TEAM_MEMBER'))
);

CREATE INDEX ix_activity_project_created
    ON activity_logs (project_id, created_at DESC);
CREATE INDEX ix_activity_target_created
    ON activity_logs (target_type, target_id, created_at DESC);
CREATE INDEX ix_activity_actor_created
    ON activity_logs (actor_user_id, created_at DESC);

-- Application DB role should receive INSERT/SELECT only for activity_logs.
-- Do not expose update/delete operations for activity history.
