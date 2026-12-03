import { useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import EmptyState from './EmptyState';
import { describeSupabaseError, supabase } from '../lib/supabase';
import type { PartnerCategory } from '../types/partner';

type PartnerRow = { id: string; slug: string; name: string; category: PartnerCategory; tagline: string; description: string[]; website: string; website_label: string; logo_url: string; logo_alt: string; is_published: boolean; sort_order: number };
const categories: PartnerCategory[] = ['Partners', 'High Performance Partners', 'Event Partners', 'Collaborations'];
const blank = (): Omit<PartnerRow, 'id'> => ({ slug: '', name: '', category: 'Partners', tagline: '', description: [], website: '', website_label: 'Visit website', logo_url: '', logo_alt: '', is_published: true, sort_order: 0 });
const input = 'mt-2 w-full border border-[var(--navy-light)] bg-[var(--navy)] px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]';

export default function AdminPartnersManager() {
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [form, setForm] = useState<Omit<PartnerRow, 'id'>>(blank());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const logoFileInput = useRef<HTMLInputElement>(null);

  const load = async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await supabase.from('site_partners').select('id,slug,name,category,tagline,description,website,website_label,logo_url,logo_alt,is_published,sort_order').order('category').order('sort_order').order('name');
    if (queryError) setError(`${describeSupabaseError(queryError)}. Apply supabase/migrations/20261202180000_admin_partner_management.sql in Supabase, then refresh.`);
    else { setRows((data ?? []) as PartnerRow[]); setError(''); }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const update = (changes: Partial<Omit<PartnerRow, 'id'>>) => setForm(current => ({ ...current, ...changes }));
  const reset = () => { setForm(blank()); setEditingId(null); setNotice(''); };
  const uploadLogo = async (file?: File) => {
    if (!file) return;
    if (!supabase) { setError('Supabase is not configured.'); return; }
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) { setError('Choose a JPG, PNG, WebP or SVG image.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('The image must be 5 MB or smaller.'); return; }
    setUploadingLogo(true); setError(''); setNotice('');
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-|-$/g, '') || 'partner-logo';
    const path = `${crypto.randomUUID()}-${safeName}`;
    const { data, error: uploadError } = await supabase.storage.from('partner-logos').upload(path, file, { contentType: file.type, cacheControl: '3600', upsert: false });
    if (uploadError) {
      setError(`${describeSupabaseError(uploadError)}. Apply supabase/migrations/20261203100000_partner_logo_storage.sql in Supabase, then try again.`);
    } else {
      const { data: publicData } = supabase.storage.from('partner-logos').getPublicUrl(data.path);
      update({ logo_url: publicData.publicUrl, logo_alt: form.name.trim() });
      setNotice('Image uploaded. Its public URL is now in the image URL field.');
    }
    setUploadingLogo(false);
    if (logoFileInput.current) logoFileInput.current.value = '';
  };
  const save = async () => {
    if (!supabase) return;
    const slug = form.slug.trim() || form.name.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!form.name.trim() || !slug || !form.logo_url.trim()) { setError('Add a partner name and logo URL before saving.'); return; }
    setSaving(true); setError(''); setNotice('');
    const values = { ...form, slug, name: form.name.trim(), tagline: form.tagline.trim(), description: form.description.map(text => text.trim()).filter(Boolean), website: form.website.trim(), website_label: form.website_label.trim() || 'Visit website', logo_url: form.logo_url.trim(), logo_alt: form.logo_alt.trim() || form.name.trim(), updated_at: new Date().toISOString() };
    const response = editingId ? await supabase.from('site_partners').update(values).eq('id', editingId) : await supabase.from('site_partners').insert(values);
    if (response.error) setError(describeSupabaseError(response.error));
    else { setNotice(`${form.name.trim()} saved.`); reset(); await load(); }
    setSaving(false);
  };
  const remove = async (row: PartnerRow) => {
    if (!supabase || !window.confirm(`Delete ${row.name} from the Partners page?`)) return;
    const { error: deleteError } = await supabase.from('site_partners').delete().eq('id', row.id);
    if (deleteError) setError(describeSupabaseError(deleteError));
    else { setNotice(`${row.name} deleted.`); if (editingId === row.id) reset(); await load(); }
  };

  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.8fr)]">
    <section className="border" style={{ borderColor: 'var(--navy-light)', backgroundColor: 'var(--navy-mid)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--navy-light)] px-4 py-4 sm:px-5"><div><h2 className="font-bold text-white">Partner listings</h2><p className="mt-1 text-xs text-white/50">Published logos appear on the public Partners page.</p></div><button type="button" onClick={reset} className="inline-flex items-center gap-2 bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--navy)]"><Plus size={14} />Add partner</button></div>
      {error && <p role="alert" className="m-4 border border-red-300/30 bg-red-950/20 p-3 text-xs leading-5 text-red-200">{error}</p>}{notice && <p role="status" className="m-4 border border-emerald-300/20 bg-emerald-950/20 p-3 text-xs text-emerald-200">{notice}</p>}
      {loading ? <p className="p-5 text-sm text-white/50">Loading partners…</p> : rows.length ? <div className="divide-y divide-[var(--navy-light)]">{rows.map(row => <article key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5"><img src={row.logo_url} alt="" className="h-12 w-24 shrink-0 border border-[var(--navy-light)] bg-white object-contain p-1" /><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-white">{row.name}</p><p className="mt-1 text-xs text-white/45">{row.category} · {row.is_published ? 'Published' : 'Hidden'}</p></div><button type="button" onClick={() => { setEditingId(row.id); setForm({ ...row }); setError(''); }} aria-label={`Edit ${row.name}`} className="inline-flex h-9 w-9 items-center justify-center border border-[var(--navy-light)] text-white/70 hover:border-[var(--accent)] hover:text-[var(--accent)]"><Pencil size={14} /></button><button type="button" onClick={() => void remove(row)} aria-label={`Delete ${row.name}`} className="inline-flex h-9 w-9 items-center justify-center border border-[var(--navy-light)] text-white/70 hover:border-red-300 hover:text-red-200"><Trash2 size={14} /></button></article>)}</div> : <div className="p-5"><EmptyState title="No partners added" subtitle="Add a partner to introduce them on the public site." onDark /></div>}
    </section>
    <section className="border p-4 sm:p-5" style={{ borderColor: 'var(--navy-light)', backgroundColor: 'var(--navy-mid)' }}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--navy-light)] pb-4"><div><p className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent)]">{editingId ? 'Edit listing' : 'New listing'}</p><h2 className="mt-1 font-bold text-white">{editingId ? form.name || 'Partner' : 'Add a partner'}</h2></div>{editingId && <button type="button" onClick={reset} aria-label="Cancel editing" className="text-white/50 hover:text-white"><X size={17} /></button>}</div>
      <div className="mt-4 grid gap-3">
        <label className="text-xs font-semibold text-white/65">Name<input className={input} value={form.name} onChange={event => update({ name: event.target.value })} /></label>
        <label className="text-xs font-semibold text-white/65">Category<select className={input} value={form.category} onChange={event => update({ category: event.target.value as PartnerCategory })}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <div>
          <label htmlFor="partner-logo-upload" className="mb-2 block text-xs font-semibold text-white/65">Company image</label>
          <input ref={logoFileInput} id="partner-logo-upload" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={event => void uploadLogo(event.target.files?.[0])} disabled={uploadingLogo} className="block w-full cursor-pointer border border-[var(--navy-light)] bg-[var(--navy)] text-sm text-white file:mr-3 file:border-0 file:bg-white/10 file:px-3 file:py-2.5 file:text-xs file:font-semibold file:text-white hover:file:bg-white/15 disabled:opacity-50" />
          <p className="mt-1 text-[11px] text-white/40">JPG, PNG, WebP or SVG · up to 5 MB</p>
          {uploadingLogo && <p role="status" className="mt-2 text-xs text-[var(--accent)]">Uploading image…</p>}
        </div>
        <label className="text-xs font-semibold text-white/65">Company image URL<input className={input} type="url" value={form.logo_url} onChange={event => update({ logo_url: event.target.value })} placeholder="The uploaded image URL will appear here" /></label>
        {form.logo_url && <div className="flex items-center gap-3 border border-[var(--navy-light)] bg-[var(--navy)] p-3"><img src={form.logo_url} alt={form.logo_alt || form.name || 'Company logo preview'} className="h-12 w-24 shrink-0 bg-white object-contain p-1" /><span className="min-w-0 break-all text-xs text-white/55">{form.logo_url}</span></div>}
        <label className="text-xs font-semibold text-white/65">Short description<textarea className={input} rows={2} value={form.tagline} onChange={event => update({ tagline: event.target.value })} /></label>
        <label className="text-xs font-semibold text-white/65">Details<textarea className={input} rows={5} value={form.description.join('\n\n')} onChange={event => update({ description: event.target.value.split(/\n\s*\n/) })} placeholder="Separate paragraphs with a blank line" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-white/65">Website URL<input className={input} type="url" value={form.website} onChange={event => update({ website: event.target.value })} placeholder="https://…" /></label><label className="text-xs font-semibold text-white/65">Website button label<input className={input} value={form.website_label} onChange={event => update({ website_label: event.target.value })} /></label></div>
        <label className="inline-flex items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={form.is_published} onChange={event => update({ is_published: event.target.checked })} className="accent-[var(--accent)]" />Show this partner publicly</label>
      </div>
      <div className="mt-5 flex justify-end border-t border-[var(--navy-light)] pt-4"><button type="button" onClick={() => void save()} disabled={saving || uploadingLogo} className="inline-flex items-center gap-2 bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--navy)] disabled:opacity-40"><Save size={15} />{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add partner'}</button></div>
    </section>
  </div>;
}
