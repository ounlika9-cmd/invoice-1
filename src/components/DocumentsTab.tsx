import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Phone,
  Plus,
  Search,
} from 'lucide-react'
import type { DocType, InvoiceDoc } from '../types/invoice'
import { calculateDocTotals, formatInvoiceDate, formatMoney } from '../utils/format'

interface DocumentsTabProps {
  docType: DocType
  documents: InvoiceDoc[]
  businessName: string
  onOpenDoc: (doc: InvoiceDoc) => void
  onCreateNew: () => void
}

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
  docType,
  documents,
  businessName,
  onOpenDoc,
  onCreateNew,
}) => {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all')

  const isQuotation = docType === 'quotation'

  const scopedDocs = useMemo(
    () =>
      documents
        .filter((d) => d.type === docType)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [documents, docType]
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
        d.items.some((it) => it.name.toLowerCase().includes(q))
      )
    })
  }, [scopedDocs, filter, query, isQuotation])

  return (
    <div className="mx-auto w-full max-w-[540px] px-4 pt-4 pb-32">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[12px] text-zinc-400">{businessName}</p>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            {isQuotation ? 'សម្រង់តម្លៃ • Quotations' : 'វិក្កយបត្រ • Invoices'}
          </h1>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-lg shadow-rose-950/60 transition hover:bg-rose-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>បង្កើតថ្មី</span>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-white/10 bg-[#141419] p-3.5">
          <div className="text-[11px] text-zinc-400">សរុបប្រាក់រៀល (KHR)</div>
          <div className="mt-1 text-[17px] font-bold text-white tabular-nums">
            {formatMoney(stats.khrTotal, 'KHR')}
          </div>
          {!isQuotation && (
            <div className="mt-1 text-[11px] text-emerald-400">
              ទូទាត់រួច: {stats.paidCount} • នៅជំពាក់: {stats.unpaidCount}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#141419] p-3.5">
          <div className="text-[11px] text-zinc-400">សរុបដុល្លារ (USD)</div>
          <div className="mt-1 text-[17px] font-bold text-white tabular-nums">
            {formatMoney(stats.usdTotal, 'USD')}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            សរុបឯកសារ: {scopedDocs.length}
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ស្វែងរកតាមលេខវិក្កយបត្រ ឈ្មោះ ឬលេខទូរស័ព្ទអតិថិជន..."
          className="w-full rounded-2xl border border-white/10 bg-[#141419] py-2.5 pr-4 pl-10 text-[13.5px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
        />
      </div>

      {/* Status Filters (Invoices only) */}
      {!isQuotation && (
        <div className="mb-4 flex items-center gap-2">
          {[
            { id: 'all' as const, label: `ទាំងអស់ (${scopedDocs.length})` },
            { id: 'unpaid' as const, label: `មិនទាន់ទូទាត់ (${stats.unpaidCount})` },
            { id: 'paid' as const, label: `បានទូទាត់ (${stats.paidCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition ${
                filter === tab.id
                  ? 'bg-white text-black'
                  : 'border border-white/10 bg-[#141419] text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Document Cards List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-[#121216] py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-zinc-400">
            {isQuotation ? <ClipboardList className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
          </div>
          <p className="text-[14px] font-medium text-zinc-300">
            {query ? 'រកមិនឃើញឯកសារដែលត្រូវគ្នាទេ' : 'មិនទាន់មានឯកសារនៅឡើយទេ'}
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>{isQuotation ? 'បង្កើតសម្រង់តម្លៃដំបូង' : 'បង្កើតវិក្កយបត្រដំបូង'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredDocs.map((doc) => {
            const totals = calculateDocTotals(doc)
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => onOpenDoc(doc)}
                className="group w-full rounded-2xl border border-white/10 bg-[#141419] p-3.5 text-left transition hover:border-rose-500/40 hover:bg-[#191920] active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11.5px] font-bold text-rose-300">
                        {doc.number}
                      </span>
                      <span className="text-[11.5px] text-zinc-400">
                        {formatInvoiceDate(doc.date)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-[15px] font-semibold text-white">
                      {doc.customerName}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-zinc-400">
                      {doc.customerPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {doc.customerPhone}
                        </span>
                      )}
                      <span>{doc.items.length} មុខទំនិញ</span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[16px] font-bold text-white tabular-nums">
                      {formatMoney(totals.grandTotal, doc.currency)}
                    </div>
                    {!isQuotation && (
                      <div
                        className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          doc.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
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
