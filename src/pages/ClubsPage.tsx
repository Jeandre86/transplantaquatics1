import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { getFlagEmoji } from '../lib/utils';
import PageHeading from '../components/PageHeading';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';
import { SkeletonTable } from '../components/Skeleton';
import { getClubLogoUrl, loadClubRecords, type ClubRecord } from '../lib/clubs';
import { describeSupabaseError } from '../lib/supabase';

type ListedClub = { id: string; slug: string; name: string; country: string; countryCode: string; city: string; logoUrl: string | null };
const PAGE_SIZE = 10;
const filterControlClass = 'h-10 border border-[var(--border)] bg-white px-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent-dark)]';

export default function ClubsPage() {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [liveClubs, setLiveClubs] = useState<ClubRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    loadClubRecords()
      .then(rows => { if (active) { setLiveClubs(rows); setLoadError(''); } })
      .catch(reason => { if (active) { setLiveClubs([]); setLoadError(describeSupabaseError(reason)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const allClubs: ListedClub[] = liveClubs.map(club => ({
    id: club.id, slug: club.slug, name: club.name, country: club.country,
    countryCode: club.country_code ?? '', city: club.city, logoUrl: getClubLogoUrl(club),
  }));
  const countries = useMemo(() => [...new Set(allClubs.map(club => club.country).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [allClubs]);
  const filtered = allClubs.filter(club => {
    const matchesCountry = countryFilter === 'All' || club.country === countryFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [club.name, club.country, club.city].some(value => value.toLowerCase().includes(query));
    return matchesCountry && matchesSearch;
  });
  useEffect(() => setPage(1), [search, countryFilter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageClubs = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const clubCountLabel = `${allClubs.length} ${allClubs.length === 1 ? 'club' : 'clubs'} registered worldwide · Find your nearest club`;
  const clearFilters = () => { setSearch(''); setCountryFilter('All'); };

  return (
    <div className="bg-[var(--paper)]">
      <PageHeading eyebrow="Club directory" title="Find your swim community." description="Explore transplant swim clubs around the world." />

      <section className="ta-filter-bar-full-bleed h-24 border-y border-[var(--border)] bg-white flex items-center" aria-label="Search and filter clubs">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
            <div className="relative min-w-[200px] flex-1 lg:min-w-0">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search club or city" aria-label="Search club or city" className={`w-full pl-9 ${filterControlClass}`} />
            </div>
            <label className={`inline-flex shrink-0 items-center gap-1.5 ${filterControlClass}`}>
              <span className="text-[var(--muted)]">Country:</span>
              <select value={countryFilter} onChange={event => setCountryFilter(event.target.value)} className="min-w-0 bg-transparent pr-1 font-medium outline-none" aria-label="Filter clubs by country">
                <option value="All">All</option>{countries.map(country => <option key={country} value={country}>{country}</option>)}
              </select>
            </label>
            {(search || countryFilter !== 'All') && <Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-7 pb-12 sm:px-6 sm:py-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--ink)]" aria-live="polite">{loading ? 'Loading clubs…' : `${filtered.length} ${filtered.length === 1 ? 'club' : 'clubs'} found`}</h2>
          {!loading && <p className="text-xs text-[var(--muted)]">{clubCountLabel}</p>}
        </div>
        {loading ? <SkeletonTable rows={6} columns={3} />
          : loadError ? <EmptyState title="Club listings are unavailable" subtitle={`We couldn’t load the club directory. ${loadError}`} />
          : filtered.length === 0 ? <EmptyState title={allClubs.length ? 'No clubs match your search' : 'No clubs registered yet'} subtitle={allClubs.length ? 'Try a different club, city or country, or clear your filters.' : 'If you train with a transplant swim group, invite them to register so others nearby can find it.'} action={(search || countryFilter !== 'All') ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button> : undefined} />
          : <>
            <div className="ta-table-shell">
              <div className="ta-table-header grid grid-cols-[minmax(0,1fr)_28px] items-center gap-3 px-3 py-3 font-mono text-[10px] font-semibold uppercase tracking-widest sm:grid-cols-[minmax(200px,1.6fr)_minmax(150px,1.2fr)_28px] sm:gap-4 sm:px-5 sm:text-xs">
                <span>Club</span><span className="hidden sm:block">Location</span><span aria-hidden="true" />
              </div>
              <div>{pageClubs.map(club => <Link key={club.id} to={`/clubs/${club.slug}`} className="ta-table-row group grid grid-cols-[minmax(0,1fr)_28px] items-center gap-3 px-3 py-5 no-underline sm:grid-cols-[minmax(200px,1.6fr)_minmax(150px,1.2fr)_28px] sm:gap-4 sm:px-5">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white font-mono text-xs font-bold text-[var(--navy)]" aria-hidden="true">{club.logoUrl ? <img src={club.logoUrl} alt="" className="h-full w-full rounded-full object-contain p-0.5" /> : club.name.split(' ').map(word => word[0]).join('').slice(0, 3).toUpperCase()}</span>
                  <span className="min-w-0"><span className="block truncate text-base font-semibold text-[var(--ink)] group-hover:text-[var(--accent-dark)]">{club.name}</span><span className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-sm text-[var(--muted)] sm:hidden"><span className="ta-table-flag shrink-0">{getFlagEmoji(club.countryCode)}</span><span className="truncate">{[club.city, club.country].filter(Boolean).join(', ')}</span></span></span>
                </span>
                <span className="hidden min-w-0 truncate text-sm text-[var(--muted)] sm:block"><span className="ta-table-flag mr-2 align-middle" aria-hidden="true">{getFlagEmoji(club.countryCode)}</span>{[club.city, club.country].filter(Boolean).join(', ')}</span>
                <span className="flex justify-end text-[var(--muted)] transition-colors group-hover:text-[var(--accent-dark)]"><ArrowRight size={20} aria-hidden="true" /></span>
              </Link>)}</div>
            </div>
            {filtered.length > PAGE_SIZE && <Pagination page={page} pageCount={pageCount} onPageChange={setPage} label="Club pages" />}
          </>}

        <section className="mt-9 grid gap-5 bg-[var(--navy)] p-5 text-white sm:p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="max-w-2xl"><p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">Grow the community</p><h2 className="mt-2 text-xl font-bold sm:text-2xl">Run a club? Register it.</h2><p className="mt-2 text-sm leading-relaxed text-white/70">Tell swimmers about your club, where you train and how to get in touch.</p></div>
          <Link to="/join" className="inline-flex min-h-10 items-center justify-center gap-2 bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--navy)] transition-colors hover:bg-white">Register your club<ArrowRight size={15} /></Link>
        </section>
      </section>
    </div>
  );
}
