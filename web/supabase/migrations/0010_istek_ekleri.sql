-- Video isteğine eklenen ürün fotoğrafları, örnek linkler ve hazır metin. Yalnız sunucu yazar (authenticated'a sütun izni bilerek verilmez). Canlıdaki eski kodu bozmaz.
alter table public.isler add column if not exists ekler jsonb not null default '{}';
-- Fotoğraflar: herkese kapalı depo, site ve üretim ajanı kısa süreli linkle açar.
insert into storage.buckets (id, name, public, file_size_limit) values ('istek-ekleri', 'istek-ekleri', false, 2097152) on conflict (id) do nothing;
