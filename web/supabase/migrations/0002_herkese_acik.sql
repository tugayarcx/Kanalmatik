-- Girişsiz, yalnız görüntüleme: açık işaretli tek çalışma alanı sitenin ana sayfasında görünür.
alter table public.calisma_alanlari add column if not exists herkese_acik boolean not null default false;
create unique index if not exists tek_acik_alan on public.calisma_alanlari (herkese_acik) where herkese_acik;

-- Bayrağı yalnız sunucu (platform yöneticisi kontrolünden sonra) değiştirebilir.
revoke update on public.calisma_alanlari from anon, authenticated;
grant update (ad, hedef_gun, saat_dilimi) on public.calisma_alanlari to authenticated;
