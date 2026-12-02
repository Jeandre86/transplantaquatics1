import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Globe2, HeartHandshake, Trophy, UsersRound } from 'lucide-react';
import PageHeading from '../components/PageHeading';
import SectionHeader from '../components/SectionHeader';
import PartnerDisclosure from '../components/PartnerDisclosure';
import { PARTNERS } from '../data/partners';
import type { Partner, PartnerCategory } from '../types/partner';
import { supabase } from '../lib/supabase';

const PARTNER_CATEGORIES: PartnerCategory[] = ['Partners', 'High Performance Partners', 'Event Partners', 'Collaborations'];

const WELCOME_GROUPS = [
  { icon: Trophy, title: 'Sport organisations', copy: 'Federations, event organisers and swimming bodies.' },
  { icon: HeartHandshake, title: 'Transplant community', copy: 'Clubs, charities and organisations supporting recipients and donors.' },
  { icon: UsersRound, title: 'Health & wellbeing', copy: 'Teams helping people stay active, connected and informed.' },
  { icon: Globe2, title: 'Supporters & sponsors', copy: 'Businesses and individuals ready to help the community grow.' },
];

export default function PartnersPage() {
  const [partners, setPartners] = useState<Partner[]>(PARTNERS);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.from('site_partners').select('slug,name,category,tagline,description,website,website_label,logo_url,logo_alt,is_published').eq('is_published', true).order('sort_order').then(({ data }) => {
      if (!active || !data?.length) return;
      setPartners(data.map(row => ({ slug: row.slug, name: row.name, category: row.category, tagline: row.tagline, description: row.description, website: row.website, websiteLabel: row.website_label, logo: row.logo_url, logoAlt: row.logo_alt })) as Partner[]);
    });
    return () => { active = false; };
  }, []);
  return <div className="bg-[var(--paper)]">
    <PageHeading eyebrow="About Transplant Aquatics" title="Partners" description="We welcome organisations that want to support transplant swimming." />
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
      <section className="grid gap-6 border-b border-[var(--border)] pb-8 sm:gap-10 md:grid-cols-2" aria-label="Working together">
        <div><p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-dark)]">Working together</p><h2 className="mt-3 max-w-xl text-2xl font-extrabold leading-tight tracking-tight text-[var(--ink)] sm:text-3xl md:text-4xl">Partnerships help transplant swimming reach further.</h2></div>
        <div className="space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          <p>Transplant Aquatics is a growing platform for the swimmers, clubs and stories around transplant swimming. We welcome conversations with organisations that share an interest in the sport and the people who make it special.</p>
          <p>We’re starting by recognising the World Transplant Games Federation and its central role in the international Games and transplant sport.</p>
        </div>
      </section>

      {partners.length > 0 && <section className="border border-[var(--border)] bg-white p-5 sm:p-7" aria-label="Partner logos">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PARTNER_CATEGORIES.map(category => {
            const items = partners.filter(partner => partner.category === category);
            if (!items.length) return null;
            return <div key={category}>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-dark)]">{category}</p>
              <div className="mt-3 grid gap-3">{items.map(partner => <Link key={partner.slug} to={`/partners/${partner.slug}`} aria-label={`View details for ${partner.name}`} className="flex min-h-[84px] w-full items-center justify-center border border-[var(--border)] p-3 transition-colors duration-150 ease-out hover:border-[var(--accent-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-dark)]">
                <img src={partner.logo} alt={partner.logoAlt} className="h-auto max-h-14 w-[210px] max-w-full object-contain" width="300" height="74" />
              </Link>)}</div>
            </div>;
          })}
        </div>
      </section>}

      <section aria-labelledby="partners-welcome-title">
        <SectionHeader eyebrow="Partners are welcome" title="Help us make the sport easier to discover and support." subtitle="We’re open to conversations with groups and businesses whose work can strengthen the transplant swimming community." />
        <div className="mt-5 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
          {WELCOME_GROUPS.map(({ icon: Icon, title, copy }) => <div key={title} className="bg-white p-4 sm:p-5"><Icon size={18} strokeWidth={1.7} className="text-[var(--accent-dark)]" aria-hidden="true" /><h3 className="mt-3 text-sm font-bold text-[var(--ink)]">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{copy}</p></div>)}
        </div>
      </section>

      <section className="grid gap-6 bg-[var(--navy)] p-5 text-white sm:p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="max-w-2xl"><p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">Start a conversation</p><h2 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Interested in supporting transplant swimming?</h2><p className="mt-2 text-sm leading-relaxed text-white/70">We’d be glad to hear from organisations interested in working with Transplant Aquatics as the platform and community develop.</p></div>
        <div className="flex flex-wrap gap-2"><Link to="/about/contact-us" className="inline-flex min-h-10 items-center gap-2 bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--navy)] transition-colors duration-150 ease-out hover:bg-white">Contact us<ArrowRight size={14} /></Link><Link to="/clubs" className="inline-flex min-h-10 items-center gap-2 border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 ease-out hover:border-[var(--accent)] hover:text-[var(--accent)]">Explore the community</Link></div>
      </section>

      <PartnerDisclosure />
    </div>
  </div>;
}
