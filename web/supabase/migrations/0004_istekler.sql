-- Her çalışma alanının kendi marka bilgisi ve video istekleri (promptları) olur. Platform yöneticisi onaylamadan hiçbiri üretime girmez.
alter table public.uretim alter column veri_adresi drop not null;  -- boş: alanın yayınlanan üretim durumu yok, yalnız istekleri var
alter table public.uretim add column if not exists marka jsonb not null default '{}';         -- onaylı, ajanın okuduğu
alter table public.uretim add column if not exists marka_taslak jsonb;                         -- onay bekleyen değişiklik

create or replace function public.uretim_ac() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into uretim (calisma_alani) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists uretim_ac on public.calisma_alanlari;
create trigger uretim_ac after insert on public.calisma_alanlari for each row execute function public.uretim_ac();
insert into public.uretim (calisma_alani) select id from public.calisma_alanlari on conflict do nothing;

create table if not exists public.isler (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.uretim(calisma_alani) on delete cascade,
  baslik text not null check (char_length(baslik) between 1 and 120),
  prompt text not null check (char_length(prompt) between 1 and 6000),
  diller text[] not null default '{tr}',
  istenen_gun date,
  durum text not null default 'bekliyor' check (durum in ('bekliyor','onaylandi','yapiliyor','hazir','planlandi','yayinda','reddedildi')),
  kredi_sinir int check (kredi_sinir between 0 and 1000),
  onaylayan uuid references auth.users(id) on delete set null,
  onay_zamani timestamptz,
  onizleme text check (onizleme like 'https://%'),
  cevap text check (char_length(cevap) <= 1000),
  yazan uuid references auth.users(id) on delete set null,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  -- Onaysız iş üretim durumlarına geçemez.
  constraint onaysiz_uretim_yok check (durum in ('bekliyor','reddedildi') or (onay_zamani is not null and kredi_sinir is not null))
);
create index if not exists isler_alan on public.isler (calisma_alani, olusturma);

-- Harcanan her kredi alan alan yazılır; ileride ücretlendirmenin temeli.
create table if not exists public.kredi_hareketleri (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.calisma_alanlari(id) on delete restrict,
  is_id uuid references public.isler(id) on delete set null,
  kredi numeric(10,2) not null,
  saglayici text not null,
  aciklama text,
  zaman timestamptz not null default now()
);
create index if not exists kredi_alan on public.kredi_hareketleri (calisma_alani, zaman);

create or replace view public.kredi_ozeti with (security_invoker = true) as
  select calisma_alani, is_id, sum(kredi) as kredi from public.kredi_hareketleri group by 1, 2;

-- Üretim ajanının bütün alanları okuyan anahtarı; yalnız platform yöneticisi üretir.
alter table public.api_anahtarlari add column if not exists ajan boolean not null default false;

-- Bir Relay bağlantısının kanalları alanlara bölünebilir.
alter table public.baglantilar add column if not exists kopya uuid references public.baglantilar(id) on delete set null; -- anahtarın asıl bağlantısı
alter table public.baglantilar add column if not exists kanallar text[];                       -- null: hepsi
alter table public.baglantilar add column if not exists haric text[] not null default '{}';

alter table public.isler enable row level security;
alter table public.kredi_hareketleri enable row level security;
create policy is_oku on public.isler for select using (public.uye_mi(calisma_alani));
create policy is_ekle on public.isler for insert with check (yazan = auth.uid() and public.uye_mi(calisma_alani));
create policy is_sil on public.isler for delete using (durum in ('bekliyor','reddedildi') and (yazan = auth.uid() or public.yonetebilir_mi(calisma_alani)));
create policy kredi_oku on public.kredi_hareketleri for select using (public.uye_mi(calisma_alani));
revoke all on public.isler, public.kredi_hareketleri, public.kredi_ozeti from anon, authenticated;
grant select, delete, insert (calisma_alani, baslik, prompt, diller, istenen_gun, yazan) on public.isler to authenticated;
grant select on public.kredi_hareketleri, public.kredi_ozeti to authenticated;
grant all on public.isler, public.kredi_hareketleri to service_role;
grant select on public.kredi_ozeti to service_role;

-- Konu seçimi, ajan kuralları ve revize de kredi harcatabilir: yalnız platform yöneticisi yazar.
drop policy if exists uretim_guncelle on public.uretim;
create policy uretim_guncelle on public.uretim for update using (public.yonetici_mi()) with check (public.yonetici_mi());
drop policy if exists revize_ekle on public.revizeler;
create policy revize_ekle on public.revizeler for insert with check (yazan = auth.uid() and public.yonetici_mi());
drop policy if exists revize_sil on public.revizeler;
create policy revize_sil on public.revizeler for delete using (public.yonetici_mi());

-- Yöneticiler API'yi doğrudan çağırıp anahtarın kanal sınırını, hesabın kaynağını ya da bir anahtarın yetkisini değiştiremesin. Bunları sunucu yazar.
revoke insert, update, delete on public.baglantilar from anon, authenticated;
revoke insert, update, delete on public.hesaplar from anon, authenticated;
grant update (gorunen_ad, aktif) on public.hesaplar to authenticated;
revoke insert, update, delete on public.api_anahtarlari from anon, authenticated;
grant update (iptal), select (ajan) on public.api_anahtarlari to authenticated;
drop policy if exists anahtar_guncelle on public.api_anahtarlari;
create policy anahtar_guncelle on public.api_anahtarlari for update using (not ajan and (kullanici = auth.uid() or public.yonetebilir_mi(calisma_alani)));
