'use client'

import { useEffect, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'
import { EntityFormShell, Field, inputClass } from '../../../components/admin/entity-form-shell'

const DISTRICTS = [
  'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam',
  'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode',
  'Wayanad', 'Kannur', 'Kasaragod',
]
const TYPES = ['doctor', 'therapist', 'pharmacist', 'government', 'clinic', 'teaching']

type Job = {
  id: string
  title: string
  description: string
  type: string
  district: string | null
  salary: string | null
  user?: { name: string | null; email: string }
  createdAt: string
  status?: 'pending' | 'active' | 'closed' | 'rejected'
  featured?: boolean
  urgent?: boolean
  kind?: 'hiring' | 'availability'
  clinic?: string | null
  applicationCount?: number
}

type StatusTab = 'all' | 'pending' | 'active' | 'closed' | 'rejected'

const empty = { title: '', description: '', type: '', district: '', salary: '' }

const STATUS_TONE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800',
  active: 'bg-emerald-50 text-emerald-700',
  closed: 'bg-gray-100 text-gray-600',
  rejected: 'bg-rose-50 text-rose-700',
}

// DB status "active" is surfaced to admins as "Approved" â the approval
// queue vocab (spec) doesn't distinguish live-and-approved from just-active.
const TAB_LABEL: Record<StatusTab, string> = {
  pending: 'Pending', active: 'Approved', rejected: 'Rejected', closed: 'Closed', all: 'All',
}
const STATUS_LABEL: Record<string, string> = { active: 'Approved', pending: 'Pending', rejected: 'Rejected', closed: 'Closed' }

