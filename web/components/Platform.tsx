const AD: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" };
export const platformAdi = (p: string) => AD[p] || p;

export function Platform({ ad }: { ad: string }) {
  return (
    <span className={"pl " + ad} role="img" aria-label={platformAdi(ad)}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        {ad === "instagram" && <><rect x="2" y="2" width="12" height="12" rx="3.6" /><circle cx="8" cy="8" r="2.8" /><circle cx="11.4" cy="4.6" r=".9" fill="currentColor" stroke="none" /></>}
        {ad === "youtube" && <path d="M5.5 3.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1l-7-4.4a.6.6 0 0 0-.9.5Z" fill="currentColor" stroke="none" />}
        {ad === "tiktok" && <path d="M9 2.5v7.7a2.4 2.4 0 1 1-2.4-2.4M9 2.5c.2 1.9 1.6 3.2 3.6 3.3" strokeLinecap="round" />}
      </svg>
    </span>
  );
}
