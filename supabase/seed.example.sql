-- OPTIONAL TEST DATA ONLY. Do not run this with real patient information.
-- Replace the two usernames below with existing test accounts, then run once
-- in the Supabase SQL editor after all migrations. Use demo accounts only.

do $$
declare
  doctor_username constant text := 'REPLACE_WITH_DOCTOR_USERNAME';
  patient_username constant text := 'REPLACE_WITH_PATIENT_USERNAME';
  v_doctor_id uuid;
  v_patient_id uuid;
  v_pharmacy_id uuid;
  v_medication_id uuid;
begin
  if doctor_username like 'REPLACE_%' or patient_username like 'REPLACE_%' then
    raise exception 'Replace the test usernames before running this script';
  end if;

  select d.id into v_doctor_id
  from public.doctors d
  join public.profiles p on p.id = d.profile_id
  where p.username = doctor_username and p.role = 'doctor' and p.active;

  select patient.id into v_patient_id
  from public.patients patient
  join public.profiles p on p.id = patient.profile_id
  where p.username = patient_username and p.role = 'patient' and p.active;

  if v_doctor_id is null or v_patient_id is null then
    raise exception 'The doctor or patient test profile was not found';
  end if;

  update public.patients
  set contact_email = coalesce(contact_email, 'demo.patient@example.com'),
      phone = coalesce(phone, '(714) 555-0184'),
      address = coalesce(address, '456 Wellness Avenue, Fullerton, CA 92831')
  where id = v_patient_id;

  insert into public.doctor_patients (doctor_id, patient_id, active)
  values (v_doctor_id, v_patient_id, true)
  on conflict (doctor_id, patient_id) do update set active = true;

  insert into public.appointments
    (patient_id, doctor_id, starts_at, visit_type, location, status, reason)
  select v_patient_id, v_doctor_id,
         date_trunc('day', now()) + interval '14 days 9 hours 30 minutes',
         'Primary Care', 'Fullerton Clinic - Room 204', 'scheduled',
         'Follow-up for blood pressure management'
  where not exists (
    select 1 from public.appointments
    where appointments.patient_id = v_patient_id and doctor_id = v_doctor_id
      and visit_type = 'Primary Care'
      and status = 'scheduled'
      and starts_at >= now()
  );

  update public.appointments
  set reason = 'Follow-up visit'
  where patient_id = v_patient_id and doctor_id = v_doctor_id
    and visit_type = 'Primary Care' and location = 'Fullerton Clinic - Room 204'
    and status = 'scheduled' and starts_at >= now() and reason is null;

  insert into public.appointments
    (patient_id, doctor_id, starts_at, visit_type, location, status, reason)
  select v_patient_id, v_doctor_id,
         date_trunc('day', now()) - interval '30 days' + interval '10 hours',
         'Annual physical', 'Fullerton Clinic', 'completed',
         'Annual wellness examination'
  where not exists (
    select 1 from public.appointments
    where appointments.patient_id = v_patient_id
      and visit_type = 'Annual physical'
      and status = 'completed'
  );

  insert into public.pharmacies (name, address, phone, hours)
  values ('Fullerton Community Pharmacy',
          '123 Health Plaza, Fullerton, CA 92831',
          '(714) 555-0138', 'Monday-Friday, 8:00 AM-7:00 PM')
  on conflict (name, address) do update set phone = excluded.phone
  returning id into v_pharmacy_id;

  insert into public.patient_pharmacies
    (patient_id, pharmacy_id, is_preferred)
  values (v_patient_id, v_pharmacy_id, true)
  on conflict (patient_id, pharmacy_id)
  do update set is_preferred = true, selected_at = now();

  insert into public.patient_health_summaries
    (patient_id, allergies, blood_type, primary_doctor_id, insurance,
     medical_history, surgical_history)
  values (v_patient_id, 'Penicillin', 'O+', v_doctor_id,
          'TuffyHealth Test Plan',
          'Hypertension diagnosed in 2024; seasonal allergies',
          'Appendectomy in 2018')
  on conflict (patient_id) do update
    set allergies = coalesce(patient_health_summaries.allergies, excluded.allergies),
        blood_type = coalesce(patient_health_summaries.blood_type, excluded.blood_type),
        primary_doctor_id = coalesce(patient_health_summaries.primary_doctor_id, excluded.primary_doctor_id),
        insurance = coalesce(patient_health_summaries.insurance, excluded.insurance),
        medical_history = coalesce(patient_health_summaries.medical_history, excluded.medical_history),
        surgical_history = coalesce(patient_health_summaries.surgical_history, excluded.surgical_history);

  insert into public.patient_vitals
    (patient_id, appointment_id, recorded_by, recorded_at,
     systolic_mmhg, diastolic_mmhg, heart_rate_bpm,
     respiratory_rate_bpm, temperature_f, oxygen_saturation_percent,
     height_inches, weight_pounds)
  select v_patient_id, appointment.id, v_doctor_id, appointment.starts_at,
         118, 76, 72, 16, 98.4, 98, 67, 154
  from public.appointments appointment
  where appointment.patient_id = v_patient_id
    and appointment.status = 'completed'
    and not exists (
      select 1 from public.patient_vitals existing
      where existing.patient_id = v_patient_id
        and existing.appointment_id = appointment.id
    )
  order by appointment.starts_at desc
  limit 1;

  insert into public.medications (name)
  values ('Lisinopril')
  on conflict (name) do update set name = excluded.name
  returning id into v_medication_id;

  insert into public.prescriptions
    (patient_id, medication_id, prescribed_by, dosage, instructions,
     refills_remaining)
  select v_patient_id, v_medication_id, v_doctor_id, '10 mg',
         'Take one tablet by mouth each morning', 2
  where not exists (
    select 1 from public.prescriptions existing
    where existing.patient_id = v_patient_id
      and existing.medication_id = v_medication_id
      and existing.status = 'active'
  );
end;
$$;

