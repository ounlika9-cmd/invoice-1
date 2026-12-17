import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Package,
  Printer,
  TrendingUp,
} from 'lucide-react'
import type { InvoiceDoc, Product } from '../types/invoice'
import {
  calculateDocTotals,
  calculateItemAmount,
  formatMoney,
  formatStockBreakdown,
} from '../utils/format'

interface ReportsTabProps {
  documents: InvoiceDoc[]
  products: Product[]
  businessName: string
  onOpenDoc: (doc: InvoiceDoc) => void
  onBackToInvoices: () => void
}

const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
]

function parseYearMonth(isoDate: string): { year: number; month: number } | null {
  if (!isoDate) return null
  const parts = isoDate.split('-')
  if (parts.length < 2) return null
  const year = parseInt(parts[0], 10)
  const month = parseInt(parts[1], 10) // 1..12
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null
  return { year, month }
}

function formatQtyNum(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString() : Number(n.toFixed(2)).toLocaleString()
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  documents,
  products,
  businessName,
  onOpenDoc,
  onBackToInvoices,
}) => {
  const now = new Date()
  const [periodMode, setPeriodMode] = useState<'monthly' | 'yearly'>('monthly')
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear())
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1) // 1..12
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all')

  // All invoices only (exclude quotations from sales reports)
  const allInvoices = useMemo(
    () =>
      documents.filter((d) => {
        if (d.type !== 'invoice') return false
        if (statusFilter !== 'all' && d.status !== statusFilter) return false
        return true
      }),
    [documents, statusFilter]
  )

  // Invoices scoped to selected Month or selected Year
  const scopedInvoices = useMemo(() => {
    return allInvoices.filter((doc) => {
      const ym = parseYearMonth(doc.date)
      if (!ym) return false
      if (ym.year !== selectedYear) return false
      if (periodMode === 'monthly' && ym.month !== selectedMonth) return false
      return true
    })
  }, [allInvoices, periodMode, selectedYear, selectedMonth])

  // Core KPI Totals + Units by Unit Type + Units by Product
  const analytics = useMemo(() => {
    let khrTotal = 0
    let khrPaid = 0
    let usdTotal = 0
    let usdPaid = 0
    let paidCount = 0
    let unpaidCount = 0
    let totalLineUnits = 0

    const unitsByLabel = new Map<string, number>()

    interface ProductAgg {
      key: string
      productId?: string
      code: string
      name: string
      imageDataUrl?: string
      linkedProduct?: Product
      unitQuantities: Map<string, number>
      totalBaseUnits: number
      totalRawQty: number
      khrRevenue: number
      usdRevenue: number
    }
    const productMap = new Map<string, ProductAgg>()

    for (const doc of scopedInvoices) {
      const totals = calculateDocTotals(doc)
      if (doc.currency === 'KHR') {
        khrTotal += totals.grandTotal
        if (doc.status === 'paid') khrPaid += totals.grandTotal
      } else {
        usdTotal += totals.grandTotal
        if (doc.status === 'paid') usdPaid += totals.grandTotal
      }
      if (doc.status === 'paid') paidCount++
      else unpaidCount++

      for (const item of doc.items) {
        const qty = Math.max(0, Number(item.qty) || 0)
        const unitLabel = item.unit.trim() || 'ឯកតា'
        totalLineUnits += qty
        unitsByLabel.set(unitLabel, (unitsByLabel.get(unitLabel) ?? 0) + qty)

        const linked =
          (item.productId ? products.find((p) => p.id === item.productId) : undefined) ??
          (item.code.trim()
            ? products.find(
                (p) => p.code.trim().toLowerCase() === item.code.trim().toLowerCase()
              )
            : undefined)

        const prodKey = linked?.id || item.code.trim().toUpperCase() || item.name.trim().toLowerCase()
        let agg = productMap.get(prodKey)
        if (!agg) {
          agg = {
            key: prodKey,
            productId: linked?.id ?? item.productId,
            code: linked?.code || item.code,
            name: linked?.name || item.name,
            imageDataUrl: linked?.imageDataUrl || item.imageDataUrl,
            linkedProduct: linked,
            unitQuantities: new Map<string, number>(),
            totalBaseUnits: 0,
            totalRawQty: 0,
            khrRevenue: 0,
            usdRevenue: 0,
          }
          productMap.set(prodKey, agg)
        }

        agg.unitQuantities.set(unitLabel, (agg.unitQuantities.get(unitLabel) ?? 0) + qty)
        const factor = Math.max(1, Number(item.stockDeductionFactor) || 1)
        agg.totalBaseUnits += qty * factor
        agg.totalRawQty += qty

        const lineAmount = calculateItemAmount(item)
        if (doc.currency === 'KHR') agg.khrRevenue += lineAmount
        else agg.usdRevenue += lineAmount
      }
    }

    const unitSummaryList = Array.from(unitsByLabel.entries())
      .map(([unit, qty]) => ({ unit, qty }))
      .sort((a, b) => b.qty - a.qty)

    const productSalesList = Array.from(productMap.values()).sort(
      (a, b) =>
        b.totalBaseUnits - a.totalBaseUnits ||
        b.khrRevenue + b.usdRevenue * 4100 - (a.khrRevenue + a.usdRevenue * 4100)
    )

    return {
      khrTotal,
      khrPaid,
      usdTotal,
      usdPaid,
      paidCount,
      unpaidCount,
      totalLineUnits,
      unitSummaryList,
      productSalesList,
    }
  }, [scopedInvoices, products])

  // Yearly 12-Month Breakdown (for Yearly view)
  const monthlyBreakdown = useMemo(() => {
    const rows = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      labelKm: KHMER_MONTHS[idx],
      invoiceCount: 0,
      unitsSold: 0,
      khr: 0,
      usd: 0,
      combinedScore: 0,
    }))

    for (const doc of allInvoices) {
      const ym = parseYearMonth(doc.date)
      if (!ym || ym.year !== selectedYear) continue
      const row = rows[ym.month - 1]
      const totals = calculateDocTotals(doc)
      row.invoiceCount += 1
      row.unitsSold += doc.items.reduce((s, it) => s + (Number(it.qty) || 0), 0)
      if (doc.currency === 'KHR') {
        row.khr += totals.grandTotal
        row.combinedScore += totals.grandTotal
      } else {
        row.usd += totals.grandTotal
        row.combinedScore += totals.grandTotal * (doc.exchangeRate || 4100)
      }
    }

    const maxScore = Math.max(1, ...rows.map((r) => r.combinedScore))
    return { rows, maxScore }
  }, [allInvoices, selectedYear])

  // Daily Breakdown (for Monthly view)
  const dailyBreakdown = useMemo(() => {
    if (periodMode !== 'monthly') return []
    const map = new Map<
      string,
      { date: string; invoiceCount: number; units: number; khr: number; usd: number; docs: InvoiceDoc[] }
    >()
    for (const doc of scopedInvoices) {
      const existing = map.get(doc.date) ?? {
        date: doc.date,
        invoiceCount: 0,
        units: 0,
        khr: 0,
        usd: 0,
        docs: [],
      }
      const totals = calculateDocTotals(doc)
      existing.invoiceCount += 1
      existing.units += doc.items.reduce((s, it) => s + (Number(it.qty) || 0), 0)
      if (doc.currency === 'KHR') existing.khr += totals.grandTotal
      else existing.usd += totals.grandTotal
      existing.docs.push(doc)
      map.set(doc.date, existing)
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date))
  }, [scopedInvoices, periodMode])

  const goPrevPeriod = () => {
    if (periodMode === 'yearly') {
      setSelectedYear((y) => y - 1)
    } else if (selectedMonth === 1) {
      setSelectedMonth(12)
      setSelectedYear((y) => y - 1)
    } else {
      setSelectedMonth((m) => m - 1)
    }
  }

  const goNextPeriod = () => {
    if (periodMode === 'yearly') {
      setSelectedYear((y) => y + 1)
    } else if (selectedMonth === 12) {
      setSelectedMonth(1)
      setSelectedYear((y) => y + 1)
    } else {
      setSelectedMonth((m) => m + 1)
    }
  }

  const periodTitle =
    periodMode === 'monthly'
      ? `ខែ${KHMER_MONTHS[selectedMonth - 1]} ឆ្នាំ ${selectedYear}`
      : `ប្រចាំឆ្នាំ ${selectedYear}`

  return (
    <div className="print-portrait-stage mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:pb-10">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToInvoices}
            aria-label="ត្រឡប់ទៅវិក្កយបត្រ"
            className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-blue-50 hover:text-blue-700 md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-[12px] font-medium text-blue-600">
              {businessName || 'Invoice KH'} • របាយការណ៍ចំណូល និងចំនួនឯកតាលក់
            </p>
            <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
              របាយការណ៍លក់ • Sales Reports
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-[13px] font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" />
          <span>ព្រីនរបាយការណ៍</span>
        </button>
      </div>

      {/* Period Mode Switcher + Date Navigator */}
      <div className="no-print mb-4 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-blue-100/70 p-1">
          <button
            type="button"
            onClick={() => setPeriodMode('monthly')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-bold transition ${
              periodMode === 'monthly'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-blue-700'
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>របាយការណ៍ប្រចាំខែ</span>
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode('yearly')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-bold transition ${
              periodMode === 'yearly'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-blue-700'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>របាយការណ៍ប្រចាំឆ្នាំ</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrevPeriod}
              aria-label="មុន"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="min-w-[160px] text-center text-[15px] font-extrabold text-slate-900">
              {periodTitle}
            </div>

            <button
              type="button"
              onClick={goNextPeriod}
              aria-label="បន្ទាប់"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[
              { id: 'all' as const, label: 'ទាំងអស់' },
              { id: 'paid' as const, label: 'បានទូទាត់' },
              { id: 'unpaid' as const, label: 'មិនទាន់ទូទាត់' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition ${
                  statusFilter === st.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Print-visible Report Title */}
      <div className="mb-3 hidden border-b border-slate-200 pb-2 print:block">
        <div className="text-[16px] font-bold text-slate-900">
          របាយការណ៍លក់ — {periodTitle}
        </div>
        <div className="text-[11px] text-slate-500">{businessName || 'Invoice KH'}</div>
      </div>

      {/* 4 KPI Cards */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-600 to-blue-700 p-3.5 text-white shadow-sm">
          <div className="text-[11px] text-blue-100">ចំណូលប្រាក់រៀល (KHR)</div>
          <div className="mt-1 text-[17px] font-extrabold tabular-nums">
            {formatMoney(analytics.khrTotal, 'KHR')}
          </div>
          <div className="mt-0.5 text-[10.5px] text-blue-100 tabular-nums">
            ទទួលប្រាក់: {formatMoney(analytics.khrPaid, 'KHR')}
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-sky-600 to-blue-700 p-3.5 text-white shadow-sm">
          <div className="text-[11px] text-sky-100">ចំណូលដុល្លារ (USD)</div>
          <div className="mt-1 text-[17px] font-extrabold tabular-nums">
            {formatMoney(analytics.usdTotal, 'USD')}
          </div>
          <div className="mt-0.5 text-[10.5px] text-sky-100 tabular-nums">
            ទទួលប្រាក់: {formatMoney(analytics.usdPaid, 'USD')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <FileText className="h-3.5 w-3.5 text-blue-600" />
            <span>ចំនួនវិក្កយបត្រ</span>
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-slate-900 tabular-nums">
            {scopedInvoices.length}
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-500">
            ទូទាត់ {analytics.paidCount} • ជំពាក់ {analytics.unpaidCount}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Boxes className="h-3.5 w-3.5 text-blue-600" />
            <span>ឯកតាលក់សរុប</span>
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-blue-700 tabular-nums">
            {formatQtyNum(analytics.totalLineUnits)}
          </div>
          <div className="mt-0.5 truncate text-[10.5px] text-slate-500">
            {analytics.unitSummaryList.length > 0
              ? analytics.unitSummaryList
                  .slice(0, 2)
                  .map((u) => `${formatQtyNum(u.qty)} ${u.unit}`)
                  .join(' • ')
              : 'មិនទាន់មានការលក់'}
          </div>
        </div>
      </div>

      {/* Section A: Total Units Sold Grouped by Unit Type */}
      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center gap-2">
          <Boxes className="h-4 w-4 text-blue-600" />
          <h2 className="text-[14.5px] font-bold text-slate-900">
            សរុបចំនួនឯកតានៃការលក់ ({periodTitle})
          </h2>
        </div>

        {analytics.unitSummaryList.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-slate-400">
            មិនទាន់មានទិន្នន័យការលក់ក្នុង {periodTitle} ទេ
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {analytics.unitSummaryList.map((u) => (
              <div
                key={u.unit}
                className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2"
              >
                <span className="text-[16px] font-extrabold text-blue-700 tabular-nums">
                  {formatQtyNum(u.qty)}
                </span>
                <span className="text-[12.5px] font-bold text-slate-700">{u.unit}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section B: Units Sold by Product (Top Selling Products!) */}
      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-600" />
            <h2 className="text-[14.5px] font-bold text-slate-900">
              ចំនួនលក់តាមមុខទំនិញ ({analytics.productSalesList.length} មុខ)
            </h2>
          </div>
        </div>

        {analytics.productSalesList.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-slate-400">
            មិនទាន់មានមុខទំនិញលក់ចេញក្នុង {periodTitle} ទេ
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {analytics.productSalesList.map((item, idx) => {
              const unitParts = Array.from(item.unitQuantities.entries())
                .map(([u, q]) => `${formatQtyNum(q)} ${u}`)
                .join(' + ')

              const caseCombined =
                item.linkedProduct?.hasWholesale && (item.linkedProduct.unitsPerCase ?? 0) > 1
                  ? formatStockBreakdown(
                      item.totalBaseUnits,
                      item.linkedProduct.unit,
                      true,
                      item.linkedProduct.wholesaleUnit,
                      item.linkedProduct.unitsPerCase
                    )
                  : null

              return (
                <div key={item.key} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-extrabold text-blue-700">
                    {idx + 1}
                  </span>

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    {item.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-4 w-4 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {item.code && (
                        <span className="font-sku rounded bg-blue-50 px-1.5 py-[1px] text-[10px] font-bold text-blue-700">
                          {item.code}
                        </span>
                      )}
                      <span className="truncate text-[13.5px] font-bold text-slate-900">
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-semibold text-blue-700">
                      លក់បាន៖ {unitParts}
                      {caseCombined && (
                        <span className="ml-1.5 text-[10.5px] font-normal text-slate-500">
                          (សរុប {caseCombined.primary})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    {item.khrRevenue > 0 && (
                      <div className="text-[13px] font-extrabold text-slate-900">
                        {formatMoney(item.khrRevenue, 'KHR')}
                      </div>
                    )}
                    {item.usdRevenue > 0 && (
                      <div className="text-[13px] font-extrabold text-blue-700">
                        {formatMoney(item.usdRevenue, 'USD')}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Section C: Yearly 12-Month Breakdown OR Monthly Daily Breakdown */}
      {periodMode === 'yearly' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h2 className="mb-3 text-[14.5px] font-bold text-slate-900">
            លម្អិតតាមខែទាំង ១២ (ឆ្នាំ {selectedYear})
          </h2>
          <p className="no-print mb-3 text-[11.5px] text-slate-500">
            ចុចលើខែណាមួយ ដើម្បីចូលមើលរបាយការណ៍លម្អិតប្រចាំខែនោះ។
          </p>

          <div className="space-y-2">
            {monthlyBreakdown.rows.map((m) => {
              const barPct =
                m.combinedScore > 0
                  ? Math.max(4, Math.round((m.combinedScore / monthlyBreakdown.maxScore) * 100))
                  : 0
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.month)
                    setPeriodMode('monthly')
                  }}
                  className="w-full rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex items-center gap-2">
                      <span className="w-16 font-bold text-slate-800">ខែ{m.labelKm}</span>
                      <span className="text-[11px] text-slate-500">
                        {m.invoiceCount} វិក្កយបត្រ • {formatQtyNum(m.unitsSold)} ឯកតា
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-right font-bold tabular-nums">
                      {m.khr > 0 && <span className="text-slate-900">{formatMoney(m.khr, 'KHR')}</span>}
                      {m.usd > 0 && <span className="text-blue-700">{formatMoney(m.usd, 'USD')}</span>}
                      {m.khr === 0 && m.usd === 0 && <span className="text-slate-400">0</span>}
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h2 className="mb-3 text-[14.5px] font-bold text-slate-900">
            លម្អិតវិក្កយបត្រតាមថ្ងៃ ({periodTitle})
          </h2>

          {dailyBreakdown.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-slate-400">
              មិនទាន់មានវិក្កយបត្រក្នុង {periodTitle} ទេ
            </p>
          ) : (
            <div className="space-y-3">
              {dailyBreakdown.map((day) => (
                <div
                  key={day.date}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 text-[12.5px]">
                    <div>
                      <span className="font-bold text-slate-900">{day.date}</span>
                      <span className="ml-2 text-[11px] text-slate-500">
                        ({day.invoiceCount} វិក្កយបត្រ • {formatQtyNum(day.units)} ឯកតា)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-extrabold tabular-nums">
                      {day.khr > 0 && (
                        <span className="text-slate-900">{formatMoney(day.khr, 'KHR')}</span>
                      )}
                      {day.usd > 0 && (
                        <span className="text-blue-700">{formatMoney(day.usd, 'USD')}</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    {day.docs.map((doc) => {
                      const t = calculateDocTotals(doc)
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => onOpenDoc(doc)}
                          className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left text-[12px] transition hover:bg-blue-50"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-sku font-bold text-blue-700">{doc.number}</span>
                            <span className="truncate font-medium text-slate-800">
                              {doc.customerName}
                            </span>
                          </div>
                          <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                            {formatMoney(t.grandTotal, doc.currency)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
