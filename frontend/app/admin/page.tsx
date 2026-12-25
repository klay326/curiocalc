'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, type Calculator, type CalcRequest, type EditSuggestion, type AdminStats, type AdminUser, type ImageSubmission, type Report, type TriageVerdict } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const CALC_TYPES = ['scientific','graphing','financial','programmable','databank','printing','novelty','other'];

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'stats' | 'calcs' | 'suggestions' | 'photos' | 'users' | 'merge' | 'import' | 'submissions' | 'reports' | 'requests'>('stats');

  useEffect(() => {
    if (!authLoading && (!user || !user.is_superuser)) router.replace('/');
  }, [user, authLoading, router]);

  if (authLoading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
    </div>
  );
  if (!user?.is_superuser) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold font-mono text-amber-400">Admin</h1>
        </div>
        <Link href="/calculators/new"
          className="bg-amber-400 text-zinc-950 px-4 py-2 rounded-lg font-mono font-bold text-sm hover:bg-amber-300 transition-colors">
          + Add Calculator
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-zinc-900 border border-zinc-800 rounded-xl p-1 w-fit flex-wrap">
        {(['stats', 'calcs', 'users', 'submissions', 'requests', 'reports', 'suggestions', 'photos', 'merge', 'import'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg font-mono text-sm transition-colors capitalize ${
              tab === t ? 'bg-zinc-700 text-zinc-100 font-bold' : 'text-zinc-500 hover:text-zinc-300'
            }`}>{t}</button>
        ))}
      </div>

      {tab === 'stats'        ? <StatsTab />
       : tab === 'calcs'      ? <CalcsTab />
       : tab === 'users'      ? <UsersTab />
       : tab === 'merge'      ? <MergeTab />
       : tab === 'photos'     ? <PhotosTab />
       : tab === 'import'     ? <ImportTab />
       : tab === 'submissions' ? <SubmissionsTab />
       : tab === 'reports'    ? <ReportsTab />
       : tab === 'requests'   ? <RequestsTab />
       : <SuggestionsTab />}
    </div>
  );
}

/* ────────────────────────────────── Stats tab ── */
function StatsTab() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<{ configured: boolean; smtp_user: string | null } | null>(null);
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    api.admin.stats()
      .then(setStats)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
    api.admin.emailStatus().then(setEmailStatus).catch(() => {});
  }, []);

  const sendTest = async () => {
    setTestSending(true); setTestResult(null);
    try {
      await api.digest.sendMe();
      setTestResult('✓ Sent! Check your inbox.');
    } catch (e) {
      setTestResult(`✗ ${e instanceof Error ? e.message : 'Failed'}`);
    } finally { setTestSending(false); }
  };

  if (loading) return <div className="text-zinc-600 font-mono text-sm animate-pulse py-8">Loading stats…</div>;
  if (error)   return <div className="text-red-400 font-mono text-sm py-4">Error: {error}</div>;
  if (!stats)  return null;

  const { users, calculators, collections } = stats;
  const total = calculators.total || 1;

  return (
    <div className="space-y-8">
      {/* SMTP status */}
      {emailStatus && (
        <div className={`border rounded-xl p-4 flex items-center gap-4 ${
          emailStatus.configured
            ? 'bg-green-950/20 border-green-900/40'
            : 'bg-amber-950/20 border-amber-900/40'
        }`}>
          <span className="text-xl">{emailStatus.configured ? '✉️' : '⚠️'}</span>
          <div className="flex-1">
            <p className={`font-mono text-xs font-bold ${emailStatus.configured ? 'text-green-400' : 'text-amber-400'}`}>
              {emailStatus.configured ? `Email configured — ${emailStatus.smtp_user}` : 'Email not configured'}
            </p>
            {!emailStatus.configured && (
              <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                Set SMTP_USER and SMTP_PASSWORD in <code>/opt/curiocalc/.env</code> to enable digest emails.
              </p>
            )}
          </div>
          {emailStatus.configured && (
            <div className="flex items-center gap-2">
              <button onClick={sendTest} disabled={testSending}
                className="text-xs font-mono px-3 py-1.5 bg-zinc-800 border border-zinc-700 hover:border-green-900/60 text-zinc-300 hover:text-green-400 rounded-lg transition-colors disabled:opacity-50">
                {testSending ? '…' : 'Send test'}
              </button>
              {testResult && <span className={`text-[10px] font-mono ${testResult.startsWith('✓') ? 'text-green-400' : 'text-red-400'}`}>{testResult}</span>}
            </div>
          )}
        </div>
      )}

      {/* User Stats */}
      <section>
        <h2 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-3 border-b border-zinc-800 pb-2">👥 Users</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total',      value: users.total },
            { label: 'New Today',  value: users.new_today },
            { label: 'This Week',  value: users.new_this_week },
            { label: 'This Month', value: users.new_this_month },
          ].map(s => (
            <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-1">{s.label}</p>
              <p className="text-2xl font-bold font-mono text-amber-400">{s.value.toLocaleString()}</p>
            </div>
          ))}
        </div>

        {/* Recent signups */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-zinc-800/40 border-b border-zinc-800">
            <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Recent Signups</p>
          </div>
          <div className="divide-y divide-zinc-800/60">
            {users.recent.map(u => (
              <div key={u.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-zinc-800/30">
                <div className="flex items-center gap-2">
                  <Link href={`/u/${u.username}`} className="font-mono text-sm text-zinc-300 hover:text-amber-400 transition-colors">
                    @{u.username}
                  </Link>
                  {u.is_superuser && (
                    <span className="text-[9px] bg-amber-900/30 text-amber-400 border border-amber-900/40 px-1.5 py-0.5 rounded font-mono">admin</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-zinc-600 font-mono text-xs hidden md:block">{u.email}</span>
                  <span className="text-zinc-600 font-mono text-[10px]">
                    {new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              </div>
            ))}
            {users.recent.length === 0 && <p className="px-4 py-4 text-zinc-600 font-mono text-xs">No users yet</p>}
          </div>
        </div>
      </section>

      {/* Calculator Stats */}
      <section>
        <h2 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-3 border-b border-zinc-800 pb-2">🧮 Calculators</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total',       value: calculators.total },
            { label: 'Added/Week',  value: calculators.added_this_week },
            { label: 'Added/Month', value: calculators.added_this_month },
            { label: 'Collection Entries', value: collections.total_entries },
          ].map(s => (
            <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-1">{s.label}</p>
              <p className="text-2xl font-bold font-mono text-amber-400">{s.value.toLocaleString()}</p>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Type breakdown */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-800/40 border-b border-zinc-800">
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">By Type</p>
            </div>
            <div className="p-4 space-y-2">
              {calculators.by_type.map(t => {
                const pct = Math.round((t.count / total) * 100);
                return (
                  <div key={t.type}>
                    <div className="flex justify-between text-[10px] font-mono mb-0.5">
                      <span className="text-zinc-400 capitalize">{t.type}</span>
                      <span className="text-zinc-600">{t.count.toLocaleString()} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 bg-zinc-800 rounded-full">
                      <div className="h-full bg-amber-400/50 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent additions */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-800/40 border-b border-zinc-800">
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Recently Added</p>
            </div>
            <div className="divide-y divide-zinc-800/60">
              {calculators.recent_additions.map(c => (
                <div key={c.id} className="flex items-center justify-between px-4 py-2 hover:bg-zinc-800/30">
                  <Link href={`/calculators/${c.id}`} className="font-mono text-sm text-zinc-300 hover:text-amber-400 transition-colors">
                    {c.make} {c.model}
                  </Link>
                  <span className="text-zinc-600 font-mono text-[10px]">
                    {new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Collection Stats */}
      <section>
        <h2 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-3 border-b border-zinc-800 pb-2">📦 Collections</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {/* Top collectors */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-800/40 border-b border-zinc-800">
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">🏆 Top Collectors</p>
            </div>
            <div className="divide-y divide-zinc-800/60">
              {collections.top_collectors.map((c, i) => (
                <div key={c.username} className="flex items-center justify-between px-4 py-2.5 hover:bg-zinc-800/30">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-mono text-zinc-700 w-4 text-right">{i + 1}</span>
                    <Link href={`/u/${c.username}`} className="font-mono text-sm text-zinc-300 hover:text-amber-400 transition-colors">
                      @{c.username}
                    </Link>
                    {c.display_name && <span className="text-[10px] text-zinc-600 font-mono">{c.display_name}</span>}
                  </div>
                  <span className="text-amber-400 font-bold font-mono">{c.owned}</span>
                </div>
              ))}
              {collections.top_collectors.length === 0 && <p className="px-4 py-4 text-zinc-600 font-mono text-xs">No collections yet</p>}
            </div>
          </div>

          {/* Most collected */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-800/40 border-b border-zinc-800">
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">🔥 Most Collected</p>
            </div>
            <div className="divide-y divide-zinc-800/60">
              {collections.most_collected.map((c, i) => (
                <div key={c.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-zinc-800/30">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-mono text-zinc-700 w-4 text-right">{i + 1}</span>
                    <Link href={`/calculators/${c.id}`} className="font-mono text-sm text-zinc-300 hover:text-amber-400 transition-colors">
                      {c.make} {c.model}
                    </Link>
                  </div>
                  <span className="text-amber-400 font-bold font-mono">{c.total}</span>
                </div>
              ))}
              {collections.most_collected.length === 0 && <p className="px-4 py-4 text-zinc-600 font-mono text-xs">No collections yet</p>}
            </div>
          </div>
        </div>
      </section>

      {/* Email config notice */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4">
        <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-1">📧 Email Notifications</p>
        <p className="text-xs font-mono text-zinc-500">
          Notifications go to the <span className="text-zinc-300">NOTIFICATION_EMAIL</span> address set on the server on new user registrations and calculator changes.
          Set <span className="text-amber-400/70">SMTP_USER</span> + <span className="text-amber-400/70">SMTP_PASSWORD</span> in{' '}
          <span className="text-zinc-300">/opt/curiocalc/.env</span> then restart the backend to enable.
        </p>
      </div>
    </div>
  );
}

/* ────────────────────────────────── Calculators tab ── */
type CompletenessFilter = 'all' | 'no_image' | 'no_desc' | 'unverified' | 'incomplete';

function CalcsTab() {
  const [calcs, setCalcs] = useState<Calculator[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [completeness, setCompleteness] = useState<CompletenessFilter>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkType, setBulkType] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [featuring, setFeaturing] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Calculator> & { tags_str?: string }>({});
  const [saving, setSaving] = useState(false);
  const [wikiLoading, setWikiLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try { const data = await api.calculators.list({ limit: 500 }); setCalcs(data); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const filtered = calcs.filter(c => {
    if (query && !`${c.make} ${c.model}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (completeness === 'no_image')   return c.images.length === 0;
    if (completeness === 'no_desc')    return !c.description;
    if (completeness === 'unverified') return !c.is_verified;
    if (completeness === 'incomplete') return c.images.length === 0 || !c.description;
    return true;
  });

  const toggleSelect = (id: string) => setSelected(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const selectAll = () => setSelected(new Set(filtered.map(c => c.id)));
  const clearSelected = () => setSelected(new Set());

  const bulkVerify = async () => {
    setBulkLoading(true);
    await Promise.all([...selected].map(id => api.calculators.update(id, { is_verified: true } as Partial<Calculator>)));
    await fetchAll(); clearSelected(); setBulkLoading(false);
  };
  const bulkSetType = async () => {
    if (!bulkType) return;
    setBulkLoading(true);
    await Promise.all([...selected].map(id => api.calculators.update(id, { calc_type: bulkType } as Partial<Calculator>)));
    await fetchAll(); clearSelected(); setBulkLoading(false);
  };
  const bulkDelete = async () => {
    if (!confirm(`Delete ${selected.size} calculators? This cannot be undone.`)) return;
    setBulkLoading(true);
    await Promise.all([...selected].map(id => api.calculators.delete(id)));
    await fetchAll(); clearSelected(); setBulkLoading(false);
  };

  const toggleFeature = async (calc: Calculator) => {
    setFeaturing(calc.id);
    try {
      if (calc.is_featured) {
        await api.admin.unfeatureCalculator(calc.id);
        setCalcs(prev => prev.map(c => ({ ...c, is_featured: c.id === calc.id ? false : c.is_featured })));
      } else {
        await api.admin.featureCalculator(calc.id);
        setCalcs(prev => prev.map(c => ({ ...c, is_featured: c.id === calc.id })));
      }
    } catch { /* ignore */ }
    finally { setFeaturing(null); }
  };

  const fetchWiki = async () => {
    if (!editing) return;
    setWikiLoading(true);
    try {
      const result = await api.calculators.fetchWiki(editing);
      if (result.description) {
        setEditForm(prev => ({ ...prev, description: result.description! }));
      } else {
        alert('No Wikipedia article found for this calculator.');
      }
    } catch { alert('Wikipedia fetch failed.'); }
    finally { setWikiLoading(false); }
  };

  const startEdit = (calc: Calculator) => {
    setEditing(calc.id);
    setEditForm({ ...calc, tags_str: calc.tags.join(', ') });
    setError('');
  };
  const cancelEdit = () => { setEditing(null); setEditForm({}); };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true); setError('');
    try {
      const { tags_str, ...rest } = editForm;
      const payload = {
        ...rest,
        tags: tags_str ? tags_str.split(',').map(t => t.trim()).filter(Boolean) : [],
        year_introduced: editForm.year_introduced ? Number(editForm.year_introduced) : undefined,
        year_discontinued: editForm.year_discontinued ? Number(editForm.year_discontinued) : undefined,
        num_keys: editForm.num_keys ? Number(editForm.num_keys) : undefined,
      };
      await api.calculators.update(editing, payload);
      await fetchAll();
      setEditing(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally { setSaving(false); }
  };

  const deleteCalc = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      await api.calculators.delete(id);
      setCalcs(prev => prev.filter(c => c.id !== id));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Delete failed');
    } finally { setDeleting(null); }
  };

  const setField = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setEditForm(prev => ({ ...prev, [k]: e.target.value }));

  if (loading) return <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>;

  return (
    <>
      {error && (
        <div className="bg-red-950/40 border border-red-900/50 rounded-lg p-3 text-red-400 text-xs font-mono mb-4">{error}</div>
      )}
      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Search…" value={query} onChange={e => setQuery(e.target.value)}
            className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-100 font-mono text-sm focus:outline-none focus:border-amber-400" />
          <span className="text-xs text-zinc-600 font-mono">{filtered.length} / {calcs.length}</span>
        </div>
        {/* Completeness filters */}
        <div className="flex gap-1.5 flex-wrap">
          {([
            ['all',        'All'],
            ['no_image',   '📷 Missing image'],
            ['no_desc',    '📝 Missing description'],
            ['unverified', '⚠ Unverified'],
            ['incomplete', '🔴 Incomplete'],
          ] as [CompletenessFilter, string][]).map(([key, label]) => (
            <button key={key} onClick={() => setCompleteness(key)}
              className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-colors ${
                completeness === key
                  ? 'bg-amber-400/10 border-amber-400/40 text-amber-400'
                  : 'border-zinc-700 text-zinc-500 hover:text-zinc-300 hover:border-zinc-500'
              }`}>
              {label}
            </button>
          ))}
        </div>
        {/* Bulk actions bar */}
        {selected.size > 0 && (
          <div className="flex items-center gap-2 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 flex-wrap">
            <span className="text-xs font-mono text-zinc-400">{selected.size} selected</span>
            <button onClick={bulkVerify} disabled={bulkLoading}
              className="text-xs font-mono px-2.5 py-1 rounded bg-amber-400/20 text-amber-400 hover:bg-amber-400/30 transition-colors disabled:opacity-50">
              ✓ Verify all
            </button>
            <div className="flex items-center gap-1">
              <select value={bulkType} onChange={e => setBulkType(e.target.value)}
                className="text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-300">
                <option value="">Set type…</option>
                {CALC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <button onClick={bulkSetType} disabled={!bulkType || bulkLoading}
                className="text-xs font-mono px-2 py-1 rounded bg-zinc-700 text-zinc-300 hover:bg-zinc-600 transition-colors disabled:opacity-40">
                Apply
              </button>
            </div>
            <button onClick={bulkDelete} disabled={bulkLoading}
              className="text-xs font-mono px-2.5 py-1 rounded bg-red-900/30 text-red-400 hover:bg-red-900/50 transition-colors disabled:opacity-50">
              🗑 Delete
            </button>
            <button onClick={clearSelected} className="text-xs font-mono text-zinc-600 hover:text-zinc-300 ml-auto">✕</button>
          </div>
        )}
        {filtered.length > 0 && selected.size === 0 && (
          <button onClick={selectAll} className="text-[11px] font-mono text-zinc-600 hover:text-zinc-400 transition-colors">
            Select all {filtered.length}
          </button>
        )}
      </div>

      <div className="space-y-2">
        {filtered.map(calc => (
          <div key={calc.id} className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            {editing === calc.id ? (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <AdminField label="Make"              value={editForm.make ?? ''}                     onChange={setField('make')} />
                  <AdminField label="Model"             value={editForm.model ?? ''}                    onChange={setField('model')} />
                  <AdminField label="Year introduced"   value={String(editForm.year_introduced ?? '')}  onChange={setField('year_introduced')}  type="number" />
                  <AdminField label="Year discontinued" value={String(editForm.year_discontinued ?? '')} onChange={setField('year_discontinued')} type="number" />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="label">Type</label>
                    <select value={editForm.calc_type ?? ''} onChange={setField('calc_type')} className="select">
                      {CALC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <AdminField label="Display type"  value={editForm.display_type ?? ''}       onChange={setField('display_type')} />
                  <AdminField label="Power source"  value={editForm.power_source ?? ''}       onChange={setField('power_source')} />
                  <AdminField label="Num keys"      value={String(editForm.num_keys ?? '')}   onChange={setField('num_keys')} type="number" />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <AdminField label="Country"        value={editForm.country_of_origin ?? ''} onChange={setField('country_of_origin')} />
                  <AdminField label="Rarity (1-10)"  value={String(editForm.rarity_score ?? '')}    onChange={setField('rarity_score')}    type="number" />
                  <AdminField label="Weirdness (1-10)" value={String(editForm.weirdness_score ?? '')} onChange={setField('weirdness_score')} type="number" />
                </div>
                <div>
                  <label className="label">Tags (comma-separated)</label>
                  <input value={editForm.tags_str ?? ''} onChange={setField('tags_str')} className="input" />
                </div>
                <div>
                  <label className="label">Images (URLs, comma-separated)</label>
                  <input value={(editForm.images ?? []).join(', ')}
                    onChange={e => setEditForm(prev => ({ ...prev, images: e.target.value.split(',').map(s=>s.trim()).filter(Boolean) }))}
                    className="input" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="label mb-0">Description</label>
                    <button type="button" onClick={fetchWiki} disabled={wikiLoading}
                      className="text-[10px] font-mono text-zinc-500 hover:text-amber-400 border border-zinc-700 hover:border-amber-500/50 px-2 py-0.5 rounded transition-colors disabled:opacity-50">
                      {wikiLoading ? '…' : '🌐 Fetch from Wikipedia'}
                    </button>
                  </div>
                  <textarea value={editForm.description ?? ''} onChange={setField('description')} rows={3} className="input resize-none" />
                </div>
                <div>
                  <label className="label">Fun facts</label>
                  <textarea value={editForm.fun_facts ?? ''} onChange={setField('fun_facts')} rows={2} className="input resize-none" />
                </div>
                <div className="flex gap-2 pt-1">
                  <button onClick={saveEdit} disabled={saving}
                    className="bg-amber-400 text-zinc-950 px-4 py-2 rounded-lg font-mono font-bold text-xs hover:bg-amber-300 transition-colors disabled:opacity-50">
                    {saving ? 'Saving…' : 'Save'}
                  </button>
                  <button onClick={cancelEdit}
                    className="border border-zinc-700 text-zinc-400 px-4 py-2 rounded-lg font-mono text-xs hover:border-zinc-500 hover:text-zinc-200 transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 px-4 py-3">
                {/* Checkbox */}
                <input type="checkbox" checked={selected.has(calc.id)} onChange={() => toggleSelect(calc.id)}
                  className="accent-amber-400 flex-shrink-0" />
                {calc.images[0] ? (
                  <img src={calc.images[0]} alt="" className="w-12 h-9 object-contain rounded flex-shrink-0 bg-zinc-800" />
                ) : (
                  <div className="w-12 h-9 bg-zinc-800 rounded flex-shrink-0 flex items-center justify-center text-xl">🧮</div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold font-mono text-sm text-zinc-100">{calc.make} {calc.model}</span>
                    {calc.year_introduced && <span className="text-[10px] text-zinc-600 font-mono">{calc.year_introduced}</span>}
                    <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded font-mono">{calc.calc_type}</span>
                    {calc.is_verified && <span className="text-[10px] text-amber-400 font-mono">✓ verified</span>}
                    {/* Completeness dots */}
                    <span title={calc.images.length > 0 ? 'Has image' : 'No image'}
                      className={`text-[9px] ${calc.images.length > 0 ? 'text-green-500' : 'text-red-500'}`}>●</span>
                    <span title={calc.description ? 'Has description' : 'No description'}
                      className={`text-[9px] ${calc.description ? 'text-green-500' : 'text-red-500'}`}>●</span>
                  </div>
                  {calc.description && (
                    <p className="text-[11px] text-zinc-600 font-mono truncate mt-0.5">{calc.description.slice(0, 100)}</p>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0 items-center">
                  {calc.is_featured && (
                    <span className="text-[9px] font-mono text-amber-400 bg-amber-900/20 border border-amber-900/40 px-1.5 py-0.5 rounded">★ featured</span>
                  )}
                  <button onClick={() => toggleFeature(calc)} disabled={featuring === calc.id}
                    title={calc.is_featured ? 'Unpin as featured' : 'Pin as calculator of the week'}
                    className={`text-[11px] font-mono px-2 py-1 rounded border transition-colors disabled:opacity-50 ${
                      calc.is_featured
                        ? 'text-amber-400 border-amber-900/40 hover:border-red-900/40 hover:text-red-400'
                        : 'text-zinc-600 border-zinc-800 hover:border-amber-900/40 hover:text-amber-400'
                    }`}>
                    {featuring === calc.id ? '…' : calc.is_featured ? '★' : '☆'}
                  </button>
                  <Link href={`/calculators/${calc.id}`}
                    className="text-[11px] text-zinc-500 hover:text-zinc-300 font-mono px-2 py-1 rounded border border-zinc-800 hover:border-zinc-600 transition-colors">
                    view
                  </Link>
                  <button onClick={() => startEdit(calc)}
                    className="text-[11px] text-zinc-400 hover:text-amber-400 font-mono px-2 py-1 rounded border border-zinc-800 hover:border-amber-400/40 transition-colors">
                    edit
                  </button>
                  <button onClick={() => deleteCalc(calc.id, `${calc.make} ${calc.model}`)} disabled={deleting === calc.id}
                    className="text-[11px] text-zinc-600 hover:text-red-400 font-mono px-2 py-1 rounded border border-zinc-800 hover:border-red-900/50 transition-colors disabled:opacity-50">
                    {deleting === calc.id ? '…' : 'del'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

/* ────────────────────────────────── Suggestions tab ── */
function SuggestionsTab() {
  const [suggestions, setSuggestions] = useState<EditSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | ''>('pending');
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { setSuggestions(await api.suggestions.list(filter || undefined)); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const review = async (id: string, status: 'approved' | 'rejected') => {
    setReviewing(id);
    try {
      const updated = await api.suggestions.review(id, { status, reviewer_note: note || undefined });
      setSuggestions(prev => prev.map(s => s.id === id ? updated : s));
      setNote('');
    } catch (e) { alert(e instanceof Error ? e.message : 'Failed'); }
    finally { setReviewing(null); }
  };

  const pending = suggestions.filter(s => s.status === 'pending');

  return (
    <>
      <div className="flex gap-2 mb-6">
        {(['pending', 'approved', 'rejected', ''] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full font-mono border transition-colors ${
              filter === f
                ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                : 'text-zinc-500 border-zinc-700 hover:border-zinc-500 hover:text-zinc-300'
            }`}>
            {f || 'all'}
            {f === 'pending' && pending.length > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">{pending.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
      ) : suggestions.length === 0 ? (
        <div className="text-center py-16 text-zinc-600 font-mono text-sm">
          <div className="text-4xl mb-3">✅</div>
          No suggestions in this queue.
        </div>
      ) : (
        <div className="space-y-4">
          {suggestions.map(s => (
            <div key={s.id} className={`bg-zinc-900 border rounded-xl p-5 ${
              s.status === 'pending' ? 'border-amber-900/40' :
              s.status === 'approved' ? 'border-green-900/40' : 'border-zinc-800'
            }`}>
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <Link href={`/calculators/${s.calculator_id}`}
                    className="font-bold font-mono text-zinc-100 hover:text-amber-400 transition-colors">
                    {s.calculator_make} {s.calculator_model}
                  </Link>
                  <p className="text-[10px] text-zinc-600 font-mono mt-0.5">
                    by @{s.submitted_by_username ?? 'unknown'} · {new Date(s.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className={`text-[10px] px-2 py-1 rounded font-mono font-bold flex-shrink-0 ${
                  s.status === 'pending'  ? 'bg-amber-900/30 text-amber-400' :
                  s.status === 'approved' ? 'bg-green-900/30 text-green-400' :
                                            'bg-zinc-800 text-zinc-500'
                }`}>{s.status}</span>
              </div>

              {/* Proposed changes */}
              <div className="bg-zinc-800/50 rounded-lg p-3 mb-3 space-y-2">
                {Object.entries(s.proposed_changes).map(([key, val]) => (
                  <div key={key} className="flex gap-3 text-xs font-mono">
                    <span className="text-zinc-500 w-36 flex-shrink-0">{key.replace(/_/g,' ')}</span>
                    <span className="text-zinc-200 break-all">{Array.isArray(val) ? val.join(', ') : String(val)}</span>
                  </div>
                ))}
              </div>

              {s.reason && (
                <p className="text-xs text-zinc-500 font-mono italic mb-3">"{s.reason}"</p>
              )}
              {s.reviewer_note && (
                <p className="text-xs text-zinc-500 font-mono mb-3">
                  <span className="text-zinc-600">reviewer note:</span> {s.reviewer_note}
                </p>
              )}

              {s.status === 'pending' && (
                <div className="flex gap-2 items-center flex-wrap">
                  <input value={note} onChange={e => setNote(e.target.value)}
                    placeholder="Optional reviewer note…"
                    className="flex-1 min-w-[180px] bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 text-zinc-200 font-mono text-xs focus:outline-none focus:border-amber-400" />
                  <button onClick={() => review(s.id, 'approved')} disabled={reviewing === s.id}
                    className="px-3 py-1.5 bg-green-900/40 text-green-400 border border-green-900/50 rounded-lg font-mono text-xs font-bold hover:bg-green-900/60 transition-colors disabled:opacity-50">
                    {reviewing === s.id ? '…' : '✓ approve'}
                  </button>
                  <button onClick={() => review(s.id, 'rejected')} disabled={reviewing === s.id}
                    className="px-3 py-1.5 bg-red-900/20 text-red-400 border border-red-900/30 rounded-lg font-mono text-xs hover:bg-red-900/30 transition-colors disabled:opacity-50">
                    ✕ reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ────────────────────────────────── Users tab ── */
function UsersTab() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [inputVal, setInputVal] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);

  const load = useCallback(async (q?: string) => {
    setLoading(true);
    try { setUsers(await api.admin.users(q || undefined)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setQuery(inputVal); load(inputVal); }, 400);
    return () => clearTimeout(t);
  }, [inputVal, load]);

  const toggle = async (user: AdminUser, field: 'is_superuser' | 'is_curator' | 'is_active') => {
    setUpdating(user.id);
    try {
      const updated = await api.admin.updateUser(user.id, { [field]: !user[field] });
      setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed');
    } finally {
      setUpdating(null);
    }
  };

  const ROLE_BADGE = {
    admin:   'bg-amber-900/40 text-amber-400 border-amber-800/60',
    curator: 'bg-blue-900/40 text-blue-400 border-blue-800/60',
    user:    'bg-zinc-800 text-zinc-500 border-zinc-700',
  };

  return (
    <>
      <div className="flex items-center gap-3 mb-5">
        <input
          type="text" placeholder="Search username, email, display name…"
          value={inputVal} onChange={e => setInputVal(e.target.value)}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-100 font-mono text-sm focus:outline-none focus:border-amber-400"
        />
        <span className="text-xs text-zinc-600 font-mono flex-shrink-0">{users.length} user{users.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-0 px-4 py-2 bg-zinc-800/40 border-b border-zinc-800">
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">User</span>
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest text-center w-20">Admin</span>
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest text-center w-20">Curator</span>
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest text-center w-20">Active</span>
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest text-right w-24">Joined</span>
        </div>

        {loading ? (
          <div className="px-4 py-8 text-center text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
        ) : users.length === 0 ? (
          <div className="px-4 py-8 text-center text-zinc-600 font-mono text-sm">No users found</div>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {users.map(u => {
              const isMe = u.id === me?.id;
              const role = u.is_superuser ? 'admin' : u.is_curator ? 'curator' : 'user';
              const busy = updating === u.id;
              return (
                <div key={u.id} className={`grid grid-cols-[1fr_auto_auto_auto_auto] gap-0 px-4 py-3 items-center hover:bg-zinc-800/30 transition-colors ${busy ? 'opacity-60' : ''}`}>
                  {/* User info */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0">
                      <span className="text-[11px] font-bold text-zinc-400 font-mono">
                        {(u.display_name ?? u.username).charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link href={`/u/${u.username}`}
                          className="font-mono text-sm text-zinc-200 hover:text-amber-400 transition-colors truncate">
                          @{u.username}
                        </Link>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded border font-mono flex-shrink-0 ${ROLE_BADGE[role]}`}>
                          {role}
                        </span>
                        {isMe && <span className="text-[9px] text-zinc-600 font-mono flex-shrink-0">you</span>}
                      </div>
                      <p className="text-[10px] text-zinc-600 font-mono truncate">{u.email}</p>
                    </div>
                  </div>

                  {/* Admin toggle */}
                  <div className="w-20 flex justify-center">
                    <button
                      onClick={() => !isMe && toggle(u, 'is_superuser')}
                      disabled={busy || isMe}
                      title={isMe ? "Can't remove your own admin" : u.is_superuser ? 'Remove admin' : 'Make admin'}
                      className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
                        u.is_superuser ? 'bg-amber-400' : 'bg-zinc-700'
                      } disabled:cursor-not-allowed`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${u.is_superuser ? 'left-4' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Curator toggle */}
                  <div className="w-20 flex justify-center">
                    <button
                      onClick={() => toggle(u, 'is_curator')}
                      disabled={busy || u.is_superuser}
                      title={u.is_superuser ? 'Admins already have curator access' : u.is_curator ? 'Remove curator' : 'Make curator'}
                      className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
                        u.is_curator || u.is_superuser ? 'bg-blue-500' : 'bg-zinc-700'
                      } disabled:cursor-not-allowed`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${u.is_curator || u.is_superuser ? 'left-4' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Active toggle */}
                  <div className="w-20 flex justify-center">
                    <button
                      onClick={() => !isMe && toggle(u, 'is_active')}
                      disabled={busy || isMe}
                      title={isMe ? "Can't deactivate yourself" : u.is_active ? 'Deactivate' : 'Activate'}
                      className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
                        u.is_active ? 'bg-green-600' : 'bg-zinc-700'
                      } disabled:cursor-not-allowed`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${u.is_active ? 'left-4' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {/* Joined date */}
                  <div className="w-24 text-right">
                    <span className="text-[10px] text-zinc-600 font-mono">
                      {new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 space-y-1">
        <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Role reference</p>
        <p className="text-xs font-mono text-zinc-500"><span className="text-amber-400">Admin</span> — full access: manage users, delete calculators, admin panel</p>
        <p className="text-xs font-mono text-zinc-500"><span className="text-blue-400">Curator</span> — can add and edit calculators, upload images; no admin panel access</p>
        <p className="text-xs font-mono text-zinc-500"><span className="text-zinc-400">User</span> — standard: browse, collect, leave reviews, suggest edits</p>
      </div>
    </>
  );
}

function AdminField({ label, value, onChange, type = 'text' }: {
  label: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input type={type} value={value} onChange={onChange} className="input" />
    </div>
  );
}

/* ────────────────────────────────── Merge tab ── */
function MergeTab() {
  const [keepQuery, setKeepQuery]     = useState('');
  const [removeQuery, setRemoveQuery] = useState('');
  const [keepResults, setKeepResults]     = useState<Calculator[]>([]);
  const [removeResults, setRemoveResults] = useState<Calculator[]>([]);
  const [keepCalc, setKeepCalc]     = useState<Calculator | null>(null);
  const [removeCalc, setRemoveCalc] = useState<Calculator | null>(null);
  const [merging, setMerging] = useState(false);
  const [result, setResult] = useState<Calculator | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = async (q: string, setter: (c: Calculator[]) => void) => {
    if (!q.trim()) { setter([]); return; }
    const data = await api.calculators.list({ q, limit: 6 }).catch(() => []);
    setter(data);
  };

  const merge = async () => {
    if (!keepCalc || !removeCalc) return;
    if (!confirm(`Merge "${removeCalc.make} ${removeCalc.model}" into "${keepCalc.make} ${keepCalc.model}"?\n\nAll collection entries, comments and variants from the removed calculator will be transferred. This cannot be undone.`)) return;
    setMerging(true);
    setError(null);
    try {
      const merged = await api.admin.merge(keepCalc.id, removeCalc.id);
      setResult(merged);
      setKeepCalc(null); setRemoveCalc(null);
      setKeepQuery(''); setRemoveQuery('');
      setKeepResults([]); setRemoveResults([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Merge failed');
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-amber-950/20 border border-amber-900/30 rounded-xl p-4 text-xs font-mono text-amber-400">
        ⚠ Merging transfers all collection entries, comments and variants from the removed calculator into the kept one, then permanently deletes the removed record. This cannot be undone.
      </div>

      {error && <div className="bg-red-950/40 border border-red-900/50 rounded-lg p-3 text-red-400 text-xs font-mono">{error}</div>}
      {result && (
        <div className="bg-green-950/30 border border-green-900/40 rounded-xl p-4">
          <p className="text-xs font-mono text-green-400 mb-1">✓ Merge complete</p>
          <Link href={`/calculators/${result.id}`} className="text-sm font-mono font-bold text-zinc-100 hover:text-amber-400 transition-colors">
            {result.make} {result.model} →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {/* Keep */}
        <div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Keep (canonical)</p>
          {keepCalc ? (
            <div className="bg-zinc-900 border border-green-900/50 rounded-xl p-3 flex items-center gap-3">
              {keepCalc.images[0] && <img src={keepCalc.images[0]} alt="" className="w-10 h-10 object-contain bg-zinc-800 rounded flex-shrink-0" />}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono font-bold text-zinc-100 truncate">{keepCalc.make} {keepCalc.model}</p>
                <p className="text-[10px] font-mono text-zinc-500">{keepCalc.year_introduced ?? '?'}</p>
              </div>
              <button onClick={() => setKeepCalc(null)} className="text-zinc-600 hover:text-zinc-300 text-sm">✕</button>
            </div>
          ) : (
            <div className="relative">
              <input value={keepQuery} onChange={e => { setKeepQuery(e.target.value); search(e.target.value, setKeepResults); }}
                placeholder="Search for canonical calc…"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-zinc-100 font-mono text-sm focus:outline-none focus:border-green-500 transition-colors" />
              {keepResults.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-zinc-800 border border-zinc-700 rounded-xl overflow-hidden shadow-xl">
                  {keepResults.map(c => (
                    <button key={c.id} type="button" onClick={() => { setKeepCalc(c); setKeepResults([]); setKeepQuery(''); }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-700 transition-colors text-left">
                      {c.images[0] && <img src={c.images[0]} alt="" className="w-8 h-8 rounded object-contain bg-zinc-900 flex-shrink-0" />}
                      <div><p className="text-sm font-mono text-zinc-200">{c.make} {c.model}</p><p className="text-[10px] font-mono text-zinc-500">{c.year_introduced ?? '?'}</p></div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Remove */}
        <div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Remove (duplicate)</p>
          {removeCalc ? (
            <div className="bg-zinc-900 border border-red-900/50 rounded-xl p-3 flex items-center gap-3">
              {removeCalc.images[0] && <img src={removeCalc.images[0]} alt="" className="w-10 h-10 object-contain bg-zinc-800 rounded flex-shrink-0" />}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono font-bold text-zinc-100 truncate">{removeCalc.make} {removeCalc.model}</p>
                <p className="text-[10px] font-mono text-zinc-500">{removeCalc.year_introduced ?? '?'}</p>
              </div>
              <button onClick={() => setRemoveCalc(null)} className="text-zinc-600 hover:text-zinc-300 text-sm">✕</button>
            </div>
          ) : (
            <div className="relative">
              <input value={removeQuery} onChange={e => { setRemoveQuery(e.target.value); search(e.target.value, setRemoveResults); }}
                placeholder="Search for duplicate calc…"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-zinc-100 font-mono text-sm focus:outline-none focus:border-red-500 transition-colors" />
              {removeResults.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-zinc-800 border border-zinc-700 rounded-xl overflow-hidden shadow-xl">
                  {removeResults.map(c => (
                    <button key={c.id} type="button" onClick={() => { setRemoveCalc(c); setRemoveResults([]); setRemoveQuery(''); }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-700 transition-colors text-left">
                      {c.images[0] && <img src={c.images[0]} alt="" className="w-8 h-8 rounded object-contain bg-zinc-900 flex-shrink-0" />}
                      <div><p className="text-sm font-mono text-zinc-200">{c.make} {c.model}</p><p className="text-[10px] font-mono text-zinc-500">{c.year_introduced ?? '?'}</p></div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {keepCalc && removeCalc && (
        <button onClick={merge} disabled={merging}
          className="w-full py-3 bg-red-600 text-white rounded-xl font-mono font-bold text-sm hover:bg-red-500 transition-colors disabled:opacity-50">
          {merging ? 'Merging…' : `🔀 Merge "${removeCalc.make} ${removeCalc.model}" → "${keepCalc.make} ${keepCalc.model}"`}
        </button>
      )}
    </div>
  );
}

/* ────────────────────────────────── Photos tab ── */
function PhotosTab() {
  const [submissions, setSubmissions] = useState<ImageSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | ''>('pending');
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { setSubmissions(await api.admin.imageSubmissions(filter || undefined)); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const review = async (id: string, status: 'approved' | 'rejected') => {
    setReviewing(id);
    try {
      const updated = await api.admin.reviewImageSubmission(id, status, note || undefined);
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, ...updated } : s));
      setNote('');
    } catch (e) { alert(e instanceof Error ? e.message : 'Failed'); }
    finally { setReviewing(null); }
  };

  const pending = submissions.filter(s => s.status === 'pending');

  return (
    <>
      <div className="flex gap-2 mb-6">
        {(['pending', 'approved', 'rejected', ''] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full font-mono border transition-colors ${
              filter === f
                ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                : 'text-zinc-500 border-zinc-700 hover:border-zinc-500 hover:text-zinc-300'
            }`}>
            {f || 'all'}
            {f === 'pending' && pending.length > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">{pending.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-16 text-zinc-600 font-mono text-sm">
          <div className="text-4xl mb-3">📷</div>
          No photo submissions in this queue.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {submissions.map(s => (
            <div key={s.id} className={`bg-zinc-900 border rounded-xl overflow-hidden ${
              s.status === 'pending' ? 'border-amber-900/40' :
              s.status === 'approved' ? 'border-green-900/40' : 'border-zinc-800'
            }`}>
              <div className="aspect-square bg-zinc-800 flex items-center justify-center overflow-hidden">
                <img src={s.image_url} alt="" className="w-full h-full object-contain" />
              </div>
              <div className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/calculators/${s.calculator_id}`}
                      className="font-bold font-mono text-zinc-100 text-xs hover:text-amber-400 transition-colors">
                      {s.calculator_make} {s.calculator_model}
                    </Link>
                    <p className="text-[10px] text-zinc-600 font-mono mt-0.5">
                      by @{s.submitted_by_username ?? 'unknown'} · {new Date(s.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold flex-shrink-0 ${
                    s.status === 'pending'  ? 'bg-amber-900/30 text-amber-400' :
                    s.status === 'approved' ? 'bg-green-900/30 text-green-400' :
                                              'bg-zinc-800 text-zinc-500'
                  }`}>{s.status}</span>
                </div>

                {s.status === 'pending' && (
                  <div className="space-y-2">
                    <input value={note} onChange={e => setNote(e.target.value)}
                      placeholder="Optional note…"
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-200 font-mono text-xs focus:outline-none focus:border-amber-400" />
                    <div className="flex gap-1.5">
                      <button onClick={() => review(s.id, 'approved')} disabled={reviewing === s.id}
                        className="flex-1 px-2 py-1.5 bg-green-900/40 text-green-400 border border-green-900/50 rounded-lg font-mono text-xs font-bold hover:bg-green-900/60 transition-colors disabled:opacity-50">
                        {reviewing === s.id ? '…' : '✓ approve'}
                      </button>
                      <button onClick={() => review(s.id, 'rejected')} disabled={reviewing === s.id}
                        className="flex-1 px-2 py-1.5 bg-red-900/20 text-red-400 border border-red-900/30 rounded-lg font-mono text-xs hover:bg-red-900/30 transition-colors disabled:opacity-50">
                        ✕ reject
                      </button>
                    </div>
                  </div>
                )}
                {s.reviewer_note && (
                  <p className="text-[10px] text-zinc-500 font-mono italic">"{s.reviewer_note}"</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ────────────────────────────────── Reports tab ── */
function ReportsTab() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'resolved' | 'dismissed'>('pending');
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setReports(await api.reports.list(filter)); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, action: 'dismiss' | 'remove_content') => {
    setActing(id);
    try {
      await api.reports.resolve(id, action);
      setReports(prev => prev.filter(r => r.id !== id));
    } catch (e) { alert(e instanceof Error ? e.message : 'Failed'); }
    finally { setActing(null); }
  };

  return (
    <>
      <div className="flex gap-2 mb-6">
        {(['pending', 'resolved', 'dismissed'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full font-mono border transition-colors capitalize ${
              filter === f
                ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                : 'text-zinc-500 border-zinc-700 hover:border-zinc-500 hover:text-zinc-300'
            }`}>
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
      ) : reports.length === 0 ? (
        <div className="text-center py-16 text-zinc-600 font-mono text-sm">
          <div className="text-4xl mb-3">🚩</div>
          No {filter} reports.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <p className="text-xs font-mono text-zinc-400">
                    Reported by <span className="text-zinc-200">@{r.reporter_username}</span>
                    {' '}· {r.target_type === 'comment' ? 'comment' : `user @${r.reported_username}`}
                  </p>
                  <p className="text-[10px] text-zinc-600 font-mono mt-0.5">{new Date(r.created_at).toLocaleString()}</p>
                </div>
              </div>
              {r.comment_content && (
                <p className="bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-zinc-300 font-mono text-xs mb-2 whitespace-pre-line">
                  {r.comment_content}
                </p>
              )}
              <p className="text-zinc-400 font-mono text-xs mb-3"><span className="text-zinc-600">Reason: </span>{r.reason}</p>
              {filter === 'pending' && (
                <div className="flex gap-2">
                  <button onClick={() => act(r.id, 'remove_content')} disabled={acting === r.id}
                    className="px-3 py-1.5 bg-red-900/20 text-red-400 border border-red-900/30 rounded-lg font-mono text-xs font-bold hover:bg-red-900/30 transition-colors disabled:opacity-50">
                    {acting === r.id ? '…' : r.target_type === 'comment' ? '🗑 remove comment' : '🚫 deactivate user'}
                  </button>
                  <button onClick={() => act(r.id, 'dismiss')} disabled={acting === r.id}
                    className="px-3 py-1.5 bg-zinc-800 text-zinc-400 border border-zinc-700 rounded-lg font-mono text-xs hover:bg-zinc-700 transition-colors disabled:opacity-50">
                    dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ────────────────────────────────── Import tab ── */
function ImportTab() {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ created: number; skipped: number; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setResult(null);
    setError(null);
    try {
      const res = await api.admin.importCsv(file);
      setResult(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-bold font-mono text-zinc-300 mb-1">CSV Bulk Import</h2>
          <p className="text-[11px] font-mono text-zinc-600">
            Import multiple calculators at once. Required columns: <code className="text-amber-400/80">make</code>, <code className="text-amber-400/80">model</code>.
          </p>
        </div>

        <div className="bg-zinc-800/50 rounded-lg p-4 space-y-1">
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Optional columns</p>
          {['year_introduced', 'year_discontinued', 'calc_type', 'display_type', 'power_source',
            'num_keys', 'country_of_origin', 'description', 'fun_facts', 'manual_url',
            'variant_label', 'rarity_score', 'weirdness_score', 'tags (comma-separated)'].map(col => (
            <span key={col} className="inline-block mr-2 mb-1 text-[10px] font-mono bg-zinc-800 border border-zinc-700 text-zinc-400 px-2 py-0.5 rounded">
              {col}
            </span>
          ))}
        </div>

        {error && (
          <div className="bg-red-950/40 border border-red-800/50 text-red-400 font-mono text-xs px-3 py-2 rounded-lg">{error}</div>
        )}

        {result && (
          <div className="bg-zinc-800/40 border border-zinc-700 rounded-xl p-4 space-y-2">
            <div className="flex gap-6">
              <div>
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Created</p>
                <p className="text-2xl font-bold font-mono text-green-400">{result.created}</p>
              </div>
              <div>
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Skipped</p>
                <p className="text-2xl font-bold font-mono text-zinc-400">{result.skipped}</p>
              </div>
              {result.errors.length > 0 && (
                <div>
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Errors</p>
                  <p className="text-2xl font-bold font-mono text-red-400">{result.errors.length}</p>
                </div>
              )}
            </div>
            {result.errors.length > 0 && (
              <div className="mt-2 space-y-1">
                {result.errors.map((e, i) => (
                  <p key={i} className="text-[10px] font-mono text-red-400/80">{e}</p>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          <label className={`cursor-pointer px-4 py-2 bg-zinc-800 border border-zinc-700 hover:border-amber-400/50 text-zinc-300 font-mono text-xs rounded-lg transition-colors ${importing ? 'opacity-50 pointer-events-none' : ''}`}>
            {file ? file.name : 'Choose CSV file'}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={e => { setFile(e.target.files?.[0] ?? null); setResult(null); }}
            />
          </label>
          <button
            onClick={handleImport}
            disabled={!file || importing}
            className="px-5 py-2 bg-amber-400 text-zinc-950 rounded-lg font-mono text-sm font-bold hover:bg-amber-300 transition-colors disabled:opacity-40"
          >
            {importing ? 'Importing…' : '⬆ Import'}
          </button>
          {file && !importing && (
            <button
              onClick={() => { setFile(null); setResult(null); }}
              className="text-xs font-mono text-zinc-600 hover:text-zinc-400 transition-colors"
            >✕ clear</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────── Submissions tab ── */
const VERDICTS: { key: TriageVerdict['verdict']; label: string; badge: string; hint: string }[] = [
  { key: 'ready',     label: 'Ready',      badge: 'text-green-400 bg-green-950/40 border-green-900/50',   hint: 'Clean name and a year' },
  { key: 'no_year',   label: 'No year',    badge: 'text-zinc-400 bg-zinc-800/60 border-zinc-700',          hint: 'Clean name, year unknown' },
  { key: 'fixable',   label: 'Fixable',    badge: 'text-sky-400 bg-sky-950/40 border-sky-900/50',          hint: 'Year stuck in the name — one click fixes it' },
  { key: 'needs_fix', label: 'Needs fix',  badge: 'text-amber-400 bg-amber-950/40 border-amber-900/50',    hint: 'Name looks cut off by the scraper' },
  { key: 'duplicate', label: 'Duplicate',  badge: 'text-red-400 bg-red-950/30 border-red-900/40',          hint: 'Same calc already approved or pending' },
  { key: 'not_calc',  label: 'Not a calc', badge: 'text-fuchsia-400 bg-fuchsia-950/30 border-fuchsia-900/40', hint: 'Scraped page text, an accessory, or an organizer' },
];
const VERDICT_META = Object.fromEntries(VERDICTS.map(v => [v.key, v]));

function SubmissionsTab() {
  const [calcs, setCalcs] = useState<Calculator[]>([]);
  const [triage, setTriage] = useState<Record<string, TriageVerdict>>({});
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [filterMake, setFilterMake] = useState('');
  const [filterVerdict, setFilterVerdict] = useState<TriageVerdict['verdict'] | ''>('');
  const [filterType, setFilterType] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const refreshTriage = useCallback(() => api.admin.triage().then(setTriage).catch(() => {}), []);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([api.admin.pendingSubmissions(), api.admin.triage().catch(() => ({}))])
      .then(([c, t]) => { setCalcs(c); setTriage(t); })
      .catch(e => setError(e?.message || 'Failed to load submissions'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const verdictOf = (c: Calculator) => triage[c.id]?.verdict;
  // Variants (retailer/colour editions) are approved/rejected together with their base model
  // An edition whose base model is NOT in the queue (e.g. already live) is listed as its own row
  const pendingIds = useMemo(() => new Set(calcs.map(c => c.id)), [calcs]);
  const isGrouped = useCallback((c: Calculator) => !!c.parent_id && pendingIds.has(c.parent_id), [pendingIds]);
  const variantsOf = useMemo(() => {
    const m: Record<string, Calculator[]> = {};
    for (const c of calcs) if (isGrouped(c)) (m[c.parent_id!] ??= []).push(c);
    return m;
  }, [calcs, isGrouped]);
  const baseCalcs = useMemo(() => calcs.filter(c => !isGrouped(c)), [calcs, isGrouped]);
  const makes = useMemo(() => [...new Set(baseCalcs.map(c => c.make))].sort(), [baseCalcs]);
  const types = useMemo(() => [...new Set(baseCalcs.map(c => c.calc_type).filter(Boolean))].sort(), [baseCalcs]);
  const byId = useMemo(() => Object.fromEntries(calcs.map(c => [c.id, c])), [calcs]);

  const verdictCounts = useMemo(() => {
    const n: Record<string, number> = {};
    for (const c of baseCalcs) { const v = triage[c.id]?.verdict; if (v) n[v] = (n[v] ?? 0) + 1; }
    return n;
  }, [baseCalcs, triage]);

  const filtered = useMemo(() => baseCalcs.filter(c => {
    if (filterMake && c.make !== filterMake) return false;
    if (filterType && c.calc_type !== filterType) return false;
    if (filterVerdict && triage[c.id]?.verdict !== filterVerdict) return false;
    if (search) return `${c.make} ${c.model}`.toLowerCase().includes(search.toLowerCase());
    return true;
  }), [baseCalcs, triage, filterMake, filterType, filterVerdict, search]);

  const grouped = useMemo(() => {
    const g: Record<string, Calculator[]> = {};
    for (const c of filtered) (g[c.make] ??= []).push(c);
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  const setActingIds = (ids: string[], on: boolean) =>
    setActing(prev => { const n = new Set(prev); ids.forEach(id => on ? n.add(id) : n.delete(id)); return n; });

  const removeLocal = (ids: string[]) => {
    const gone = new Set(ids);
    setCalcs(prev => prev.filter(c => !gone.has(c.id) && !(c.parent_id && gone.has(c.parent_id))));
  };

  const approveMany = async (ids: string[]) => {
    if (!ids.length) return;
    setActingIds(ids, true);
    try { await api.admin.bulkApprove(ids); removeLocal(ids); }
    catch (e) { setError(e instanceof Error ? e.message : 'Approve failed'); }
    finally { setActingIds(ids, false); refreshTriage(); }
  };

  const rejectMany = async (ids: string[]) => {
    if (!ids.length) return;
    setActingIds(ids, true);
    try { await api.admin.bulkReject(ids); removeLocal(ids); }
    catch (e) { setError(e instanceof Error ? e.message : 'Reject failed'); }
    finally { setActingIds(ids, false); refreshTriage(); }
  };

  const saveName = async (c: Calculator, model: string, year?: number) => {
    setActingIds([c.id], true);
    try {
      const patch: Partial<Calculator> = { model };
      if (year && !c.year_introduced) patch.year_introduced = year;
      const updated = await api.calculators.update(c.id, patch);
      setCalcs(prev => prev.map(x => x.id === c.id ? { ...x, ...updated } : x));
      await refreshTriage();
    } catch (e) { setError(e instanceof Error ? e.message : 'Rename failed'); }
    finally { setActingIds([c.id], false); }
  };

  const rename = (c: Calculator) => {
    const next = window.prompt(`Rename ${c.make} model`, c.model);
    if (next && next.trim() && next.trim() !== c.model) saveName(c, next.trim());
  };

  const fixAll = async (ids: string[]) => {
    for (const id of ids) {
      const c = byId[id]; const t = triage[id];
      if (c && t?.suggested_model) await saveName(c, t.suggested_model, t.suggested_year);
    }
  };

  const toggleCollapse = (make: string) =>
    setCollapsed(prev => { const n = new Set(prev); n.has(make) ? n.delete(make) : n.add(make); return n; });

  if (loading) return <div className="text-zinc-600 font-mono text-sm animate-pulse py-8">Loading…</div>;
  if (error && calcs.length === 0) return (
    <div className="py-8 text-center">
      <p className="text-red-400 font-mono text-sm mb-3">{error}</p>
      <button onClick={load} className="text-xs font-mono text-zinc-500 hover:text-zinc-300">Retry</button>
    </div>
  );
  if (calcs.length === 0) return (
    <div className="text-center py-16">
      <p className="text-zinc-600 font-mono text-sm">No pending submissions 🎉</p>
    </div>
  );

  const dupIds = baseCalcs.filter(c => verdictOf(c) === 'duplicate').map(c => c.id);
  const fixableIds = baseCalcs.filter(c => verdictOf(c) === 'fixable').map(c => c.id);
  const notCalcIds = baseCalcs.filter(c => verdictOf(c) === 'not_calc').map(c => c.id);

  return (
    <div className="space-y-4 max-w-4xl">
      {error && (
        <div className="flex items-center gap-3 bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2">
          <p className="text-red-400 font-mono text-xs flex-1">{error}</p>
          <button onClick={() => setError(null)} className="text-red-400/60 hover:text-red-300 text-sm">×</button>
        </div>
      )}

      {/* Triage summary */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
            Triage · {baseCalcs.length} pending{calcs.length > baseCalcs.length ? ` (+${calcs.length - baseCalcs.length} variants)` : ''}
          </p>
          <div className="flex gap-2 flex-wrap">
            {fixableIds.length > 0 && (
              <button onClick={() => fixAll(fixableIds)} disabled={fixableIds.some(id => acting.has(id))}
                className="text-xs font-mono px-2.5 py-1 rounded bg-sky-950/40 text-sky-400 border border-sky-900/50 hover:bg-sky-900/40 transition-colors disabled:opacity-40">
                ✎ Fix {fixableIds.length} names
              </button>
            )}
            {notCalcIds.length > 0 && (
              <button onClick={() => { if (confirm(`Reject ${notCalcIds.length} entries that aren't calculators (scraped text, accessories, organizers)? Check the "Not a calc" filter first if unsure.`)) rejectMany(notCalcIds); }}
                disabled={notCalcIds.some(id => acting.has(id))}
                className="text-xs font-mono px-2.5 py-1 rounded bg-fuchsia-950/30 text-fuchsia-400 border border-fuchsia-900/40 hover:bg-fuchsia-900/30 transition-colors disabled:opacity-40">
                ✕ Reject {notCalcIds.length} non-calcs
              </button>
            )}
            {dupIds.length > 0 && (
              <button onClick={() => { if (confirm(`Reject ${dupIds.length} duplicates? The better copy of each is kept.`)) rejectMany(dupIds); }}
                disabled={dupIds.some(id => acting.has(id))}
                className="text-xs font-mono px-2.5 py-1 rounded bg-red-950/30 text-red-400 border border-red-900/40 hover:bg-red-900/30 transition-colors disabled:opacity-40">
                ✕ Reject {dupIds.length} duplicates
              </button>
            )}
          </div>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setFilterVerdict('')}
            className={`text-xs px-3 py-1 rounded-full font-mono border transition-colors ${
              !filterVerdict ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold' : 'border-zinc-700 text-zinc-500 hover:text-zinc-300'
            }`}>all {baseCalcs.length}</button>
          {VERDICTS.filter(v => verdictCounts[v.key]).map(v => (
            <button key={v.key} onClick={() => setFilterVerdict(filterVerdict === v.key ? '' : v.key)} title={v.hint}
              className={`text-xs px-3 py-1 rounded-full font-mono border transition-colors ${
                filterVerdict === v.key ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold' : v.badge
              }`}>
              {v.label} {verdictCounts[v.key]}
            </button>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <input type="search" placeholder="Search model…" value={search} onChange={e => setSearch(e.target.value)}
          className="text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-zinc-600 w-44" />
        <select value={filterMake} onChange={e => setFilterMake(e.target.value)}
          className="text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-600">
          <option value="">All brands</option>
          {makes.map(m => <option key={m} value={m}>{m} ({baseCalcs.filter(c => c.make === m).length})</option>)}
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-600">
          <option value="">All types</option>
          {types.map(t => <option key={t} value={t!}>{t} ({baseCalcs.filter(c => c.calc_type === t).length})</option>)}
        </select>
        {(search || filterMake || filterVerdict || filterType) && (
          <button onClick={() => { setSearch(''); setFilterMake(''); setFilterVerdict(''); setFilterType(''); }}
            className="text-xs font-mono text-zinc-600 hover:text-zinc-300">✕ clear</button>
        )}
        <span className="text-[11px] font-mono text-zinc-600 ml-auto">{filtered.length} shown</span>
      </div>

      {/* Brand groups */}
      {grouped.map(([make, makeCalcs]) => {
        const isCollapsed = collapsed.has(make);
        const isBusy = makeCalcs.some(c => acting.has(c.id));
        const readyIds = makeCalcs.filter(c => verdictOf(c) === 'ready').map(c => c.id);
        const cleanIds = makeCalcs.filter(c => verdictOf(c) === 'ready' || verdictOf(c) === 'no_year').map(c => c.id);
        return (
          <div key={make} className="border border-zinc-800 rounded-xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-zinc-900/80 flex-wrap">
              <button onClick={() => toggleCollapse(make)} className="text-zinc-500 text-[10px] w-4 text-left select-none">
                {isCollapsed ? '▶' : '▼'}
              </button>
              <span className="font-mono font-bold text-zinc-200 text-sm">{make}</span>
              <span className="text-[11px] font-mono text-zinc-500">{makeCalcs.length} shown</span>
              <div className="ml-auto flex items-center gap-2 flex-wrap">
                {readyIds.length > 0 && (
                  <button onClick={() => approveMany(readyIds)} disabled={isBusy}
                    className="text-xs font-mono px-2.5 py-1 rounded bg-green-900/40 text-green-400 border border-green-900/50 hover:bg-green-900/60 transition-colors disabled:opacity-40">
                    ✓ Approve {readyIds.length} ready
                  </button>
                )}
                {cleanIds.length > readyIds.length && (
                  <button onClick={() => approveMany(cleanIds)} disabled={isBusy}
                    className="text-xs font-mono px-2.5 py-1 rounded bg-green-950/30 text-green-500/80 border border-green-900/40 hover:bg-green-900/40 transition-colors disabled:opacity-40"
                    title="Ready + clean names without a year">
                    ✓ + no-year ({cleanIds.length})
                  </button>
                )}
                <button onClick={() => { if (confirm(`Reject all ${makeCalcs.length} shown ${make} submissions?`)) rejectMany(makeCalcs.map(c => c.id)); }}
                  disabled={isBusy}
                  className="text-xs font-mono px-2.5 py-1 rounded bg-red-900/20 text-red-400 border border-red-900/30 hover:bg-red-900/30 transition-colors disabled:opacity-40">
                  ✕ Reject shown
                </button>
              </div>
            </div>

            {!isCollapsed && (
              <table className="w-full">
                <thead>
                  <tr className="border-t border-b border-zinc-800 text-zinc-600 text-[10px] font-mono uppercase tracking-wider">
                    <th className="text-left px-4 py-2">Model</th>
                    <th className="text-left px-3 py-2">Triage</th>
                    <th className="text-left px-3 py-2 hidden sm:table-cell">Type</th>
                    <th className="text-left px-3 py-2 hidden sm:table-cell">Year</th>
                    <th className="px-3 py-2 w-24"></th>
                  </tr>
                </thead>
                <tbody>
                  {makeCalcs.map(c => {
                    const t = triage[c.id];
                    const meta = t ? VERDICT_META[t.verdict] : undefined;
                    const dupTarget = t?.duplicate_of ? byId[t.duplicate_of] : undefined;
                    return (
                      <tr key={c.id}
                        className={`border-b border-zinc-800/40 hover:bg-zinc-800/20 text-xs font-mono transition-opacity ${acting.has(c.id) ? 'opacity-30' : ''}`}>
                        <td className="px-4 py-2 text-zinc-200 font-bold">
                          <button onClick={() => rename(c)} className="text-left hover:text-amber-400 transition-colors" title="Rename">
                            {c.model}
                          </button>
                          {c.parent_id && (
                            <Link href={`/calculators/${c.parent_id}`} target="_blank"
                              className="ml-2 text-[10px] font-normal text-zinc-600 hover:text-amber-400">edition of a live model ↗</Link>
                          )}
                          {variantsOf[c.id]?.length ? (
                            <p className="text-[10px] font-normal text-zinc-600 mt-0.5" title="Approved or rejected together with this model">
                              + {variantsOf[c.id].map(v => v.variant_label || v.model).join(' · ')}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">
                          {meta && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.badge}`}
                                title={t?.issues?.join(', ') || meta.hint}>{meta.label}</span>
                              {t?.verdict === 'duplicate' && (
                                t.duplicate_of_label === 'approved'
                                  ? <Link href={`/calculators/${t.duplicate_of}`} target="_blank" className="text-[10px] text-zinc-500 hover:text-amber-400">of live ↗</Link>
                                  : <span className="text-[10px] text-zinc-600 truncate max-w-[10rem]">of “{dupTarget?.model ?? 'pending copy'}”</span>
                              )}
                              {t?.verdict === 'needs_fix' && <span className="text-[10px] text-zinc-600">{t.issues?.join(', ')}</span>}
                              {t?.verdict === 'fixable' && t.suggested_model && (
                                <button onClick={() => saveName(c, t.suggested_model!, t.suggested_year)} disabled={acting.has(c.id)}
                                  className="text-[10px] text-sky-400 hover:text-sky-300">→ “{t.suggested_model}”</button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-zinc-500 hidden sm:table-cell">{c.calc_type || '—'}</td>
                        <td className="px-3 py-2 text-zinc-500 hidden sm:table-cell">{c.year_introduced || '—'}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-3">
                            <Link href={`/calculators/${c.id}`} target="_blank"
                              className="text-zinc-600 hover:text-amber-400 transition-colors" title="Preview">↗</Link>
                            <button onClick={() => approveMany([c.id])} disabled={acting.has(c.id)}
                              className="text-green-500 hover:text-green-300 transition-colors disabled:opacity-30 font-bold" title="Approve">✓</button>
                            <button onClick={() => rejectMany([c.id])} disabled={acting.has(c.id)}
                              className="text-red-500 hover:text-red-300 transition-colors disabled:opacity-30" title="Reject">✕</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ────────────────────────────────── Requests tab ── */
function RequestsTab() {
  const [requests, setRequests] = useState<CalcRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'fulfilled' | 'declined' | ''>('pending');
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRequests(await api.admin.calcRequests(filter || undefined)); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const update = async (id: string, status: string) => {
    setActing(id);
    try {
      const updated = await api.admin.updateCalcRequest(id, status);
      setRequests(prev => filter ? prev.filter(r => r.id !== id) : prev.map(r => r.id === id ? updated : r));
    } catch { /* ignore */ }
    finally { setActing(null); }
  };

  const pending = requests.filter(r => r.status === 'pending');

  return (
    <>
      <div className="flex gap-2 mb-6">
        {(['pending', 'fulfilled', 'declined', ''] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full font-mono border transition-colors ${
              filter === f
                ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                : 'text-zinc-500 border-zinc-700 hover:border-zinc-500 hover:text-zinc-300'
            }`}>
            {f || 'all'}
            {f === 'pending' && pending.length > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">{pending.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-zinc-600 font-mono text-sm animate-pulse">Loading…</div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16 text-zinc-600 font-mono text-sm">
          <div className="text-4xl mb-3">📬</div>
          No requests in this queue.
        </div>
      ) : (
        <div className="space-y-3 max-w-3xl">
          {requests.map(r => (
            <div key={r.id} className={`bg-zinc-900 border rounded-xl p-4 ${
              r.status === 'pending' ? 'border-amber-900/40' :
              r.status === 'fulfilled' ? 'border-green-900/40' : 'border-zinc-800'
            }`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <p className="font-mono font-bold text-zinc-100 text-sm">{r.make} {r.model}</p>
                  <p className="text-[10px] font-mono text-zinc-600 mt-0.5">
                    {r.year ? `${r.year} · ` : ''}{new Date(r.created_at).toLocaleDateString()}
                  </p>
                  {r.notes && (
                    <p className="text-xs font-mono text-zinc-500 mt-2 italic">"{r.notes}"</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`text-[9px] px-2 py-0.5 rounded font-mono font-bold ${
                    r.status === 'pending'   ? 'bg-amber-900/30 text-amber-400' :
                    r.status === 'fulfilled' ? 'bg-green-900/30 text-green-400' :
                                               'bg-zinc-800 text-zinc-500'
                  }`}>{r.status}</span>
                  {r.status === 'pending' && (
                    <div className="flex gap-2">
                      <button onClick={() => update(r.id, 'fulfilled')} disabled={acting === r.id}
                        className="text-xs font-mono px-2.5 py-1 bg-green-900/40 text-green-400 border border-green-900/50 rounded-lg hover:bg-green-900/60 transition-colors disabled:opacity-50">
                        {acting === r.id ? '…' : '✓ fulfilled'}
                      </button>
                      <button onClick={() => update(r.id, 'declined')} disabled={acting === r.id}
                        className="text-xs font-mono px-2.5 py-1 bg-red-900/20 text-red-400 border border-red-900/30 rounded-lg hover:bg-red-900/30 transition-colors disabled:opacity-50">
                        ✕ decline
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
