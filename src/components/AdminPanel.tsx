import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  MessageSquareText,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react'
import {
  adminChangePin,
  adminCreateLicense,
  adminDeleteLicense,
  adminListLicenses,
  adminResetDevice,
  adminToggleLicenseStatus,
  formatLicenseDate,
  generateLicenseCode,
  getPlanLabelKm,
  getShortDeviceId,
  isExpiredIso,
  isLicenseBackendConfigured,
  type AdminLicenseRecord,
  type LicensePlanType,
} from '../lib/licenseService'

interface AdminPanelProps {
  onClose: () => void
  onToast: (message: string) => void
}

const ADMIN_SESSION_PIN_KEY = 'invoice_kh_admin_session_pin'
type FilterMode = 'all' | 'bound' | 'unused' | 'revoked'

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose, onToast }) => {
  const [pinInput, setPinInput] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [activePin, setActivePin] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_PIN_KEY)
    } catch {
      return null
    }
  })

  const [licenses, setLicenses] = useState<AdminLicenseRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  // Create key form state
  const [newCode, setNewCode] = useState(() => generateLicenseCode('IKH'))
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [planType, setPlanType] = useState<LicensePlanType>('lifetime')
  const [notes, setNotes] = useState('')
  const [creating, setCreating] = useState(false)
  const [batchCreating, setBatchCreating] = useState(false)
  const [recentBatchCodes, setRecentBatchCodes] = useState<string[]>([])

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null)

  // Change password section
  const [showChangePin, setShowChangePin] = useState(false)
  const [nextPin, setNextPin] = useState('')
  const [confirmNextPin, setConfirmNextPin] = useState('')
  const [changingPin, setChangingPin] = useState(false)

  const fetchLicenses = async (pinToUse: string, silent = false) => {
    if (!silent) setLoading(true)
    setAuthError(null)
    const res = await adminListLicenses(pinToUse)
    if (!silent) setLoading(false)

    if (!res.ok) {
      if (res.reason === 'unauthorized') {
        try {
          sessionStorage.removeItem(ADMIN_SESSION_PIN_KEY)
        } catch {
          // ignore
        }
        setActivePin(null)
      }
      setAuthError(res.message)
      return false
    }

    setLicenses(res.licenses)
    setActivePin(pinToUse)
    try {
      sessionStorage.setItem(ADMIN_SESSION_PIN_KEY, pinToUse)
    } catch {
      // ignore
    }
    return true
  }

  useEffect(() => {
    if (isLicenseBackendConfigured && activePin) {
      void fetchLicenses(activePin)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pinInput.trim() || loading) return
    const ok = await fetchLicenses(pinInput.trim())
    if (ok) {
      setPinInput('')
      onToast('ចូលផ្ទាំងគ្រប់គ្រង Admin ដោយជោគជ័យ!')
    }
  }

  const handleLogoutAdmin = () => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_PIN_KEY)
    } catch {
      // ignore
    }
    setActivePin(null)
    setLicenses([])
    setRecentBatchCodes([])
    onToast('បានចាក់សោចេញពី Admin Panel')
  }

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activePin || creating) return
    setCreating(true)
    const res = await adminCreateLicense(activePin, {
      code: newCode,
      customerName,
      customerPhone,
      planType,
      notes,
    })
    setCreating(false)

    if (!res.ok) {
      onToast(res.message)
      return
    }

    setLicenses((prev) => [res.license, ...prev])
    setRecentBatchCodes([res.license.code])
    setNewCode(generateLicenseCode('IKH'))
    setCustomerName('')
    setCustomerPhone('')
    setNotes('')
    onToast(`បានបង្កើតកូដ ${res.license.code} រួចរាល់!`)
  }

  const handleCreateBatchFive = async () => {
    if (!activePin || batchCreating) return
    setBatchCreating(true)
    const createdRecords: AdminLicenseRecord[] = []
    for (let i = 0; i < 5; i++) {
      const code = generateLicenseCode('IKH')
      const res = await adminCreateLicense(activePin, {
        code,
        planType,
        notes: notes.trim() || 'បង្កើតទុកលក់ (Batch)',
      })
      if (res.ok) {
        createdRecords.push(res.license)
      }
    }
    setBatchCreating(false)

    if (createdRecords.length > 0) {
      setLicenses((prev) => [...createdRecords, ...prev])
      setRecentBatchCodes(createdRecords.map((c) => c.code))
      onToast(`បានបង្កើត ${createdRecords.length} កូដថ្មីរួចរាល់!`)
    } else {
      onToast('មិនអាចបង្កើតកូដបានទេ សូមសាកល្បងម្តងទៀត')
    }
  }

  const handleResetDevice = async (rec: AdminLicenseRecord) => {
    if (!activePin) return
    const confirmed = window.confirm(
      `តើអ្នកចង់ផ្តាច់ឧបករណ៍ចាស់ចេញពីកូដ ${rec.code} មែនទេ?\n\nក្រោយ Reset អតិថិជនអាចយកកូដនេះទៅបញ្ចូលលើទូរស័ព្ទថ្មីបាន (១ ឧបករណ៍ថ្មី) ហើយទូរស័ព្ទចាស់នឹងត្រូវបិទដោយស្វ័យប្រវត្តិ។`
    )
    if (!confirmed) return

    setBusyId(rec.id)
    const res = await adminResetDevice(activePin, rec.id)
    setBusyId(null)

    if (!res.ok) {
      onToast(res.message)
      return
    }

    setLicenses((prev) =>
      prev.map((item) =>
        item.id === rec.id
          ? { ...item, bound_device_id: null, device_label: '', activated_at: null }
          : item
      )
    )
    onToast(`បាន Reset ឧបករណ៍សម្រាប់កូដ ${rec.code} រួចរាល់!`)
  }

  const handleToggleStatus = async (rec: AdminLicenseRecord) => {
    if (!activePin) return
    const nextStatus = rec.status === 'active' ? 'revoked' : 'active'
    const confirmMsg =
      nextStatus === 'revoked'
        ? `តើអ្នកចង់បិទផ្អាកកូដ ${rec.code} មែនទេ? ទូរស័ព្ទដែលកំពុងប្រើកូដនេះនឹងជាប់សោភ្លាមពេលមានអ៊ីនធឺណិត។`
        : `តើអ្នកចង់បើកដំណើរការកូដ ${rec.code} ឡើងវិញមែនទេ?`
    if (!window.confirm(confirmMsg)) return

    setBusyId(rec.id)
    const res = await adminToggleLicenseStatus(activePin, rec.id, nextStatus)
    setBusyId(null)

    if (!res.ok) {
      onToast(res.message)
      return
    }

    setLicenses((prev) =>
      prev.map((item) => (item.id === rec.id ? { ...item, status: nextStatus } : item))
    )
    onToast(
      nextStatus === 'revoked'
        ? `បានបិទផ្អាកកូដ ${rec.code} ហើយ`
        : `បានបើកកូដ ${rec.code} ឡើងវិញហើយ`
    )
  }

  const handleDelete = async (rec: AdminLicenseRecord) => {
    if (!activePin) return
    if (!window.confirm(`តើអ្នកពិតជាចង់លុបកូដ ${rec.code} ចោលជាអចិន្ត្រៃយ៍មែនទេ?`)) return

    setBusyId(rec.id)
    const res = await adminDeleteLicense(activePin, rec.id)
    setBusyId(null)

    if (!res.ok) {
      onToast(res.message)
      return
    }

    setLicenses((prev) => prev.filter((item) => item.id !== rec.id))
    onToast(`បានលុបកូដ ${rec.code} ចេញពីប្រព័ន្ធហើយ`)
  }

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activePin || changingPin) return
    if (nextPin.trim().length < 6) {
      onToast('ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៦ តួអក្សរ')
      return
    }
    if (nextPin.trim() !== confirmNextPin.trim()) {
      onToast('ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នាទេ')
      return
    }

    setChangingPin(true)
    const res = await adminChangePin(activePin, nextPin.trim())
    setChangingPin(false)

    if (!res.ok) {
      onToast(res.message)
      return
    }

    const updatedPin = nextPin.trim()
    setActivePin(updatedPin)
    try {
      sessionStorage.setItem(ADMIN_SESSION_PIN_KEY, updatedPin)
    } catch {
      // ignore
    }
    setNextPin('')
    setConfirmNextPin('')
    setShowChangePin(false)
    onToast('បានប្តូរពាក្យសម្ងាត់ Admin ថ្មីដោយជោគជ័យ!')
  }

  const copyText = async (text: string, markerId: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKeyId(markerId)
      onToast(successMessage)
      window.setTimeout(() => {
        setCopiedKeyId((prev) => (prev === markerId ? null : prev))
      }, 1800)
    } catch {
      onToast(text)
    }
  }

  const buildCustomerMessage = (rec: AdminLicenseRecord) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const greeting = rec.customer_name ? `សួស្តី ${rec.customer_name}!\n` : 'សួស្តីបង!\n'
    return `${greeting}នេះជាលេខកូដបើកប្រើកម្មវិធី Invoice KH របស់បង៖\n\n🔑 កូដអាជ្ញាប័ណ្ណ៖ ${rec.code}\n📦 គម្រោង៖ ${getPlanLabelKm(rec.plan_type)}\n🌐 តំណភ្ជាប់អេប៖ ${origin}\n\n⚠️ ចំណាំ៖ ១ កូដប្រើបានតែ ១ ទូរស័ព្ទប៉ុណ្ណោះ សូមរក្សាទុកកូដនេះឲ្យបានល្អ។ អរគុណច្រើន!`
  }

  const stats = useMemo(() => {
    let bound = 0
    let unused = 0
    let revoked = 0
    for (const l of licenses) {
      if (l.status === 'revoked') {
        revoked++
      } else if (l.bound_device_id) {
        bound++
      } else {
        unused++
      }
    }
    return { total: licenses.length, bound, unused, revoked }
  }, [licenses])

  const filteredLicenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return licenses.filter((rec) => {
      if (filterMode === 'revoked' && rec.status !== 'revoked') return false
      if (filterMode === 'bound' && (rec.status !== 'active' || !rec.bound_device_id)) return false
      if (filterMode === 'unused' && (rec.status !== 'active' || Boolean(rec.bound_device_id)))
        return false
      if (!q) return true
      return (
        rec.code.toLowerCase().includes(q) ||
        rec.customer_name.toLowerCase().includes(q) ||
        rec.customer_phone.toLowerCase().includes(q) ||
        rec.device_label.toLowerCase().includes(q) ||
        rec.notes.toLowerCase().includes(q)
      )
    })
  }, [licenses, filterMode, searchQuery])

  return (
    <div className="min-h-dvh bg-[var(--app-bg)] pb-12 text-slate-900">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
              aria-label="ត្រឡប់ក្រោយ"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Shield className="h-4 w-4 shrink-0 text-blue-600" />
                <h1 className="truncate text-[15.5px] font-extrabold text-slate-900">
                  Admin Panel • Invoice KH
                </h1>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                គ្រប់គ្រងលេខកូដ ១ កូដ = ១ ឧបករណ៍
              </p>
            </div>
          </div>

          {activePin && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void fetchLicenses(activePin)}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">ផ្ទុកឡើងវិញ</span>
              </button>
              <button
                type="button"
                onClick={handleLogoutAdmin}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-[12px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ចាក់សោចេញ</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 pt-5">
        {/* Case 1: Supabase Environment Variables not configured yet */}
        {!isLicenseBackendConfigured ? (
          <div className="space-y-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">
                  ត្រូវភ្ជាប់ Supabase ដើម្បីបើកប្រព័ន្ធចាក់សោ ១ កូដ = ១ ឧបករណ៍
                </h2>
                <p className="mt-1 text-[12.5px] text-slate-600">
                  បច្ចុប្បន្នកម្មវិធីមិនទាន់ឃើញ <code className="font-sku font-bold">VITE_SUPABASE_URL</code> និង{' '}
                  <code className="font-sku font-bold">VITE_SUPABASE_PUBLISHABLE_KEY</code> ទេ។ សូមធ្វើតាម ៣ ជំហានខ្លីៗខាងក្រោម៖
                </p>
              </div>
            </div>

            <ol className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[12.5px] text-slate-700">
              <li>
                <span className="font-bold text-slate-900">១. Run SQL ក្នុង Supabase៖</span> ចូលទៅ{' '}
                <span className="font-sku font-semibold text-blue-700">
                  Supabase Dashboard → SQL Editor
                </span>{' '}
                ហើយ Paste ឯកសារ <code className="font-sku font-bold">supabase/license_schema.sql</code> រួចចុច <b>Run</b>។
              </li>
              <li>
                <span className="font-bold text-slate-900">២. បញ្ចូល Keys ក្នុង Vercel៖</span> ចូលទៅ{' '}
                <span className="font-semibold">Vercel → Settings → Environment Variables</span> រួចបន្ថែម៖
                <div className="font-sku mt-1.5 space-y-1 rounded-xl bg-slate-900 p-3 text-[11.5px] text-slate-100">
                  <div>VITE_SUPABASE_URL = https://lsbzgxigpiggsqwdvyyf.supabase.co</div>
                  <div>VITE_SUPABASE_PUBLISHABLE_KEY = sb_publishable_... (ឬ anon key)</div>
                  <div className="text-slate-400">
                    # ស្រេចចិត្ត៖ VITE_SUPPORT_PHONE, VITE_SUPPORT_TELEGRAM
                  </div>
                </div>
              </li>
              <li>
                <span className="font-bold text-slate-900">៣. Redeploy លើ Vercel៖</span> ក្រោយ Redeploy ផ្ទាំងបញ្ចូលកូដ ១ កូដ = ១ ឧបករណ៍ និង Admin Panel នឹងដំណើរការពេញលេញភ្លាម!
              </li>
            </ol>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-2xl bg-blue-600 py-3 text-[14px] font-bold text-white hover:bg-blue-700"
            >
              ត្រឡប់ទៅកម្មវិធី Invoice KH
            </button>
          </div>
        ) : !activePin ? (
          /* Case 2: Admin Password Login */
          <div className="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
            <div className="bg-gradient-to-r from-blue-600 to-blue-800 px-5 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[16px] font-bold">ចូលផ្ទាំងគ្រប់គ្រងម្ចាស់អេប (Admin)</h2>
                  <p className="text-[11.5px] text-blue-100">
                    សម្រាប់បង្កើតកូដលក់ Reset ឧបករណ៍ និងបិទកូដអតិថិជន
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleAdminLogin} className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-700"
                >
                  ពាក្យសម្ងាត់ Admin (Admin Password)
                </label>
                <div className="relative">
                  <input
                    id="admin-pin-input"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value)
                      if (authError) setAuthError(null)
                    }}
                    placeholder="បញ្ចូលពាក្យសម្ងាត់ Admin..."
                    className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 py-3 pr-11 pl-4 text-[15px] font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700"
                    aria-label="បង្ហាញឬលាក់ពាក្យសម្ងាត់"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  លំនាំដើមដំបូង៖ <code className="font-sku font-bold text-slate-700">InvoiceKH@2026</code>{' '}
                  (សូមប្តូរពាក្យសម្ងាត់ថ្មីភ្លាមពេលចូលបាន)
                </p>
              </div>

              {authError && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !pinInput.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>កំពុងផ្ទៀងផ្ទាត់...</span>
                  </>
                ) : (
                  <>
                    <Shield className="h-4 w-4" />
                    <span>ចូលគ្រប់គ្រងលេខកូដ</span>
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Case 3: Unlocked Owner Dashboard */
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="text-[11.5px] font-medium text-slate-500">សរុបកូដទាំងអស់</div>
                <div className="mt-1 text-[22px] font-extrabold text-slate-900">{stats.total}</div>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 shadow-2xs">
                <div className="text-[11.5px] font-medium text-emerald-700">កំពុងប្រើ (ចងឧបករណ៍)</div>
                <div className="mt-1 text-[22px] font-extrabold text-emerald-800">{stats.bound}</div>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 shadow-2xs">
                <div className="text-[11.5px] font-medium text-blue-700">មិនទាន់ប្រើ (ទុកលក់)</div>
                <div className="mt-1 text-[22px] font-extrabold text-blue-800">{stats.unused}</div>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 shadow-2xs">
                <div className="text-[11.5px] font-medium text-rose-700">បានបិទផ្អាក</div>
                <div className="mt-1 text-[22px] font-extrabold text-rose-800">{stats.revoked}</div>
              </div>
            </div>

            {/* Create New License Form */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  <span>បង្កើតលេខកូដថ្មី (១ កូដ = ១ ឧបករណ៍)</span>
                </div>
              </div>

              <form onSubmit={handleCreateSingle} className="space-y-3">
                {/* Code + Regenerate */}
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-slate-600">
                    លេខកូដអាជ្ញាប័ណ្ណ
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                      className="font-sku flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[15px] font-bold tracking-wider text-slate-900 uppercase outline-none focus:border-blue-600 focus:bg-white"
                      placeholder="IKH-XXXX-XXXX"
                    />
                    <button
                      type="button"
                      onClick={() => setNewCode(generateLicenseCode('IKH'))}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>បង្កើតកូដថ្មី</span>
                    </button>
                  </div>
                </div>

                {/* Plan Type */}
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-slate-600">
                    គម្រោងសុពលភាព (Plan)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['lifetime', '1y', '30d'] as LicensePlanType[]).map((plan) => (
                      <button
                        key={plan}
                        type="button"
                        onClick={() => setPlanType(plan)}
                        className={`rounded-xl border px-2.5 py-2 text-[12.5px] font-bold transition ${
                          planType === plan
                            ? 'border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {plan === 'lifetime'
                          ? 'អចិន្ត្រៃយ៍'
                          : plan === '1y'
                            ? '១ ឆ្នាំ'
                            : '៣០ ថ្ងៃ'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customer Info */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                      ឈ្មោះអ្នកទិញ / ឈ្មោះហាង (ស្រេចចិត្ត)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="ឧ. ហាង សុខា"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                      លេខទូរស័ព្ទអតិថិជន (ស្រេចចិត្ត)
                    </label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="012 345 678"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                    កំណត់ចំណាំ (ស្រេចចិត្ត)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ឧ. បង់តាម ABA រួច $10"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  <button
                    type="submit"
                    disabled={creating || batchCreating || newCode.trim().length < 4}
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                  >
                    {creating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    <span>បង្កើតកូដ ១ នេះ</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCreateBatchFive}
                    disabled={creating || batchCreating}
                    className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-3 text-[13.5px] font-bold text-blue-800 transition hover:bg-blue-100 disabled:opacity-50"
                  >
                    {batchCreating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Layers className="h-4 w-4" />
                    )}
                    <span>បង្កើត ៥ កូដទុកលក់ភ្លាម</span>
                  </button>
                </div>
              </form>

              {/* Freshly Created Codes Quick-Copy Banner */}
              {recentBatchCodes.length > 0 && (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>កូដទើបបង្កើតថ្មី ({recentBatchCodes.length})៖</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          recentBatchCodes.join('\n'),
                          'recent-batch',
                          'បានចម្លងកូដថ្មីទាំងអស់រួចរាល់!'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11.5px] font-bold text-white hover:bg-emerald-700"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy ទាំងអស់</span>
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {recentBatchCodes.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => void copyText(c, `recent-${c}`, `បានចម្លងកូដ ${c}`)}
                        className="font-sku inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[12.5px] font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        <span>{c}</span>
                        <Copy className="h-3 w-3 text-emerald-600" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Search & Filters */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <KeyRound className="h-4 w-4 text-blue-600" />
                  <span>បញ្ជីលេខកូដទាំងអស់ ({filteredLicenses.length})</span>
                </h2>

                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ស្វែងរកកូដ ឈ្មោះ លេខទូរស័ព្ទ..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-[13px] outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', `ទាំងអស់ (${stats.total})`],
                    ['bound', `កំពុងប្រើ (${stats.bound})`],
                    ['unused', `មិនទាន់ប្រើ (${stats.unused})`],
                    ['revoked', `បានបិទ (${stats.revoked})`],
                  ] as [FilterMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFilterMode(mode)}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                      filterMode === mode
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {loading && licenses.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <span>កំពុងទាញទិន្នន័យលេខកូដ...</span>
                </div>
              ) : filteredLicenses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-[13px] text-slate-500">
                  មិនទាន់មានលេខកូដត្រូវតាមការស្វែងរកទេ
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredLicenses.map((rec) => {
                    const expired = isExpiredIso(rec.expires_at)
                    const isRevoked = rec.status === 'revoked'
                    const isBound = Boolean(rec.bound_device_id)
                    const isBusy = busyId === rec.id

                    return (
                      <div
                        key={rec.id}
                        className={`rounded-2xl border p-3.5 transition ${
                          isRevoked
                            ? 'border-rose-200 bg-rose-50/40'
                            : isBound
                              ? 'border-emerald-200 bg-white'
                              : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-sku text-[16px] font-extrabold tracking-wider text-slate-900">
                                {rec.code}
                              </span>

                              {isRevoked ? (
                                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-bold text-rose-700">
                                  បានបិទ (Revoked)
                                </span>
                              ) : expired ? (
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                                  ផុតកំណត់
                                </span>
                              ) : isBound ? (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                                  កំពុងប្រើ (1 ឧបករណ៍)
                                </span>
                              ) : (
                                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10.5px] font-bold text-blue-800">
                                  មិនទាន់ប្រើ
                                </span>
                              )}

                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                {getPlanLabelKm(rec.plan_type)}
                              </span>
                            </div>

                            {/* Customer details */}
                            {(rec.customer_name || rec.customer_phone || rec.notes) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-600">
                                {rec.customer_name && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                                    <User className="h-3.5 w-3.5 text-slate-400" />
                                    {rec.customer_name}
                                  </span>
                                )}
                                {rec.customer_phone && (
                                  <span className="inline-flex items-center gap-1">
                                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                                    {rec.customer_phone}
                                  </span>
                                )}
                                {rec.notes && (
                                  <span className="text-[11.5px] text-slate-500">
                                    • {rec.notes}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Bound Device Info */}
                            {isBound ? (
                              <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11.5px] text-emerald-900">
                                <Smartphone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span className="font-semibold">
                                  {rec.device_label || 'ឧបករណ៍អតិថិជន'}
                                </span>
                                <span className="font-sku text-[11px] text-emerald-700">
                                  ({getShortDeviceId(rec.bound_device_id)})
                                </span>
                                {rec.activated_at && (
                                  <span className="text-[11px] text-emerald-700">
                                    • បើកថ្ងៃ {formatLicenseDate(rec.activated_at)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="mt-1.5 text-[11px] text-slate-400">
                                បង្កើតថ្ងៃ {formatLicenseDate(rec.created_at)}
                                {rec.expires_at
                                  ? ` • ផុតកំណត់ ${formatLicenseDate(rec.expires_at)}`
                                  : ''}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(rec.code, `code-${rec.id}`, `បានចម្លងកូដ ${rec.code}`)
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedKeyId === `code-${rec.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-blue-600" />
                            )}
                            <span>Copy កូដ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                buildCustomerMessage(rec),
                                `msg-${rec.id}`,
                                'បានចម្លងសារផ្ញើអតិថិជន (Telegram/Messenger) រួចរាល់!'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            {copiedKeyId === `msg-${rec.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <MessageSquareText className="h-3.5 w-3.5 text-blue-600" />
                            )}
                            <span>Copy សារផ្ញើ</span>
                          </button>

                          {isBound && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResetDevice(rec)}
                              className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reset ឧបករណ៍</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleStatus(rec)}
                            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11.5px] font-semibold disabled:opacity-50 ${
                              isRevoked
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>{isRevoked ? 'បើកកូដវិញ' : 'បិទកូដ'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(rec)}
                            className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>លុប</span>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Change Admin Password Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-[14px] font-bold text-slate-900">
                    <Lock className="h-4 w-4 text-blue-600" />
                    <span>ប្តូរពាក្យសម្ងាត់ Admin</span>
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-slate-500">
                    សូមប្តូរពាក្យសម្ងាត់លំនាំដើម (InvoiceKH@2026) ទៅជាពាក្យសម្ងាត់ផ្ទាល់ខ្លួនរបស់អ្នក។
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChangePin((v) => !v)}
                  className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {showChangePin ? 'បិទ' : 'ប្តូរពាក្យសម្ងាត់'}
                </button>
              </div>

              {showChangePin && (
                <form onSubmit={handleUpdatePin} className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3.5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="password"
                      value={nextPin}
                      onChange={(e) => setNextPin(e.target.value)}
                      placeholder="ពាក្យសម្ងាត់ថ្មី (យ៉ាងតិច ៦ តួ)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white"
                    />
                    <input
                      type="password"
                      value={confirmNextPin}
                      onChange={(e) => setConfirmNextPin(e.target.value)}
                      placeholder="បញ្ជាក់ពាក្យសម្ងាត់ថ្មីម្តងទៀត"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={changingPin}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {changingPin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    <span>រក្សាទុកពាក្យសម្ងាត់ថ្មី</span>
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
