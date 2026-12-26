-- Ajans ekranı: içeriği, durumu ve platform yöneticisinin notları. Üçü de yalnız sunucudan okunur ve yazılır; tarayıcıya açık hiçbir yetki yoktur.
create table if not exists public.ajans_belgeler (
  ad text primary key check (ad in ('icerik','kayit','mudur','kaynak')),
  veri jsonb not null,
  guncelleme timestamptz not null default now()
);

create table if not exists public.ajans_notlar (
  id uuid primary key default gen_random_uuid(),
  kutu text not null check (kutu ~ '^[a-z0-9-]{1,40}$'),
  kutu_ad text not null check (char_length(kutu_ad) between 1 and 80),
  marka text check (marka ~ '^[a-z]{2}$'),
  tur text not null default 'not' check (tur in ('not','duzelt','onay')),
  metin text not null check (char_length(metin) between 1 and 1800),
  video text check (char_length(video) <= 80),
  surum text check (char_length(surum) <= 40),
  durum text not null default 'bekliyor' check (durum in ('bekliyor','iletildi','ajanda','soru','yapildi','reddedildi')),
  cevap text check (char_length(cevap) <= 1000),
  cevap_zamani timestamptz,
  yazan uuid references auth.users(id) on delete set null,
  zaman timestamptz not null default now(),
  -- Onay hangi videonun hangi sürümüne verildiğini hep söyler.
  constraint onay_videoya_bagli check (tur <> 'onay' or (video is not null and surum is not null))
);
create index if not exists ajans_notlar_zaman on public.ajans_notlar (zaman desc);

alter table public.ajans_belgeler enable row level security;
alter table public.ajans_notlar enable row level security;
revoke all on public.ajans_belgeler, public.ajans_notlar from anon, authenticated;
grant all on public.ajans_belgeler, public.ajans_notlar to service_role;

-- Onay bekleyen videolar ve kapaklar: herkese kapalı depo, site kısa süreli linkle açar.
insert into storage.buckets (id, name, public, file_size_limit) values ('ajans', 'ajans', false, 5242880) on conflict (id) do nothing;
