ALTER TABLE sessions ADD COLUMN approver TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS one_approver ON sessions(approver);
