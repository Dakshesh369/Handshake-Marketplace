-- Runs only when the PostgreSQL Docker volume is first initialized.
-- The test database is intentionally separate from the development database.
CREATE DATABASE folio_test;
