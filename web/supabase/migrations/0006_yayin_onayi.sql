-- Hazır videoyu platform yöneticisi izler: ya yayına onay verir ya düzeltme ister. İkisini de sunucu yazar, ajan okur.
alter table public.isler add column if not exists yayin_onayi timestamptz;
alter table public.isler add column if not exists duzeltme text check (char_length(duzeltme) <= 600);
