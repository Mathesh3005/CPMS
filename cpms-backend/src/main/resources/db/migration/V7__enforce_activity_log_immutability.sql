-- Activity logs are append-only. Updates/deletes are rejected for every application role.
CREATE OR REPLACE FUNCTION prevent_activity_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'activity_logs is append-only; % is not permitted', TG_OP
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER trg_activity_logs_immutable
BEFORE UPDATE OR DELETE ON activity_logs
FOR EACH ROW EXECUTE FUNCTION prevent_activity_log_mutation();

COMMENT ON TABLE activity_logs IS 'Append-only audit log. UPDATE and DELETE are blocked by trg_activity_logs_immutable.';

CREATE OR REPLACE FUNCTION prevent_activity_log_truncate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'activity_logs is append-only; TRUNCATE is not permitted'
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER trg_activity_logs_no_truncate
BEFORE TRUNCATE ON activity_logs
FOR EACH STATEMENT EXECUTE FUNCTION prevent_activity_log_truncate();
