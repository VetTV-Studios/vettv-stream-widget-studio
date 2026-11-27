// Minimal RSS 2.0 / Atom parser for the News Ticker template (titles + links + dates).
export interface FeedItem { title: string; url: string; at: string | null }

function decode(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

export function parseFeed(xml: string, limit = 15): { title: string; items: FeedItem[] } {
  const isAtom = /<feed[\s>]/.test(xml) && /<entry[\s>]/.test(xml);
  const chan = xml.match(/<title[^>]*>([\s\S]*?)<\/title>/);
  const title = chan ? decode(chan[1]) : '';
  const tag = isAtom ? 'entry' : 'item';
  const items: FeedItem[] = [];
  for (const [, e] of xml.matchAll(new RegExp(`<${tag}[\\s>]([\\s\\S]*?)<\\/${tag}>`, 'g'))) {
    const t = e.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    if (!t) continue;
    const link = isAtom ? (e.match(/<link[^>]*href="([^"]+)"/) || [])[1] : decode((e.match(/<link>([\s\S]*?)<\/link>/) || [, ''])[1] as string);
    const at = (e.match(/<(?:updated|published|pubDate|dc:date)>([^<]+)</) || [])[1] || null;
    items.push({ title: decode(t[1]), url: link || '', at: at ? (Number.isNaN(Date.parse(at)) ? null : new Date(at).toISOString()) : null });
    if (items.length >= limit) break;
  }
  return { title, items };
}
