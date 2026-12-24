-- Akun penyelenggara doorprize-app.
-- Jalankan sekali di Supabase: Dashboard → SQL Editor → tempel isi file ini → Run.
--
-- Prinsip: server hanya menyimpan data PENYELENGGARA dan ANGKA pemakaian.
-- Data peserta undian (nama, nomor kupon) tidak pernah dikirim ke sini.

-- ---------------------------------------------------------------------------
-- 1. Data penyelenggara (satu baris per akun)
-- ---------------------------------------------------------------------------
create table if not exists public.organizers (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text not null,
  company text not null check (char_length(company) between 1 and 160),
  role text not null check (char_length(role) <= 60),
  event_types text[] not null default '{}',
  -- Persetujuan email promosi (opt-in) + waktunya, untuk bukti persetujuan.
  promo boolean not null default false,
  promo_changed_at timestamptz,
  privacy_agreed_at timestamptz,
  -- Token rahasia untuk tautan "berhenti berlangganan" di email promosi (tanpa perlu masuk).
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Waktu ubah & waktu ganti persetujuan promo diisi otomatis oleh server (tidak bisa dipalsukan aplikasi).
create or replace function public.organizers_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.promo is distinct from old.promo then
    new.promo_changed_at := now();
  end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.unsubscribe_token := old.unsubscribe_token;
    new.privacy_agreed_at := coalesce(old.privacy_agreed_at, new.privacy_agreed_at);
  end if;
  -- Email selalu sama dengan email akun masuk.
  select u.email into new.email from auth.users u where u.id = new.id;
  return new;
end $$;

drop trigger if exists organizers_touch on public.organizers;
create trigger organizers_touch before insert or update on public.organizers
  for each row execute function public.organizers_touch();

alter table public.organizers enable row level security;

-- Tiap akun hanya bisa melihat & mengubah barisnya sendiri.
drop policy if exists "baca sendiri" on public.organizers;
create policy "baca sendiri" on public.organizers for select to authenticated using (id = (select auth.uid()));
drop policy if exists "buat sendiri" on public.organizers;
create policy "buat sendiri" on public.organizers for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "ubah sendiri" on public.organizers;
create policy "ubah sendiri" on public.organizers for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Token berhenti-langganan tidak terlihat oleh aplikasi: izin baca hanya untuk kolom lain.
revoke select on public.organizers from authenticated, anon;
grant select (id, name, email, company, role, event_types, promo, promo_changed_at, privacy_agreed_at, created_at, updated_at)
  on public.organizers to authenticated;
revoke all on public.organizers from anon;

-- ---------------------------------------------------------------------------
-- 2. Catatan pemakaian (angka saja)
-- ---------------------------------------------------------------------------
create table if not exists public.usage_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('acara', 'undian')),
  n integer not null check (n between 1 and 10000),
  at timestamptz not null default now()
);
create index if not exists usage_log_user_at on public.usage_log (user_id, at);

alter table public.usage_log enable row level security;
drop policy if exists "baca sendiri" on public.usage_log;
create policy "baca sendiri" on public.usage_log for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "catat sendiri" on public.usage_log;
create policy "catat sendiri" on public.usage_log for insert to authenticated with check (user_id = (select auth.uid()));
-- Tidak ada izin ubah/hapus: catatan tidak bisa diedit dari aplikasi.

-- ---------------------------------------------------------------------------
-- 3. Fungsi
-- ---------------------------------------------------------------------------

-- Hapus akun sendiri beserta data penyelenggara & catatan pemakaian (ikut terhapus lewat cascade).
create or replace function public.hapus_akun() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'belum masuk'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.hapus_akun() from public, anon;
grant execute on function public.hapus_akun() to authenticated;

-- Berhenti email promosi dari tautan di email (tanpa masuk). true = berhasil.
create or replace function public.berhenti_promo(t uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare hit integer;
begin
  update public.organizers set promo = false where unsubscribe_token = t;
  get diagnostics hit = row_count;
  return hit > 0;
end $$;
revoke all on function public.berhenti_promo(uuid) from public;
grant execute on function public.berhenti_promo(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Ringkasan untuk tim (dibaca dari Dashboard / SQL Editor, bukan dari aplikasi)
-- ---------------------------------------------------------------------------
create or replace view public.ringkasan_bulanan with (security_invoker = true) as
select date_trunc('month', l.at) as bulan,
       count(distinct l.user_id) as akun_aktif,
       sum(l.n) filter (where l.kind = 'acara') as acara,
       sum(l.n) filter (where l.kind = 'undian') as undian
from public.usage_log l
group by 1
order by 1 desc;
revoke all on public.ringkasan_bulanan from anon, authenticated;

-- Daftar penerima email promosi (untuk diekspor ke layanan email).
create or replace view public.penerima_promo with (security_invoker = true) as
select o.name, o.email, o.company, o.unsubscribe_token, o.promo_changed_at
from public.organizers o
where o.promo;
revoke all on public.penerima_promo from anon, authenticated;
