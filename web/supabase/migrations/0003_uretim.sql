-- Video üretim ajanı: konu seçimleri, ajan kuralları ve revize notları. Satırı olan çalışma alanında Üretim bölümü görünür.
create table if not exists public.uretim (
  calisma_alani uuid primary key references public.calisma_alanlari(id) on delete cascade,
  veri_adresi text not null check (veri_adresi like 'https://%/'),  -- ajanın yayınladığı veri.json, kapak/ ve video/ klasörü
  secim jsonb not null default '{"one":[],"atla":[],"ozel":[],"hemen":[]}',
  ayar jsonb not null default '{}',
  guncelleme timestamptz not null default now()
);
create table if not exists public.revizeler (
  id uuid primary key default gen_random_uuid(),
  calisma_alani uuid not null references public.uretim(calisma_alani) on delete cascade,
  video text not null check (char_length(video) <= 80),   -- "<marka>-<kod>"
  metin text not null check (char_length(metin) between 1 and 600),
  yazan uuid references auth.users(id) on delete set null,
  olusturma timestamptz not null default now()
);
create index if not exists revizeler_alan on public.revizeler (calisma_alani, olusturma);

alter table public.uretim enable row level security;
alter table public.revizeler enable row level security;
create policy uretim_oku on public.uretim for select using (public.uye_mi(calisma_alani));
create policy uretim_guncelle on public.uretim for update using (public.yonetebilir_mi(calisma_alani)) with check (public.yonetebilir_mi(calisma_alani));
create policy revize_oku on public.revizeler for select using (public.uye_mi(calisma_alani));
create policy revize_ekle on public.revizeler for insert with check (yazan = auth.uid() and public.yonetebilir_mi(calisma_alani));
create policy revize_sil on public.revizeler for delete using (public.yonetebilir_mi(calisma_alani));
revoke all on public.uretim, public.revizeler from anon, authenticated;
grant select, update (secim, ayar, guncelleme) on public.uretim to authenticated;
grant select, insert, delete on public.revizeler to authenticated;
grant all on public.uretim, public.revizeler to service_role;
