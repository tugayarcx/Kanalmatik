-- Higgsfield (görüntü) ve ElevenLabs (ses) kredileri farklı değerde: ayrı toplanır. İstek sınırı görüntü kredisidir.
alter table public.kredi_hareketleri add constraint saglayici_belli check (saglayici in ('higgsfield','elevenlabs'));
create or replace view public.kredi_ozeti with (security_invoker = true) as
  select calisma_alani, is_id,
    coalesce(sum(kredi) filter (where saglayici = 'higgsfield'), 0) as kredi,
    coalesce(sum(kredi) filter (where saglayici = 'elevenlabs'), 0) as ses
  from public.kredi_hareketleri group by 1, 2;
