import React, { useMemo, useState } from 'react'
import {
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Package,
  Palette,
  Phone,
  Plus,
  Search,
} from 'lucide-react'
import { APP_THEMES, type AppThemeId, type DocType, type InvoiceDoc } from '../types/invoice'
import { calculateDocTotals, formatInvoiceDate, formatMoney } from '../utils/format'

interface DocumentsTabProps {
  documents: InvoiceDoc[]
  businessName: string
  businessType: string
  activeDocType: DocType
  appThemeId: AppThemeId
  onChangeAppTheme: (themeId: AppThemeId) => void
  onChangeDocType: (type: DocType) => void
  onOpenDoc: (doc: InvoiceDoc) => void
  onCreateNew: (type: DocType) => void
  onOpenSettings: () => void
  onOpenReports: () => void
  onLogoTap?: () => void
}

const APP_THEME_ORDER: AppThemeId[] = ['blue', 'red', 'pink', 'sky', 'emerald', 'purple']

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
  documents,
  businessName,
  businessType,
  activeDocType,
  appThemeId,
  onChangeAppTheme,
  onChangeDocType,
  onOpenDoc,
  onCreateNew,
  onOpenSettings,
  onOpenReports,
  onLogoTap,
}) => {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all')
  const [showThemeBar, setShowThemeBar] = useState(false)

  const isQuotation = activeDocType === 'quotation'

  const invoiceCount = useMemo(
    () => documents.filter((d) => d.type === 'invoice').length,
    [documents]
  )
  const quotationCount = useMemo(
    () => documents.filter((d) => d.type === 'quotation').length,
    [documents]
  )

  const scopedDocs = useMemo(
    () =>
      documents
        .filter((d) => d.type === activeDocType)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [documents, activeDocType]
  )

  const stats = useMemo(() => {
    let khrTotal = 0
    let usdTotal = 0
    let paidCount = 0
    let unpaidCount = 0
    for (const d of scopedDocs) {
      const { grandTotal } = calculateDocTotals(d)
      if (d.currency === 'KHR') khrTotal += grandTotal
      else usdTotal += grandTotal
      if (d.status === 'paid') paidCount++
      else unpaidCount++
    }
    return { khrTotal, usdTotal, paidCount, unpaidCount }
  }, [scopedDocs])

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopedDocs.filter((d) => {
      if (!isQuotation && filter !== 'all' && d.status !== filter) return false
      if (!q) return true
      return (
        d.number.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.customerPhone.toLowerCase().includes(q) ||
        d.items.some(
          (it) => it.name.toLowerCase().includes(q) || it.code.toLowerCase().includes(q)
        )
      )
    })
  }, [scopedDocs, filter, query, isQuotation])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:pb-10">
      {/* Top Hero Business Banner (Blue & White) */}
      <div className="mb-5 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 p-4 text-white shadow-md shadow-blue-900/15 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <img
              src="/logo-192.png"
              alt="Invoice KH"
              onClick={onLogoTap}
              className="h-12 w-12 shrink-0 cursor-pointer rounded-2xl object-cover shadow-md ring-2 ring-white/30"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white">
                  Invoice KH • ប្រព័ន្ធចេញវិក្កយបត្រ
                </span>
                <button
                  type="button"
                  onClick={() => setShowThemeBar((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10.5px] font-bold text-white ring-1 ring-white/30 transition hover:bg-white/30"
                >
                  <Palette className="h-3 w-3" />
                  <span>ពណ៌អេប</span>
                </button>
              </div>
              <h1 className="mt-1 truncate text-[18px] font-bold sm:text-[21px]">
                {businessName || 'សូមកំណត់ឈ្មោះអាជីវកម្មរបស់អ្នក'}
              </h1>
              {businessType ? (
                <p className="mt-0.5 truncate text-[12px] text-blue-100">{businessType}</p>
              ) : !businessName ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-white transition hover:bg-white/25"
                >
                  ចុចទីនេះដើម្បីកំណត់ឈ្មោះហាង ទីតាំង និងលេខទូរស័ព្ទ →
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCreateNew(activeDocType)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>{isQuotation ? 'បង្កើតសម្រង់តម្លៃ' : 'ចេញវិក្កយបត្រថ្មី'}</span>
          </button>
        </div>

        {/* Quick 6-Color App Theme Switcher */}
        {showThemeBar && (
          <div className="mt-3 rounded-xl bg-white/15 p-2.5 backdrop-blur-xs">
            <div className="mb-2 text-[11px] font-semibold text-white/90">
              ជ្រើសពណ៌កម្មវិធី (៦ ជម្រើស)៖
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {APP_THEME_ORDER.map((id) => {
                const t = APP_THEMES[id]
                const active = appThemeId === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onChangeAppTheme(id)
                      setShowThemeBar(false)
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full ring-2 ring-white"
                      style={{
                        background: `linear-gradient(135deg, ${t.primaryHex} 55%, #ffffff 55%)`,
                      }}
                    >
                      {active && <Check className="h-2.5 w-2.5 text-white drop-shadow" />}
                    </span>
                    <span className="truncate">{t.nameKm.replace(' និងស', '')}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Summary Metrics inside Hero */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-white/15 px-3.5 py-2.5 backdrop-blur-xs">
            <div className="text-[11px] text-blue-100">សរុបប្រាក់រៀល (KHR)</div>
            <div className="mt-0.5 text-[16px] font-extrabold tabular-nums sm:text-[18px]">
              {formatMoney(stats.khrTotal, 'KHR')}
            </div>
          </div>

          <div className="rounded-xl bg-white/15 px-3.5 py-2.5 backdrop-blur-xs">
            <div className="text-[11px] text-blue-100">សរុបដុល្លារ (USD)</div>
            <div className="mt-0.5 text-[16px] font-extrabold tabular-nums sm:text-[18px]">
              {formatMoney(stats.usdTotal, 'USD')}
            </div>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2.5 backdrop-blur-xs sm:col-span-1 sm:block">
            <div className="text-[11px] text-blue-100">ស្ថានភាពឯកសារ</div>
            <div className="mt-0.5 text-[13px] font-bold">
              {isQuotation
                ? `${scopedDocs.length} សម្រង់តម្លៃ`
                : `ទូទាត់ ${stats.paidCount} • នៅជំពាក់ ${stats.unpaidCount}`}
            </div>
          </div>
        </div>
      </div>

      {/* Segmented Switcher: Invoices | Quotations | Reports (Monthly/Yearly) */}
      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-blue-100/70 p-1">
        <button
          type="button"
          onClick={() => onChangeDocType('invoice')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[12.5px] font-bold transition sm:text-[13.5px] ${
            !isQuotation
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-blue-700'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span>វិក្កយបត្រ ({invoiceCount})</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeDocType('quotation')}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[12.5px] font-bold transition sm:text-[13.5px] ${
            isQuotation
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-blue-700'
          }`}
        >
          <ClipboardList className="h-4 w-4 shrink-0" />
          <span>សម្រង់តម្លៃ ({quotationCount})</span>
        </button>
        <button
          type="button"
          onClick={onOpenReports}
          className="flex items-center justify-center gap-1 rounded-lg py-2 text-[12.5px] font-bold text-slate-600 transition hover:bg-white/70 hover:text-blue-700 sm:text-[13.5px]"
        >
          <BarChart3 className="h-4 w-4 shrink-0 text-blue-600" />
          <span>របាយការណ៍</span>
        </button>
      </div>

      {/* Search + Status Filters */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ស្វែងរកតាមលេខវិក្កយបត្រ ឈ្មោះ លេខទូរស័ព្ទ ឬលេខកូដអីវ៉ាន់..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-[13.5px] text-slate-900 placeholder-slate-400 shadow-2xs outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {!isQuotation && (
          <div className="flex shrink-0 items-center gap-1.5">
            {[
              { id: 'all' as const, label: 'ទាំងអស់' },
              { id: 'unpaid' as const, label: 'មិនទាន់ទូទាត់' },
              { id: 'paid' as const, label: 'បានទូទាត់' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-3 py-2 text-[12px] font-semibold transition ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Document List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            {isQuotation ? <ClipboardList className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
          </div>
          <p className="text-[14px] font-medium text-slate-600">
            {query ? 'រកមិនឃើញឯកសារដែលត្រូវគ្នាទេ' : 'មិនទាន់មានឯកសារនៅឡើយទេ'}
          </p>
          <button
            type="button"
            onClick={() => onCreateNew(activeDocType)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>{isQuotation ? 'បង្កើតសម្រង់តម្លៃដំបូង' : 'បង្កើតវិក្កយបត្រដំបូង'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDocs.map((doc) => {
            const totals = calculateDocTotals(doc)
            const previewThumbs = doc.items.filter((i) => i.imageDataUrl).slice(0, 3)

            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => onOpenDoc(doc)}
                className="group w-full rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs transition hover:border-blue-400 hover:shadow-md active:scale-[0.995]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sku rounded-md bg-blue-50 px-2 py-0.5 text-[11.5px] font-bold text-blue-700 ring-1 ring-blue-200/80">
                        {doc.number}
                      </span>
                      <span className="text-[12px] text-slate-500">
                        {formatInvoiceDate(doc.date)}
                      </span>
                      {!isQuotation && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            doc.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                          }`}
                        >
                          {doc.status === 'paid' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>បានទូទាត់</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              <span>មិនទាន់ទូទាត់</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 truncate text-[15.5px] font-bold text-slate-900">
                      {doc.customerName}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                      {doc.customerPhone && (
                        <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                          <Phone className="h-3 w-3 text-blue-600" />
                          {doc.customerPhone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Package className="h-3 w-3" />
                        {doc.items.length} មុខទំនិញ
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[16.5px] font-extrabold text-slate-900 tabular-nums">
                      {formatMoney(totals.grandTotal, doc.currency)}
                    </div>

                    {/* Mini product thumbnails preview */}
                    {previewThumbs.length > 0 && (
                      <div className="mt-2 flex justify-end -space-x-1.5">
                        {previewThumbs.map((it) => (
                          <img
                            key={it.id}
                            src={it.imageDataUrl}
                            alt={it.name}
                            className="h-6 w-6 rounded-md border border-white bg-slate-100 object-cover shadow-xs ring-1 ring-slate-200"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
