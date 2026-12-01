-- CPMS identity and employee profile
-- Existing V1 is already applied. Do not modify V1.
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_users_role CHECK (role IN ('ADMIN', 'PROJECT_MANAGER', 'EMPLOYEE')),
    CONSTRAINT ck_users_email_lower CHECK (email = lower(email))
);

CREATE UNIQUE INDEX ux_users_email_lower ON users (lower(email));
CREATE INDEX ix_users_role_active ON users (role, is_active);

CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
    employee_code VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(160) NOT NULL,
    department VARCHAR(120),
    designation VARCHAR(120),
    phone VARCHAR(30),
    joining_date DATE,
    employment_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_employees_status CHECK (employment_status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT ck_employees_name_nonblank CHECK (length(trim(full_name)) > 0),
    CONSTRAINT ck_employees_code_nonblank CHECK (length(trim(employee_code)) > 0)
);

CREATE INDEX ix_employees_status_name ON employees (employment_status, full_name);
