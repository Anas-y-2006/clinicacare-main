-- Repoint appointments from duplicate slots to the oldest slot per (doctor, starts_at)
WITH ranked AS (
  SELECT id, doctor_id, starts_at,
         FIRST_VALUE(id) OVER (PARTITION BY doctor_id, starts_at ORDER BY created_at) AS keeper_id
  FROM public.availability_slots
)
UPDATE public.appointments ap
SET slot_id = r.keeper_id
FROM ranked r
WHERE ap.slot_id = r.id AND r.id <> r.keeper_id;

-- Now safe to delete duplicates
DELETE FROM public.availability_slots a
USING public.availability_slots b
WHERE a.doctor_id = b.doctor_id
  AND a.starts_at = b.starts_at
  AND a.created_at > b.created_at;

ALTER TABLE public.availability_slots
  ADD CONSTRAINT availability_slots_doctor_start_unique UNIQUE (doctor_id, starts_at);

ALTER TABLE public.appointments
  ADD COLUMN patient_name text,
  ADD COLUMN patient_phone text,
  ADD COLUMN concern text;
