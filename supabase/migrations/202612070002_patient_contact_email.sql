-- A clinical contact email can be edited without changing the login address.
alter table public.patients
  add column if not exists contact_email text;
