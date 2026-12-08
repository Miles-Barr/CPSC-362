-- Additional clinical details for the doctor patient-record view.
-- Run after 202611190001_staff_administration.sql.

alter table public.patients
  add column if not exists address text;

alter table public.appointments
  add column if not exists reason text;

alter table public.patient_health_summaries
  add column if not exists medical_history text,
  add column if not exists surgical_history text;

create table if not exists public.patient_vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  recorded_by uuid references public.doctors(id) on delete set null,
  recorded_at timestamptz not null,
  systolic_mmhg smallint check (systolic_mmhg between 40 and 300),
  diastolic_mmhg smallint check (diastolic_mmhg between 20 and 200),
  heart_rate_bpm smallint check (heart_rate_bpm between 20 and 300),
  respiratory_rate_bpm smallint check (respiratory_rate_bpm between 5 and 80),
  temperature_f numeric(4, 1) check (temperature_f between 80 and 115),
  oxygen_saturation_percent numeric(5, 2)
    check (oxygen_saturation_percent between 0 and 100),
  height_inches numeric(5, 2) check (height_inches between 1 and 120),
  weight_pounds numeric(6, 2) check (weight_pounds between 1 and 1500),
  check (num_nonnulls(
    systolic_mmhg,
    diastolic_mmhg,
    heart_rate_bpm,
    respiratory_rate_bpm,
    temperature_f,
    oxygen_saturation_percent,
    height_inches,
    weight_pounds
  ) > 0)
);

create index if not exists patient_vitals_patient_recorded_at_idx
  on public.patient_vitals (patient_id, recorded_at desc);

alter table public.patient_vitals enable row level security;
revoke all on table public.patient_vitals from anon, authenticated;
