-- Doğrudan bağlı hesaplara site kendisi paylaşır (Relay yok). Plan, paylasimlar satırıdır: kaynak_id "plan:<uuid>", çıkınca "<platform>:<yayın kimliği>".
-- Yalnız sütun ekler; Relay satırlarında hepsi boş kalır, canlıdaki eski kodu bozmaz. Satırları yalnız sunucu yazar (0001).
alter table public.paylasimlar add column if not exists video text check (video like 'https://%');
alter table public.paylasimlar add column if not exists aciklama text check (char_length(aciklama) <= 5000);
alter table public.paylasimlar add column if not exists yapay boolean not null default false;  -- platformda "yapay zekâ" etiketi
alter table public.paylasimlar add column if not exists is_id uuid references public.isler(id) on delete set null;
alter table public.paylasimlar add column if not exists kap text;                              -- Instagram'da hazırlanan, henüz yayınlanmamış yükleme
create index if not exists paylasimlar_plan on public.paylasimlar (zaman) where kaynak_id like 'plan:%' and durum in ('scheduled','publishing');
