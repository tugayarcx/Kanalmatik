-- Instagram ve YouTube hesapları Relay olmadan da bağlanabilir: her hesap kendi izniyle ayrı bir bağlantı satırıdır.
-- İzin (jeton) sifreli_anahtar sütununda, Relay anahtarıyla aynı şifrelemeyle durur. Canlıdaki eski kodu bozmaz.
alter table public.baglantilar drop constraint if exists baglantilar_tur_check;
alter table public.baglantilar add constraint baglantilar_tur_check check (tur in ('relay','instagram','youtube'));
alter table public.baglantilar add column if not exists dis_kimlik text;       -- Instagram hesabının ya da YouTube kanalının kimliği
alter table public.baglantilar add column if not exists uygulama_kimlik text;  -- Instagram'ın izin kaldırma ve silme bildirimlerinde kullandığı kimlik
alter table public.baglantilar add column if not exists bitis timestamptz;     -- iznin bittiği an (Instagram, 60 gün); eşitleme yeniler
alter table public.baglantilar drop constraint if exists dogrudan_kimlikli;
alter table public.baglantilar add constraint dogrudan_kimlikli check (tur = 'relay' or dis_kimlik is not null);
-- Aynı hesap bir alana iki kez eklenmez; yeniden bağlanınca izni yenilenir. Relay satırlarında kimlik boş olduğu için onları etkilemez.
create unique index if not exists baglantilar_dogrudan on public.baglantilar (calisma_alani, tur, dis_kimlik);
