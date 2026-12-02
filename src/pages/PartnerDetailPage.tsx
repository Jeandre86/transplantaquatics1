import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, Handshake } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Eyebrow from '../components/Eyebrow';
import PartnerDisclosure from '../components/PartnerDisclosure';
import { getPartner } from '../data/partners';
import type { Partner } from '../types/partner';
import { supabase } from '../lib/supabase';

export default function PartnerDetailPage() {
  const { slug = '' } = useParams();
  const [partner, setPartner] = useState<Partner | undefined>(() => getPartner(slug));
  const [loading, setLoading] = useState(Boolean(supabase));
  const websiteUrl = partner?.slug === 'world-transplant-games-federation' ? 'https://wtgf.org/' : partner?.website;
  useEffect(() => {
    setPartner(getPartner(slug));
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    let active = true;
    void supabase.from('site_partners').select('slug,name,category,tagline,description,website,website_label,logo_url,logo_alt').eq('slug', slug).eq('is_published', true).maybeSingle().then(({ data }) => {
      if (active && data) setPartner({ slug: data.slug, name: data.name, category: data.category, tagline: data.tagline, description: data.description, website: data.website, websiteLabel: data.website_label, logo: data.logo_url, logoAlt: data.logo_alt } as Partner);
      if (active) setLoading(false);
    }, () => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (!partner && loading) return <div className="min-h-72 bg-[var(--paper)]" aria-label="Loading partner details" />;
  if (!partner) return <div className="bg-[var(--paper)] px-4 py-12"><div className="mx-auto max-w-7xl"><EmptyState title="Partner not found" subtitle="This partner page may have moved or the address may be incorrect." action={<Link to="/partners" className="text-sm font-semibold text-[var(--accent-dark)] hover:underline">Back to partners</Link>} /></div></div>;

  return <div className="bg-[var(--paper)]">
    <section className="ta-page-top border-b border-[var(--navy-light)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 md:py-16">
        <Link to="/partners" className="mb-8 inline-flex items-center gap-2 text-sm text-white/75 transition-colors hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"><ArrowLeft size={16} aria-hidden="true" />All partners</Link>
        <Eyebrow color="accent" onDark>More</Eyebrow>
        <h1 className="mt-4 max-w-5xl text-4xl font-extrabold leading-[1.08] tracking-tight text-[var(--ink-on-dark)] sm:text-5xl lg:text-6xl">Partners</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--muted-on-dark)] sm:text-base">We welcome organisations that want to support transplant swimming.</p>
      </div>
    </section>
    <div className="mx-auto max-w-7xl space-y-9 px-4 py-7 sm:px-6 sm:py-9">
      <section aria-label={`${partner.name} logo`}>
        <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-dark)]">{partner.category}</p>
        <div className="my-[70px] flex justify-center"><img src={partner.logo} alt={partner.logoAlt} className="h-auto max-h-28 w-[min(100%,420px)] object-contain" width="600" height="150" /></div>
      </section>

      <section className="grid overflow-hidden border border-[var(--border)] bg-white md:grid-cols-[minmax(0,1fr)_205px]" aria-label={`${partner.name} details`}>
        <div className="p-4 sm:p-6">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-dark)]">Featured organisation</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">{partner.name}</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">{partner.description.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
          {websiteUrl && <div className="mt-5"><a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 bg-[var(--navy)] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 ease-out hover:bg-[var(--accent-dark)]">{websiteUrl}<ExternalLink size={15} /></a></div>}
        </div>
        <aside className="flex flex-col justify-between gap-5 bg-[var(--navy)] p-4 text-white sm:p-5">
          <div><Handshake size={18} strokeWidth={1.6} className="text-[var(--accent)]" aria-hidden="true" /><p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">Why we’re featuring them</p><p className="mt-2 text-sm font-semibold leading-snug">{partner.tagline}</p></div>
          <p className="border-t border-white/15 pt-3 text-xs leading-relaxed text-white/60">This page shares information about this organisation. Its inclusion does not imply an endorsement or formal partnership.</p>
        </aside>
      </section>

      <section className="grid gap-4 bg-[var(--navy)] p-4 text-white sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="max-w-2xl"><p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">Start a conversation</p><h2 className="mt-2 text-xl font-bold leading-tight sm:text-2xl">Interested in supporting transplant swimming?</h2><p className="mt-2 text-sm leading-relaxed text-white/70">We’d be glad to hear from organisations interested in working with Transplant Aquatics as the platform and community develop.</p></div>
        <div className="flex flex-wrap gap-2"><Link to="/about/contact-us" className="inline-flex min-h-10 items-center gap-2 bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--navy)] transition-colors duration-150 ease-out hover:bg-white">Contact us<ArrowRight size={14} /></Link><Link to="/clubs" className="inline-flex min-h-10 items-center border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 ease-out hover:border-[var(--accent)] hover:text-[var(--accent)]">Explore the community</Link></div>
      </section>

      <PartnerDisclosure />
    </div>
  </div>;
}
