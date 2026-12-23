-- Kanalmatik: çok kullanıcılı şema. Supabase SQL Editor'de bir kez çalıştırın.
create extension if not exists pgcrypto;

create table if not exists public.profiller (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  ad text,
  yonetici boolean not null default false,   -- platform yöneticisi (admin paneli)
  olusturma timestamptz not null default now()
);

create table if not exists public.calisma_alanlari (
  id uuid primary key default gen_random_uuid(),
  ad text not null check (char_length(ad) between 1 and 80),
  hedef_gun int not null default 7 check (hedef_gun between 1 and 60),
  saat_dilimi text not null default 'Europe/Istanbul',
  olusturan uuid references auth.users(id) on delete set null,
  olusturma timestamptz not null default now()
);

create table if not exists public.uyeler (
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  kullanici uuid not null references auth.users(id) on delete cascade,
  rol text not null default 'uye' check (rol in ('sahip','yonetici','uye')),
  olusturma timestamptz not null default now(),
  primary key (calisma_alani, kullanici)
);

create table if not exists public.davetler (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  email text not null,
  rol text not null default 'uye' check (rol in ('yonetici','uye')),
  kod text not null unique default encode(gen_random_bytes(18), 'hex'),
  davet_eden uuid references auth.users(id) on delete set null,
  kabul timestamptz,
  olusturma timestamptz not null default now()
);

-- Paylaşım servisine bağlantı (şimdilik Relay). Anahtar uygulama tarafında AES-GCM ile şifrelenir.
create table if not exists public.baglantilar (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  tur text not null default 'relay' check (tur in ('relay')),
  ad text not null,
  sifreli_anahtar text not null,
  anahtar_son4 text,
  son_senk timestamptz,
  son_hata text,
  olusturma timestamptz not null default now()
);

create table if not exists public.hesaplar (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  baglanti uuid references public.baglantilar(id) on delete cascade,
  kaynak_id text not null,                 -- relay: "<kanal>|<dil>|<platform>", elle: "elle:<uuid>"
  kanal text not null,
  dil text not null,
  platform text not null check (platform in ('instagram','youtube','tiktok')),
  kullanici_adi text,                      -- @kullanici; null = Relay'de bağlı değil
  gorunen_ad text,
  aktif boolean not null default true,
  olusturma timestamptz not null default now(),
  unique (calisma_alani, kaynak_id)
);

create table if not exists public.paylasimlar (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  hesap uuid not null references public.hesaplar(id) on delete cascade,
  kaynak_id text not null,                 -- relay: "<dropId>|<platform>"
  drop_id text,
  baslik text,
  zaman timestamptz not null,
  yerel_gun date not null,                 -- çalışma alanının saat diliminde gün
  yerel_saat text,
  durum text not null,                     -- scheduled | publishing | published | failed | canceled
  url text,
  hata text,
  guncelleme timestamptz not null default now(),
  unique (calisma_alani, kaynak_id)
);
create index if not exists paylasimlar_gun on public.paylasimlar (calisma_alani, yerel_gun);

-- Claude (MCP) ve API erişimi için kişisel anahtarlar. Yalnız SHA-256 özeti saklanır.
create table if not exists public.api_anahtarlari (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete cascade,
  kullanici uuid not null references auth.users(id) on delete cascade,
  ad text not null,
  onek text not null,
  ozet text not null unique,
  yazabilir boolean not null default false, -- true: Claude planlayabilir/silebilir
  son_kullanim timestamptz,
  iptal timestamptz,
  olusturma timestamptz not null default now()
);

create table if not exists public.olaylar (
  id bigint generated always as identity primary key,
  calisma_alani uuid references public.calisma_alanlari(id) on delete cascade,
  kullanici uuid references auth.users(id) on delete set null,
  kaynak text not null default 'panel',    -- panel | claude | cron
  tur text not null,
  detay jsonb not null default '{}',
  zaman timestamptz not null default now()
);

-- Yardımcılar --------------------------------------------------------------
create or replace function public.yonetici_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select yonetici from profiller where id = auth.uid()), false)
$$;

create or replace function public.uye_mi(ca uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from uyeler where calisma_alani = ca and kullanici = auth.uid()) or public.yonetici_mi()
$$;

create or replace function public.yonetebilir_mi(ca uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from uyeler where calisma_alani = ca and kullanici = auth.uid() and rol in ('sahip','yonetici')) or public.yonetici_mi()
$$;

-- Yeni kullanıcı -> profil. İlk kayıt olan kişi platform yöneticisi olur.
create or replace function public.yeni_kullanici() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiller (id, email, ad, yonetici)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'ad', split_part(new.email, '@', 1)),
          not exists(select 1 from profiller));
  return new;
end $$;
drop trigger if exists yeni_kullanici on auth.users;
create trigger yeni_kullanici after insert on auth.users for each row execute function public.yeni_kullanici();