export default function JobsAdminPage() {
  const [items, setItems] = useState<Job[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...empty })
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<StatusTab>('pending')
  // Bulk selection â id set of jobs the admin has ticked. Cleared on tab
  // switch/reload so the action bar can't operate on stale ids.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  // Reject modal state â { id, title } while open, null when closed.
  const [rejecting, setRejecting] = useState<{ id: string; title: string } | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  // Remove modal state â single-job permanent-deletion confirmation.
  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null)
  const [removingBusy, setRemovingBusy] = useState(false)

  async function load() {
    setLoading(true); setError(null); setSelected(new Set())
    try {
      const qs = tab === 'all' ? 'status=all&includeAll=1' : `status=${tab}&includeAll=1`
      const data = await adminApi.get<{ jobs: Job[]; pagination: unknown }>(`/jobs?${qs}&limit=200`)
      setItems(data.jobs)
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [tab])

  async function setStatus(id: string, status: 'active' | 'rejected' | 'closed' | 'pending') {
    try { await adminApi.patch(`/jobs/${id}`, { status }); await load() }
    catch (e) { alert(String(e)) }
  }

  async function approve(id: string) {
    try { await adminApi.patch(`/jobs-portal/admin/jobs/${id}/approve`, {}); await load() }
    catch (e) { alert(String(e)) }
  }
  async function submitReject() {
    if (!rejecting) return
    const reason = rejectReason.trim()
    if (!reason) { alert('Reason required'); return }
    try {
      await adminApi.patch(`/jobs-portal/admin/jobs/${rejecting.id}/reject`, { reason })
      setRejecting(null); setRejectReason(''); await load()
    } catch (e) { alert(String(e)) }
  }
  async function bulkApprove() {
    const ids = [...selected]
    if (!ids.length) return
    if (!confirm(`Approve ${ids.length} job${ids.length === 1 ? '' : 's'}?`)) return
    setBulkBusy(true)
    try {
      await adminApi.patch(`/jobs-portal/admin/jobs/bulk-approve`, { ids })
      await load()
    } catch (e) { alert(String(e)) } finally { setBulkBusy(false) }
  }
  async function bulkRemove() {
    const ids = [...selected]
    if (!ids.length) return
    if (!confirm(`Permanently delete ${ids.length} job${ids.length === 1 ? '' : 's'}? This cannot be undone.`)) return
    setBulkBusy(true)
    try {
      await Promise.all(ids.map((id) => adminApi.del(`/jobs/${id}`)))
      await load()
    } catch (e) { alert(String(e)) } finally { setBulkBusy(false) }
  }
  async function confirmRemove() {
    if (!removing) return
    setRemovingBusy(true)
    try {
      await adminApi.del(`/jobs/${removing.id}`)
      setRemoving(null)
      await load()
    } catch (e) { alert(String(e)) } finally { setRemovingBusy(false) }
  }
  function toggleOne(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  }
  function toggleAllVisible() {
    setSelected((s) => {
      const visibleIds = items.map((j) => j.id)
      const allOn = visibleIds.every((id) => s.has(id)) && visibleIds.length > 0
      return allOn ? new Set() : new Set(visibleIds)
    })
  }
  async function toggleFeatured(j: Job) {
    try { await adminApi.patch(`/jobs/${j.id}`, { featured: !j.featured }); await load() }
    catch (e) { alert(String(e)) }
  }

  const stats = {
    total: items.length,
    pending: items.filter((j) => j.status === 'pending').length,
    active: items.filter((j) => j.status === 'active').length,
    apps: items.reduce((a, j) => a + (j.applicationCount ?? 0), 0),
  }

  function startEdit(j: Job) {
    setEditingId(j.id)
    setForm({ title: j.title, description: j.description, type: j.type, district: j.district ?? '', salary: j.salary ?? '' })
    setShowForm(true)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true)
    try {
      if (editingId) await adminApi.patch(`/jobs/${editingId}`, form)
      else await adminApi.post('/jobs', form)
      setShowForm(false); await load()
    } catch (err) { alert(String(err)) } finally { setSaving(false) }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Jobs</h1>
          <p className="text-gray-600 mt-1">{items.length} loaded</p>
        </div>
        {!showForm && (
          <button onClick={() => { setEditingId(null); setForm({ ...empty }); setShowForm(true) }} className="px-4 py-2 bg-kerala-700 text-white rounded text-sm hover:bg-kerala-800">
            + New job
          </button>
        )}
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Total" value={stats.total} />
        <Stat label="Pending review" value={stats.pending} tone="amber" />
        <Stat label="Active" value={stats.active} tone="kerala" />
        <Stat label="Applications" value={stats.apps} />
      </div>

      <nav className="inline-flex bg-gray-100 rounded-md p-1 text-sm">
        {(['pending', 'active', 'rejected', 'closed', 'all'] as StatusTab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className='px-3 py-1.5 rounded ' + (tab === t ? 'bg-white shadow-sm font-semibold' : 'text-gray-600')}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </nav>

      {selected.size > 0 && (
        <div className="flex items-center justify-between gap-3 bg-kerala-50 border border-kerala-200 rounded-md px-4 py-2.5 text-sm">
          <span className="text-kerala-800 font-medium">{selected.size} selected</span>
          <div className="flex items-center gap-2">
            <button onClick={bulkApprove} disabled={bulkBusy} className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded text-xs font-semibold">
              {bulkBusy ? 'Workingâ¦' : `Approve ${selected.size}`}
            </button>
            <button onClick={bulkRemove} disabled={bulkBusy} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded text-xs font-semibold">
              {bulkBusy ? 'Workingâ¦' : `Delete ${selected.size}`}
            </button>
            <button onClick={() => setSelected(new Set())} className="px-3 py-1.5 border border-gray-300 hover:bg-white rounded text-xs">Clear</button>
          </div>
        </div>
      )}

      {error && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">{error}</div>}

      {showForm && (
        <EntityFormShell title="job" isEditing={!!editingId} onSubmit={save} onCancel={() => setShowForm(false)} saving={saving}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Title *">
              <input required className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Type *">
              <select required className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="">â select â</option>
                {TYPES,map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="District">
              <select className={inputClass} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
                <option value="">â anywhere â</option>
                {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Salary">
              <input className={inputClass} value={form.salary} onChange={(e) =>Ù]ÜJÈÜKØ[\NK\Ù][YHJ_HXÙZÛ\H¸ ®MH8 ®MÌÈ[ÛÏÑY[Ù]Y[X[H\ØÜ\[Û
^\XH\]Z\YÝÜÏ^Í_HÛ\ÜÓ[YO^Ú[]Û\ÜßH[YO^ÙÜK\ØÜ\[ÛHÛÚ[ÙO^ÊJHOÙ]ÜJÈÜK\ØÜ\[ÛK\Ù][YHJ_HÏÑY[Ñ[]QÜTÚ[
_B]Û\ÜÓ[YOHË]Ú]HÜ\Ý[Y[ÈÝ\ÝËZY[XHÛ\ÜÓ[YOHËY[^\ÛHXYÛ\ÜÓ[YOHËYÜ^KML^[Y^YÜ^KMÛ\ÜÓ[YOHLÈKLHËN[]\OHÚXÚØÞ\XK[X[HÙ[XÝ[ÚXÚÙY^Ú][\Ë[Ý	][\Ë]\J
HOÙ[XÝY\ÊY
J_BÛÚ[ÙO^ÝÙÙÛP[\ÚX_BÏÝÛ\ÜÓ[YOHMKLHØ]OÝÛ\ÜÓ[YOHMKLHÜÝYOÝÛ\ÜÓ[YOHMKLH]OÝÛ\ÜÓ[YOHMKLH\OÝÛ\ÜÓ[YOHMKLHÝ]\ÏÝÛ\ÜÓ[YOHMKLH^\YÚXÝ[ÛÏÝÝÝXYÙHÛ\ÜÓ[YOH]YK^HÛØY[È	ÛÛÜ[^ÍßHÛ\ÜÓ[YOHMKN^XÙ[\^YÜ^KMLØY[ø )ÝÝBÈ[ØY[È	][\Ë[ÝOOH	
ÛÛÜ[^ÍßHÛ\ÜÓ[YOHMKN^XÙ[\^YÜ^KMLÈØÈ[\È]Y]YKÝÝ
_BÚ][\ËX\

HO
Ù^O^ÚYHÛ\ÜÓ[YO^ÜÙ[XÝY\ÊY
HÈ	ØËZÙ\[KMLÍ	È	ÉßOÛ\ÜÓ[YOHLÈKLH[]\OHÚXÚØÞ\XK[X[^ØÙ[XÝ	Ú]_XBÚXÚÙY^ÜÙ[XÝY\ÊY
_BÛÚ[ÙO^Ê
HOÙÙÛSÛJY
_BÏÝÛ\ÜÓ[YOHMKLH]Û\ÜÓ[YOHÛ[YY][HÚ]_OÙ]]Û\ÜÓ[YOH^VÌL\H^YÜ^KML]LHÚÛ[XÈÏÈ	ø %	ßHÚX]\Y	Ü[Û\ÜÓ[YOH^X[X\MÌ[LH¸¦!OÜÜ[HÚ\Ù[	Ü[Û\ÜÓ[YOH^\ÜÙKMÌ[LHOÜÜ[BÙ]ÝÛ\ÜÓ[YOHMKLH^^È^YÜ^KMLÚ\Ù\Ë[XZ[ÏÈ	ø %	ßOÝÛ\ÜÓ[YOHMKLH^^È^YÜ^KMLX[\[[\ÈÚ]\ÜXÙK[ÝÜ\Û]È]JÜX]Y]
KÓØØ[Q]TÝ[Ê	Ù[QÐËÈ^N	ÌYYÚ]	Ë[Û	ÜÚÜ	ËYX\	Û[Y\XÉÈJ_BÝÛ\ÜÓ[YOHMKLH^^È^YÜ^KMÚ\_OÝÛ\ÜÓ[YOHMKLHÜ[Û\ÜÓ[YO^ÉÚ[[KXØÚÈLKLHÝ[YY[^VÌLH\\Ø\ÙHXÚÚ[Ë]ÚY\Û\Ù[ZXÛ	È
È
ÕUT×ÕÓVÚÝ]\ÈÏÈ	ØXÝ]I×HÏÈ	ØËYÜ^KLL^YÜ^KM	Ê_OÔÕUT×ÓPSÚÝ]\ÈÏÈ	ØXÝ]I×HÏÈ
Ý]\ÈÏÈ	ØXÝ]IÊ_BÜÜ[ÝÛ\ÜÓ[YOHMKLH^\YÚÜXÙK^LÚ]\ÜXÙK[ÝÜ\ÚÝ]\ÈOOH	Ü[[ÉÈ	
]ÛÛÛXÚÏ^Ê
HO\ÝJY
_HÛ\ÜÓ[YOHLHKLHËY[Y\[MÌÝ\ËY[Y\[N^]Ú]HÝ[Y^^ÈÛ\Ù[ZXÛ\ÝOØ]Û]ÛÛÛXÚÏ^Ê
HOÙ]ZXÝ[ÊÈYY]N]HJ_HÛ\ÜÓ[YOHLHKLHË\ÜÙKMÝ\Ë\ÜÙKMÌ^]Ú]HÝ[Y^^ÈÛ\Ù[ZXÛZXÝØ]ÛÏ
_BÚÝ]\ÈOOH	ÜZXÝY	È	
]ÛÛÛXÚÏ^Ê
HO\ÝJY
_HÛ\ÜÓ[YOH^Y[Y\[MÌÝ\[\[H^^ÈKX\ÝOØ]Û
_BÚÝ]\ÈOOH	ØXÝ]IÈ	
]ÛÛÛXÚÏ^Ê
HOÙ]Ý]\ÊY	ØÛÜÙY	Ê_HÛ\ÜÓ[YOH^YÜ^KMÌÝ\[\[H^^ÈÛÜÙOØ]Û
_BHY^ØØYZ[ÚØËÉÚYKØ[[]XÜØHÛ\ÜÓ[YOH^ZÙ\[KMÌÝ\[\[H^^È[[]XÜÏØOHY^ØØYZ[ÚØËÉÚYKØ\XØ][ÛØHÛ\ÜÓ[YOH^ZÙ\[KMÌÝ\[\[H^^È\ÏØO]ÛÛÛXÚÏ^Ê
HOÙÙÛQX]\Y
_HÛ\ÜÓ[YOH^X[X\MÌÝ\[\[H^^ÈÚX]\YÈ	Õ[X]\IÈ	ÑX]\IßOØ]Û]ÛÛÛXÚÏ^Ê
HOÝ\Y]
_HÛ\ÜÓ[YOH^ZÙ\[KMÌÝ\[\[H^^ÈY]Ø]Û]ÛÛÛXÚÏ^Ê
HOÙ][[Ý[ÊÈYY]N]HJ_BÛ\ÜÓ[YOH^\YMÝ\^\YNÝ\[\[H^^ÈÛ\Ù[ZXÛ[[ÝBØ]ÛÝÝ
J_BÝÙOÝXOÙ]ËÊZXÝ[Ù[
ßBÜZXÝ[È	
]Û\ÜÓ[YOH^Y[Ù]LMLËXXÚËÍ^][\ËXÙ[\\ÝYKXÙ[\MÛÛXÚÏ^Ê
HOÈÙ]ZXÝ[Ê[
NÈÙ]ZXÝX\ÛÛ	ÉÊH_O]Û\ÜÓ[YOHË]Ú]HÝ[Y[ÈÚYÝË^X^]Ë[ÈËY[MÛÛXÚÏ^ÊJHOKÝÜÜYØ][Û
_OÛ\ÜÓ[YOH^[ÈÛ\Ù[ZXÛ^Z[ÈZXÝØÚÛ\ÜÓ[YOH^\ÛH^YÜ^KM]LH[KXÛ[\L][ÎÞÜZXÝ[Ë]_I][ÎÏÜX[Û\ÜÓ[YOHØÚÈ^VÌL\H\\Ø\ÙHXÚÚ[Ë]ÚY\^ZÙ\[KMÌÛ\Ù[ZXÛ]MXLHX\ÛÛ
Ù[ÈÜÝ\H
ÛX[^\XB]]ÑØÝ\ÂÝÜÏ^ÍBX^[Ý^ÍLB[YO^ÜZXÝX\ÛÛBÛÚ[ÙO^ÊJHOÙ]ZXÝX\ÛÛK\Ù][YJ_BXÙZÛ\HKË\XØ]HÜÝ[ÈÈZ\ÜÚ[ÈØ[\H]Z[ÈÈÛXÞH[Û][Û¸ )Û\ÜÓ[YO^Ú[]Û\ÜßBÏÛ\ÜÓ[YOH^VÌL\H^YÜ^KML]LHÜZXÝX\ÛÛ[ÝKÍL8 %Ú]Ð\Ú[HÙ[ÈHÜÝ\Ü]Û\ÜÓ[YOH]M^\ÝYKY[Ø\L]ÛÛÛXÚÏ^Ê
HOÈÙ]ZXÝ[Ê[
NÈÙ]ZXÝX\ÛÛ	ÉÊH_HÛ\ÜÓ[YOHMKLÜ\Ü\YÜ^KLÌÝ[Y^\ÛHÝ\ËYÜ^KMLØ[Ù[Ø]Û]ÛÛÛXÚÏ^ÜÝXZ]ZXÝH\ØXY^È\ZXÝX\ÛÛ[J
_HÛ\ÜÓ[YOHMKLË\ÜÙKMÝ\Ë\ÜÙKMÌ\ØXYÜXÚ]KML^]Ú]HÝ[Y^\ÛHÛ\Ù[ZXÛZXÝ	[\ÈÝYOØ]ÛÙ]Ù]Ù]
_BËÊ[[ÝHÈ\X[[Y[]HÛÛ\X][Û[Ù[
ßBÜ[[Ý[È	
]Û\ÜÓ[YOH^Y[Ù]LMLËXXÚËÍL^][\ËXÙ[\\ÝYKXÙ[\MÛÛXÚÏ^Ê
HOÈY
\[[Ý[Ð\ÞJHÙ][[Ý[Ê[
H_B]Û\ÜÓ[YOHË]Ú]HÝ[Y[ÈÚYÝË^X^]Ë[YËY[MÛÛXÚÏ^ÊJHOKÝÜÜYØ][Û
_O]Û\ÜÓ[YOH^][\Ë\Ý\Ø\LÈXM]Û\ÜÓ[YOH^\Ú[ËLËLLLLÝ[YY[Ë\YLL^][\ËXÙ[\\ÝYKXÙ[\ÝÈÛ\ÜÓ[YOHËMHMH^\YM[HÛHÝÚÙOHÝ\[ÛÛÜY]ÐÞH]ÝÚÙS[XØ\HÝ[ÝÚÙS[ZÚ[HÝ[ÝÚÙUÚY^ÌHHLNH
ÛK
ÈLMLLMLÎR
Ë
LKLKNMKLK
N
H
ÛMH
MMLKLLLHHLKLZMLHHLH]ÓM
ÚMÏÜÝÏÙ]]Û\ÜÓ[YOH^X\ÙHÛ\Ù[ZXÛ^YÜ^KNL[[ÝHØÜÝÚÛ\ÜÓ[YOH^\ÛH^YÜ^KML]LH\ÈXÝ[Û\È\X[[[Ø[ÝH[ÛKÜÙ]Ù]]Û\ÜÓ[YOHËYÜ^KMLÜ\Ü\YÜ^KLÝ[Y[YMKLÈXMÛ\ÜÓ[YOH^\ÛHÛ[YY][H^YÜ^KN[KXÛ[\L][ÎÞÜ[[Ý[Ë]_I][ÎÏÜÙ]Û\ÜÓ[YOH^\ÛH^YÜ^KMXMH[[Ý[È\ÈÜÝÚ[Ü[Û\ÜÓ[YOHÛ\Ù[ZXÛ^YÜ^KN\X[[H[]OÜÜ[HØ\Ý[È[[\ÜÛØÚX]Y\XØ][ÛËHÜÝ\Ú[ÝH]]ÛX]XØ[HÝYYYÜ]Û\ÜÓ[YOH^\ÝYKY[Ø\L]ÛÛÛXÚÏ^Ê
HOÙ][[Ý[Ê[
_B\ØXY^Ü[[Ý[Ð\Þ_BÛ\ÜÓ[YOHMKLÜ\Ü\YÜ^KLÌÝ[Y^\ÛHÝ\ËYÜ^KML\ØXYÜXÚ]KMLØ[Ù[Ø]Û]ÛÛÛXÚÏ^ØÛÛ\T[[Ý_B\ØXY^Ü[[Ý[Ð\Þ_BÛ\ÜÓ[YOHMKLË\YMÝ\Ë\YMÌ\ØXYÜXÚ]KML^]Ú]HÝ[Y^\ÛHÛ\Ù[ZXÛ^][\ËXÙ[\Ø\LÜ[[Ý[Ð\ÞHÈ
ÝÈÛ\ÜÓ[YOHËMM[[X]K\Ü[[HÛHY]ÐÞHÚ\ÛHÛ\ÜÓ[YOHÜXÚ]KLHÞHLÞOHLHLÝÚÙOHÝ\[ÛÛÜÝÚÙUÚYHÏ]Û\ÜÓ[YOHÜXÚ]KMÍH[HÝ\[ÛÛÜHMLNNNÍKÍÌÈ
KÍÌÈL
ÏÜÝÏ[[Ý[ø )Ï
H	Ô[[ÝH\X[[IßBØ]ÛÙ]Ù]Ù]
_BÙ]
BB[Ý[ÛÝ]
ÈX[[YKÛHNÈX[Ý[ÎÈ[YN[X\ÈÛOÎ	Ø[X\È	ÚÙ\[IÈJHÂÛÛÝHÛHOOH	Ø[X\ÈÈ	Ý^X[X\MÌ	ÂÛHOOH	ÚÙ\[IÈÈ	Ý^ZÙ\[KMÌ	Â	Ý^YÜ^KNL	Â]\
]Û\ÜÓ[YOHË]Ú]HÜ\Ü\YÜ^KLLÝ[Y[YM]Û\ÜÓ[YO^Ø^LÛ\Ù\YX[\[[\È	ÝXOÝ[Y_OÙ]]Û\ÜÓ[YOH^VÌL\H\\Ø\ÙHXÚÚ[Ë]ÚY\^YÜ^KML]LHÛX[OÙ]Ù]
BB
