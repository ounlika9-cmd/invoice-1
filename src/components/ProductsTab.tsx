import React, { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Barcode,
  Boxes,
  Camera,
  FilePlus2,
  Minus,
  Package,
  Pencil,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { BusinessProfile, Currency, Product } from '../types/invoice'
import {
  formatDocNumber,
  formatMoney,
  formatStockBreakdown,
  generateId,
} from '../utils/format'
import { compressImageFile } from '../utils/storage'
import { ImageProductScannerModal } from './ImageProductScannerModal'
import { ProductLabelModal } from './ProductLabelModal'

interface ProductsTabProps {
  products: Product[]
  business: BusinessProfile
  onSaveProduct: (product: Product, isNew: boolean) => void
  onDeleteProduct: (id: string) => void
  onAdjustStock: (productId: string, delta: number) => void
  onQuickInvoiceProduct: (product: Product) => void
  onToast: (message: string) => void
}

const WHOLESALE_UNIT_PRESETS = ['កេស', 'បាវ', 'ឡូ', 'ប្រអប់', 'ឈុត', 'ដុំ']
const RETAIL_UNIT_PRESETS = ['សន្លឹក', 'ដុំ', 'ដប', 'កញ្ចប់', 'គ្រាប់', 'ដើម', 'កំប៉ុង', 'គីឡូក្រាម']

export const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  business,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onQuickInvoiceProduct,
  onToast,
}) => {
  const [query, setQuery] = useState('')
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [labelProduct, setLabelProduct] = useState<Product | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [unitPrice, setUnitPrice] = useState<number>(0)
  const [currency, setCurrency] = useState<Currency>(business.defaultCurrency)

  // Wholesale / Case sale mode (for the SAME product)
  const [hasWholesale, setHasWholesale] = useState(false)
  const [wholesaleUnit, setWholesaleUnit] = useState('កេស')
  const [unitsPerCase, setUnitsPerCase] = useState<number>(10)
  const [wholesalePrice, setWholesalePrice] = useState<number>(0)

  // Stock entry (supports both Cases + Retail pieces seamlessly!)
  const [stockCases, setStockCases] = useState<number>(0)
  const [stockRetailQty, setStockRetailQty] = useState<number>(0)
  const [lowStockAlert, setLowStockAlert] = useState<number>(5)
  const [category, setCategory] = useState('')
  const [imageDataUrl, setImageDataUrl] = useState('')
  const photoInputRef = useRef<HTMLInputElement>(null)

  const openCreate = () => {
    setEditing(null)
    setCode(formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3))
    setName('')
    setUnit('សន្លឹក')
    setUnitPrice(0)
    setCurrency(business.defaultCurrency)
    setHasWholesale(false)
    setWholesaleUnit('កេស')
    setUnitsPerCase(25)
    setWholesalePrice(0)
    setStockCases(0)
    setStockRetailQty(0)
    setLowStockAlert(5)
    setCategory('')
    setImageDataUrl('')
    setModalOpen(true)
  }

  const openEdit = (p: Product) => {
    setEditing(p)
    setCode(p.code)
    setName(p.name)
    setUnit(p.unit)
    setUnitPrice(p.unitPrice)
    setCurrency(p.currency)
    const enabledWholesale = Boolean(p.hasWholesale && (p.unitsPerCase ?? 0) > 1)
    const perCase = Math.max(2, p.unitsPerCase ?? 10)
    setHasWholesale(enabledWholesale)
    setWholesaleUnit(p.wholesaleUnit || 'កេស')
    setUnitsPerCase(perCase)
    setWholesalePrice(p.wholesalePrice ?? 0)
    if (enabledWholesale) {
      setStockCases(Math.floor(p.stockQty / perCase))
      setStockRetailQty(p.stockQty % perCase)
    } else {
      setStockCases(0)
      setStockRetailQty(p.stockQty)
    }
    setLowStockAlert(p.lowStockAlert ?? 5)
    setCategory(p.category || '')
    setImageDataUrl(p.imageDataUrl || '')
    setModalOpen(true)
  }

  const handleToggleWholesale = (enabled: boolean) => {
    const perCase = Math.max(2, unitsPerCase || 10)
    if (enabled && !hasWholesale) {
      // Split current flat retail stock into Cases + Remainder
      setStockCases(Math.floor(stockRetailQty / perCase))
      setStockRetailQty(stockRetailQty % perCase)
      if (!wholesalePrice && unitPrice > 0) {
        setWholesalePrice(Number((unitPrice * perCase).toFixed(currency === 'USD' ? 2 : 0)))
      }
    } else if (!enabled && hasWholesale) {
      // Flatten back into total retail units
      setStockRetailQty(stockCases * perCase + stockRetailQty)
      setStockCases(0)
    }
    setHasWholesale(enabled)
  }

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return
    try {
      const compressed = await compressImageFile(file, 320, 0.85)
      setImageDataUrl(compressed)
    } catch {
      onToast('មិនអាចបញ្ចូលរូបភាពទំនិញបានទេ')
    }
  }

  const computedTotalStock = hasWholesale
    ? Math.max(0, stockCases) * Math.max(2, unitsPerCase || 10) + Math.max(0, stockRetailQty)
    : Math.max(0, stockRetailQty)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const safePerCase = Math.max(2, Math.floor(Number(unitsPerCase) || 10))
    const next: Product = {
      id: editing?.id ?? generateId('prd'),
      code:
        code.trim().toUpperCase() ||
        formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3),
      name: name.trim(),
      unit: unit.trim(),
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      currency,
      hasWholesale,
      wholesaleUnit: hasWholesale ? wholesaleUnit.trim() || 'កេស' : undefined,
      unitsPerCase: hasWholesale ? safePerCase : undefined,
      wholesalePrice: hasWholesale ? Math.max(0, Number(wholesalePrice) || 0) : undefined,
      stockQty: computedTotalStock,
      lowStockAlert: Math.max(0, Number(lowStockAlert) || 0),
      category: category.trim(),
      imageDataUrl: imageDataUrl || undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    }
    onSaveProduct(next, !editing)
    setModalOpen(false)
  }

  const stockSummary = useMemo(() => {
    let totalUnits = 0
    let lowCount = 0
    for (const p of products) {
      totalUnits += p.stockQty
      if (p.stockQty <= (p.lowStockAlert ?? 5)) lowCount++
    }
    return { totalUnits, lowCount }
  }, [products])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      const threshold = p.lowStockAlert ?? 5
      if (stockFilter === 'in_stock' && p.stockQty <= 0) return false
      if (stockFilter === 'low' && p.stockQty > threshold) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      )
    })
  }, [products, query, stockFilter])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:pb-10">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-blue-600">
            គ្រប់គ្រងស្តុក លក់ជាកេស/លក់រាយ និងស្កេនរូបភាពទំនិញ
          </p>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            ស្តុកទំនិញ • Stock &amp; Scan
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-[13px] font-bold text-blue-700 transition hover:bg-blue-100 active:scale-[0.98]"
          >
            <ScanLine className="h-4 w-4" />
            <span>ស្កេនរូបភាព</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm shadow-blue-900/15 transition hover:bg-blue-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>បន្ថែមទំនិញ</span>
          </button>
        </div>
      </div>

      {/* Stock Overview Cards */}
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">មុខទំនិញសរុប</div>
          <div className="mt-0.5 text-[19px] font-extrabold text-slate-900 tabular-nums">
            {products.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">ចំនួនស្តុករាយសរុប</div>
          <div className="mt-0.5 text-[19px] font-extrabold text-blue-700 tabular-nums">
            {stockSummary.totalUnits.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500">ស្តុកជិតអស់ / អស់</div>
          <div
            className={`mt-0.5 text-[19px] font-extrabold tabular-nums ${
              stockSummary.lowCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {stockSummary.lowCount}
          </div>
        </div>
      </div>

      {/* Search & Stock Filters */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ស្វែងរកតាមលេខកូដអីវ៉ាន់ (ឧ. K-014) ឈ្មោះ ឬប្រភេទទំនិញ..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-[13.5px] text-slate-900 placeholder-slate-400 shadow-xs outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {[
            { id: 'all' as const, label: 'ទាំងអស់' },
            { id: 'in_stock' as const, label: 'មានស្តុក' },
            { id: 'low' as const, label: 'ជិតអស់ / អស់' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStockFilter(tab.id)}
              className={`rounded-xl px-3 py-2 text-[12px] font-semibold transition ${
                stockFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white py-12 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-blue-400" />
          <p className="text-[14px] font-medium text-slate-600">
            {query || stockFilter !== 'all'
              ? 'រកមិនឃើញទំនិញដែលត្រូវគ្នាទេ'
              : 'មិនទាន់មានទំនិញក្នុងស្តុកនៅឡើយទេ'}
          </p>
          <p className="mt-1 text-[12px] text-slate-400">
            អ្នកអាចបន្ថែមទំនិញ (កំណត់តម្លៃលក់រាយ និងលក់ជាកេស) ឬស្កេនពីរូបភាពបានភ្លាមៗ!
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-[13px] font-bold text-blue-700 hover:bg-blue-100"
            >
              <ScanLine className="h-4 w-4" />
              <span>ស្កេនបញ្ចូលពីរូបភាព</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>បន្ថែមទំនិញដំបូង</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((p) => {
            const isOut = p.stockQty <= 0
            const isLow = !isOut && p.stockQty <= (p.lowStockAlert ?? 5)
            const hasCaseMode = Boolean(p.hasWholesale && (p.unitsPerCase ?? 0) > 1)
            const caseUnit = p.wholesaleUnit || 'កេស'
            const perCase = p.unitsPerCase || 10
            const stockInfo = formatStockBreakdown(
              p.stockQty,
              p.unit,
              hasCaseMode,
              caseUnit,
              perCase
            )

            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex gap-3">
                  {/* Product Thumbnail */}
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    {p.imageDataUrl ? (
                      <img
                        src={p.imageDataUrl}
                        alt={p.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-8 w-8 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sku inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 ring-1 ring-blue-200/80">
                        <Barcode className="h-3 w-3" />
                        {p.code}
                      </span>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label="កែទំនិញ"
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          aria-label="លុបទំនិញ"
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-1 line-clamp-2 text-[14.5px] font-bold leading-snug text-slate-900">
                      {p.name}
                    </h3>

                    {/* Retail + Optional Case/Wholesale Price Badges */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[14px] font-extrabold text-blue-700 tabular-nums">
                        {hasCaseMode ? 'រាយ: ' : ''}
                        {formatMoney(p.unitPrice, p.currency)}
                        {p.unit && (
                          <span className="text-[11px] font-normal text-slate-500">/{p.unit}</span>
                        )}
                      </span>

                      {hasCaseMode && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200/80 tabular-nums">
                          <Boxes className="h-3 w-3" />
                          <span>
                            {caseUnit} ({perCase} {p.unit || 'រាយ'}):{' '}
                            {formatMoney(p.wholesalePrice ?? 0, p.currency)}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Unified Stock Quantity Adjuster Bar (Retail + Case!) */}
                <div className="mt-3 space-y-2 rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-200/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                        {(isOut || isLow) && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                        <span className="font-medium text-slate-600">ស្តុក៖</span>
                        <span
                          className={`font-extrabold tabular-nums ${
                            isOut
                              ? 'text-rose-600'
                              : isLow
                                ? 'text-amber-600'
                                : 'text-emerald-700'
                          }`}
                        >
                          {stockInfo.primary}
                        </span>
                        {isOut && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            អស់ស្តុក
                          </span>
                        )}
                        {isLow && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            ជិតអស់
                          </span>
                        )}
                      </div>
                      {stockInfo.detail && (
                        <div className="text-[10.5px] text-slate-500">{stockInfo.detail}</div>
                      )}
                    </div>

                    {/* Quick Adjust Buttons */}
                    <div className="flex flex-wrap items-center gap-1">
                      {hasCaseMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => onAdjustStock(p.id, -perCase)}
                            disabled={p.stockQty < perCase}
                            title={`ដក 1 ${caseUnit} (-${perCase} ${p.unit || 'រាយ'})`}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                          >
                            -1 {caseUnit}
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdjustStock(p.id, perCase)}
                            title={`បន្ថែម 1 ${caseUnit} (+${perCase} ${p.unit || 'រាយ'})`}
                            className="rounded-lg bg-blue-100 px-2 py-1 text-[10.5px] font-bold text-blue-800 hover:bg-blue-200"
                          >
                            +1 {caseUnit}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => onAdjustStock(p.id, -1)}
                        disabled={p.stockQty <= 0}
                        title={`កាត់រាយ -1 ${p.unit || 'រាយ'}`}
                        aria-label="ដកស្តុក 1"
                        className="flex h-7 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-1.5 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="h-3 w-3" />
                        {hasCaseMode && <span>1 {p.unit || 'រាយ'}</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(p.id, 1)}
                        title={`បន្ថែមរាយ +1 ${p.unit || 'រាយ'}`}
                        aria-label="បន្ថែមស្តុក 1"
                        className="flex h-7 items-center gap-0.5 rounded-lg bg-blue-600 px-1.5 text-[10.5px] font-bold text-white hover:bg-blue-700"
                      >
                        <Plus className="h-3 w-3" />
                        {hasCaseMode && <span>1 {p.unit || 'រាយ'}</span>}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLabelProduct(p)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-[12px] font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <QrCode className="h-3.5 w-3.5 text-blue-600" />
                    <span>រូបមានឈ្មោះ &amp; កូដ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onQuickInvoiceProduct(p)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 py-2 text-[12px] font-bold text-blue-700 ring-1 ring-blue-200/80 transition hover:bg-blue-100"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>ចេញវិក្កយបត្រ</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[93dvh] w-full max-w-[490px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16.5px] font-bold text-slate-900">
                {editing ? 'កែសម្រួលព័ត៌មានទំនិញក្នុងស្តុក' : 'បន្ថែមទំនិញចូលស្តុក'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Product Image Picker */}
            <div className="mb-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                {imageDataUrl ? (
                  <img
                    src={imageDataUrl}
                    alt="Product Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Camera className="h-7 w-7 text-slate-300" />
                )}
              </div>

              <div className="flex-1">
                <div className="text-[13px] font-semibold text-slate-800">
                  រូបភាពទំនិញ (Product Photo)
                </div>
                <p className="text-[11.5px] text-slate-500">
                  បង្ហាញលើវិក្កយបត្រ និងបង្កើតរូបភាពមានឈ្មោះ &amp; លេខកូដ
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>ជ្រើស / ថតរូប</span>
                  </button>
                  {imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setImageDataUrl('')}
                      className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] font-medium text-rose-600"
                    >
                      លុបរូប
                    </button>
                  )}
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handlePhotoUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </div>

            <div className="space-y-3.5">
              {/* Code & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    លេខកូដអីវ៉ាន់ (Item Code) *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="K-014"
                    className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] font-semibold text-slate-900 uppercase outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    ប្រភេទទំនិញ (ស្រេចចិត្ត)
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="សំណង់ / ភេសជ្ជៈ..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  ឈ្មោះទំនិញ (Product Name) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ឧ. ក្តារដេគ័រ 4ភ្លីខ្ពស់"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              {/* Prominent 2-Mode Selling Type Switcher */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-slate-700">
                  របៀបលក់ និងបញ្ចូលស្តុកទំនិញ
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => handleToggleWholesale(false)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-bold transition ${
                      !hasWholesale
                        ? 'bg-white text-blue-700 shadow-xs ring-1 ring-blue-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Package className="h-4 w-4" />
                    <span>លក់រាយធម្មតា</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleWholesale(true)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-bold transition ${
                      hasWholesale
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Boxes className="h-4 w-4" />
                    <span>លក់ជាកេស &amp; លក់រាយ</span>
                  </button>
                </div>
              </div>

              {hasWholesale ? (
                /* CASE + RETAIL UNIFIED SETUP (Case-First!) */
                <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/45 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-blue-950">
                      <Boxes className="h-4 w-4 text-blue-600" />
                      <span>កំណត់កេស និងចំនួនរាយក្នុង ១ {wholesaleUnit || 'កេស'}</span>
                    </div>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as Currency)}
                      className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-[12px] font-bold text-blue-800 outline-none focus:border-blue-600"
                    >
                      <option value="KHR">៛ KHR</option>
                      <option value="USD">$ USD</option>
                    </select>
                  </div>

                  {/* Step A: 1 Case = N Retail Units */}
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        ឯកតាធំ (កេស)
                      </label>
                      <input
                        type="text"
                        value={wholesaleUnit}
                        onChange={(e) => setWholesaleUnit(e.target.value)}
                        placeholder="កេស"
                        className="w-full rounded-xl border border-blue-200 bg-white px-2.5 py-2 text-[13.5px] font-bold text-blue-800 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        ១ {wholesaleUnit || 'កេស'} មាន
                      </label>
                      <input
                        type="number"
                        min="2"
                        value={unitsPerCase || ''}
                        onChange={(e) =>
                          setUnitsPerCase(Math.max(2, parseInt(e.target.value, 10) || 2))
                        }
                        placeholder="25"
                        className="w-full rounded-xl border border-blue-200 bg-white px-2.5 py-2 text-center text-[14px] font-extrabold text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        ឯកតារាយ
                      </label>
                      <input
                        type="text"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        placeholder="សន្លឹក / ដុំ"
                        className="w-full rounded-xl border border-blue-200 bg-white px-2.5 py-2 text-[13.5px] font-bold text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {/* Quick Unit Chips for Case & Retail */}
                  <div className="space-y-1.5">
                    <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
                      <span className="shrink-0 text-[10px] font-semibold text-slate-500">ធំ:</span>
                      {WHOLESALE_UNIT_PRESETS.map((wu) => (
                        <button
                          key={wu}
                          type="button"
                          onClick={() => setWholesaleUnit(wu)}
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
                            wholesaleUnit === wu
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-slate-600 ring-1 ring-blue-200'
                          }`}
                        >
                          {wu}
                        </button>
                      ))}
                    </div>
                    <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
                      <span className="shrink-0 text-[10px] font-semibold text-slate-500">រាយ:</span>
                      {RETAIL_UNIT_PRESETS.map((ru) => (
                        <button
                          key={ru}
                          type="button"
                          onClick={() => setUnit(ru)}
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
                            unit === ru
                              ? 'bg-slate-800 text-white'
                              : 'bg-white text-slate-600 ring-1 ring-slate-200'
                          }`}
                        >
                          {ru}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step B: Both Case Price & Retail Price */}
                  <div className="grid grid-cols-2 gap-2.5 border-t border-blue-200/70 pt-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-blue-900">
                        តម្លៃលក់ ១ {wholesaleUnit || 'កេស'} ({currency === 'KHR' ? '៛' : '$'})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={wholesalePrice || ''}
                        onChange={(e) => setWholesalePrice(parseFloat(e.target.value) || 0)}
                        placeholder="0"
                        className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-right text-[14px] font-extrabold text-blue-700 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-700">
                        តម្លៃលក់រាយ ១ {unit || 'សន្លឹក'} ({currency === 'KHR' ? '៛' : '$'})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={unitPrice || ''}
                        onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                        placeholder="0"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-right text-[14px] font-extrabold text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {/* Step C: Enter Stock directly in Cases (+ optional leftover retail pieces) */}
                  <div className="space-y-2 border-t border-blue-200/70 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold text-blue-950">
                        បញ្ចូលចំនួនស្តុកជា {wholesaleUnit || 'កេស'}
                      </span>
                      <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                        សរុប: {computedTotalStock.toLocaleString()} {unit || 'រាយ'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-blue-900">
                          ចំនួន {wholesaleUnit || 'កេស'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={stockCases}
                          onChange={(e) =>
                            setStockCases(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full rounded-xl border border-blue-300 bg-white px-2.5 py-2 text-[14px] font-extrabold text-blue-700 outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          រាយបន្ថែម ({unit || 'សន្លឹក'})
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={stockRetailQty}
                          onChange={(e) =>
                            setStockRetailQty(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[14px] font-bold text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          ដាស់តឿន ({unit || 'រាយ'})
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={lowStockAlert}
                          onChange={(e) =>
                            setLowStockAlert(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[14px] text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    {computedTotalStock >= 2 && (
                      <div className="rounded-xl bg-white/90 px-3 py-2 text-[11px] leading-relaxed text-blue-900 ring-1 ring-blue-200/70">
                        ឧទាហរណ៍៖ បើលក់រាយ <strong>2 {unit || 'សន្លឹក'}</strong> ប្រព័ន្ធនឹងកាត់ចេញពី
                        {wholesaleUnit || 'កេស'}អូតូ នៅសល់{' '}
                        <strong className="text-blue-700">
                          {
                            formatStockBreakdown(
                              Math.max(0, computedTotalStock - 2),
                              unit || 'សន្លឹក',
                              true,
                              wholesaleUnit || 'កេស',
                              Math.max(2, unitsPerCase || 10)
                            ).primary
                          }
                        </strong>
                        !
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* STANDARD RETAIL-ONLY SETUP */
                <>
                  <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="text-[12.5px] font-bold text-slate-800">
                      ឯកតា និងតម្លៃលក់រាយ
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-5">
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          ឯកតា (ឧ. សន្លឹក/ដប)
                        </label>
                        <input
                          type="text"
                          value={unit}
                          onChange={(e) => setUnit(e.target.value)}
                          placeholder="សន្លឹក / ដប"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="col-span-4">
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          តម្លៃលក់
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={unitPrice || ''}
                          onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-right text-[14px] font-semibold text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="col-span-3">
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          ប្រាក់
                        </label>
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value as Currency)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-blue-600"
                        >
                          <option value="KHR">៛ KHR</option>
                          <option value="USD">$ USD</option>
                        </select>
                      </div>
                    </div>

                    {business.quickUnits.length > 0 && (
                      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                        {business.quickUnits.map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setUnit(u)}
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                              unit === u
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="text-[12.5px] font-bold text-slate-800">ចំនួនទំនិញក្នុងស្តុក</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                          ចំនួនស្តុក ({unit || 'រាយ'})
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={stockRetailQty}
                          onChange={(e) =>
                            setStockRetailQty(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[14px] font-bold text-blue-700 outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                          ដាស់តឿនពេលស្តុកតិចជាង
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={lowStockAlert}
                          onChange={(e) =>
                            setLowStockAlert(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[14px] text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-600 py-3 text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              រក្សាទុកទំនិញក្នុងស្តុក
            </button>
          </form>
        </div>
      )}

      {/* Labeled Product Image Card Generator Modal */}
      {labelProduct && (
        <ProductLabelModal
          product={labelProduct}
          businessName={business.name}
          onClose={() => setLabelProduct(null)}
          onToast={onToast}
        />
      )}

      {/* Scan Product by Uploading Image Modal */}
      {scannerOpen && (
        <ImageProductScannerModal
          mode="stock"
          products={products}
          business={business}
          onClose={() => setScannerOpen(false)}
          onSaveScannedToStock={onSaveProduct}
          onAdjustStock={onAdjustStock}
          onPickForInvoice={(picked) => {
            const matched = products.find((p) => p.id === picked.productId)
            if (matched) onQuickInvoiceProduct(matched)
          }}
          onToast={onToast}
        />
      )}
    </div>
  )
}