create or replace function public.calisma_alani_olustur(p_ad text) returns uuid
language plpgsql security definer set search_path = public as $$
declare yeni uuid;
begin
  if auth.uid() is null then raise exception 'giriş gerekli'; end if;
  insert into calisma_alanlari (ad, olusturan) values (p_ad, auth.uid()) returning id into yeni;
  insert into uyeler (calisma_alani, kullanici, rol) values (yeni, auth.uid(), 'sahip');
  return yeni;
end $$;

create or replace function public.daveti_kabul_et(p_kod text) returns uuid
language plpgsql security definer set search_path = public as $$
declare d davetler;
begin
  select * into d from davetler where kod = p_kod and kabul is null;
  if not found then raise exception 'Davet bulunamadı ya da kullanılmış'; end if;
  if lower(d.email) <> lower((select email from auth.users where id = auth.uid())) then
    raise exception 'Bu davet başka bir e-posta adresine gönderilmiş';
  end if;
  insert into uyeler (calisma_alani, kullanici, rol) values (d.calisma_alani, auth.uid(), d.rol)
    on conflict (calisma_alani, kullanici) do nothing;
  update davetler set kabul = now() where id = d.id;
  return d.calisma_alani;
end $$;

-- RLS -----------------------------------------------------------------------
alter table public.profiller enable row level security;
alter table public.calisma_alanlari enable row level security;
alter table public.uyeler enable row level security;
alter table public.davetler enable row level security;
alter table public.baglantilar enable row level security;
alter table public.hesaplar enable row level security;
alter table public.paylasimlar enable row level security;
alter table public.api_anahtarlari enable row level security;
alter table public.olaylar enable row level security;

create policy profil_oku on public.profiller for select using (
  id = auth.uid() or public.yonetici_mi()
  or exists(select 1 from uyeler a join uyeler b on a.calisma_alani = b.calisma_alani where a.kullanici = auth.uid() and b.kullanici = profiller.id));
create policy profil_guncelle on public.profiller for update using (id = auth.uid() or public.yonetici_mi())
  with check (public.yonetici_mi() or yonetici = false);

create policy ca_oku on public.calisma_alanlari for select using (public.uye_mi(id));
create policy ca_guncelle on public.calisma_alanlari for update using (public.yonetebilir_mi(id));
create policy ca_sil on public.calisma_alanlari for delete using (
  public.yonetici_mi() or exists(select 1 from uyeler where uyeler.calisma_alani = calisma_alanlari.id and kullanici = auth.uid() and rol = 'sahip'));

create policy uye_oku on public.uyeler for select using (public.uye_mi(calisma_alani));
create policy uye_guncelle on public.uyeler for update using (public.yonetici_mi() or (rol <> 'sahip' and public.yonetebilir_mi(calisma_alani)))
  with check (public.yonetici_mi() or (rol <> 'sahip' and public.yonetebilir_mi(calisma_alani)));
create policy uye_sil on public.uyeler for delete using (public.yonetici_mi() or (rol <> 'sahip' and (public.yonetebilir_mi(calisma_alani) or kullanici = auth.uid())));

create policy davet_oku on public.davetler for select using (public.yonetebilir_mi(calisma_alani));
create policy davet_ekle on public.davetler for insert with check (public.yonetebilir_mi(calisma_alani));
create policy davet_sil on public.davetler for delete using (public.yonetebilir_mi(calisma_alani));

-- Bağlantı satırını üyeler görür (şifreli anahtar sütunu aşağıda gizlenir), yalnız yöneticiler değiştirir.
create policy bag_oku on public.baglantilar for select using (public.uye_mi(calisma_alani));
create policy bag_yaz on public.baglantilar for all using (public.yonetebilir_mi(calisma_alani)) with check (public.yonetebilir_mi(calisma_alani));
revoke select on public.baglantilar from anon, authenticated;
grant select (id, calisma_alani, tur, ad, anahtar_son4, son_senk, son_hata, olusturma) on public.baglantilar to authenticated;

create policy hesap_oku on public.hesaplar for select using (public.uye_mi(calisma_alani));
create policy hesap_yaz on public.hesaplar for all using (public.yonetebilir_mi(calisma_alani)) with check (public.yonetebilir_mi(calisma_alani));

create policy pay_oku on public.paylasimlar for select using (public.uye_mi(calisma_alani));

create policy anahtar_oku on public.api_anahtarlari for select using (kullanici = auth.uid() or public.yonetebilir_mi(calisma_alani));
create policy anahtar_ekle on public.api_anahtarlari for insert with check (kullanici = auth.uid() and public.uye_mi(calisma_alani));
create policy anahtar_guncelle on public.api_anahtarlari for update using (kullanici = auth.uid() or public.yonetebilir_mi(calisma_alani));
revoke select on public.api_anahtarlari from anon, authenticated;
grant select (id, calisma_alani, kullanici, ad, onek, yazabilir, son_kullanim, iptal, olusturma) on public.api_anahtarlari to authenticated;

create policy olay_oku on public.olaylar for select using (public.yonetici_mi() or (calisma_alani is not null and public.uye_mi(calisma_alani)));
