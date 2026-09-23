-- Add is_active flag to user_profiles
-- Allows deactivating users without deleting rows (preserves audit history / FK integrity)
-- Plain language: lets a manager "remove" a staff member from the roster
-- without actually deleting their row, so past audits still link to a real person.
alter table user_profiles add column if not exists is_active boolean not null default true;
