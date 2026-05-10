
-- Enums
create type public.app_role as enum ('patient', 'doctor');
create type public.appointment_status as enum ('pending', 'accepted', 'rejected', 'cancelled', 'completed');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  specialty text,
  title text,
  bio text,
  rating numeric(3,1) default 5.0,
  reviews_count int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Availability slots
create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.availability_slots enable row level security;
create index on public.availability_slots (doctor_id, starts_at);

-- Appointments
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid not null references auth.users(id) on delete cascade,
  slot_id uuid not null references public.availability_slots(id) on delete restrict,
  appointment_type text not null default 'Consultation',
  status appointment_status not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.appointments enable row level security;
create index on public.appointments (patient_id);
create index on public.appointments (doctor_id);

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_appointments_updated before update on public.appointments
  for each row execute function public.set_updated_at();

-- Auto profile + role on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _role app_role;
begin
  insert into public.profiles (id, full_name, specialty, title)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'specialty',
    new.raw_user_meta_data->>'title'
  );
  _role := coalesce((new.raw_user_meta_data->>'role')::app_role, 'patient');
  insert into public.user_roles (user_id, role) values (new.id, _role);
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Slot availability sync
create or replace function public.sync_slot_on_appointment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.availability_slots set is_available = false where id = new.slot_id;
  elsif tg_op = 'UPDATE' then
    if new.status in ('rejected','cancelled') and old.status not in ('rejected','cancelled') then
      update public.availability_slots set is_available = true where id = new.slot_id;
    elsif new.status in ('pending','accepted') and old.status in ('rejected','cancelled') then
      update public.availability_slots set is_available = false where id = new.slot_id;
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_appt_slot_sync
  after insert or update on public.appointments
  for each row execute function public.sync_slot_on_appointment();

-- RLS Policies

-- profiles: viewable by all authenticated; user updates own; user inserts own (handled by trigger but allow)
create policy "Profiles viewable by authenticated"
  on public.profiles for select to authenticated using (true);
create policy "Users update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);
create policy "Users insert own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

-- user_roles: viewable by all authenticated (needed to find doctors); only system inserts via trigger; users may not modify
create policy "Roles viewable by authenticated"
  on public.user_roles for select to authenticated using (true);

-- availability_slots: anyone authenticated can read; only the doctor owner can write
create policy "Slots viewable by authenticated"
  on public.availability_slots for select to authenticated using (true);
create policy "Doctor inserts own slots"
  on public.availability_slots for insert to authenticated
  with check (auth.uid() = doctor_id and public.has_role(auth.uid(), 'doctor'));
create policy "Doctor updates own slots"
  on public.availability_slots for update to authenticated using (auth.uid() = doctor_id);
create policy "Doctor deletes own slots"
  on public.availability_slots for delete to authenticated using (auth.uid() = doctor_id);

-- appointments
create policy "Patient sees own appointments"
  on public.appointments for select to authenticated
  using (auth.uid() = patient_id or auth.uid() = doctor_id);
create policy "Patient creates own appointment"
  on public.appointments for insert to authenticated
  with check (auth.uid() = patient_id and public.has_role(auth.uid(), 'patient'));
create policy "Doctor or patient updates appointment"
  on public.appointments for update to authenticated
  using (auth.uid() = doctor_id or auth.uid() = patient_id);
