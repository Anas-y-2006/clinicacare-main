
ALTER TABLE public.appointments DROP CONSTRAINT appointments_patient_id_fkey;
ALTER TABLE public.appointments DROP CONSTRAINT appointments_doctor_id_fkey;
ALTER TABLE public.availability_slots DROP CONSTRAINT availability_slots_doctor_id_fkey;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD CONSTRAINT appointments_doctor_id_fkey  FOREIGN KEY (doctor_id)  REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.availability_slots
  ADD CONSTRAINT availability_slots_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

DROP TRIGGER IF EXISTS trg_sync_slot_on_appointment ON public.appointments;
CREATE TRIGGER trg_sync_slot_on_appointment
AFTER INSERT OR UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.sync_slot_on_appointment();
