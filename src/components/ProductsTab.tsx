import React, { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Barcode,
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
import { formatDocNumber, formatMoney, generateId } from '../utils/format'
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
  const [stockQty, setStockQty] = useState<number>(0)
  const [lowStockAlert, setLowStockAlert] = useState<number>(5)
  const [category, setCategory] = useState('')
  const [imageDataUrl, setImageDataUrl] = useState('')
  const photoInputRef = useRef<HTMLInputElement>(null)

  const openCreate = () => {
    setEditing(null)
    setCode(formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3))
    setName('')
    setUnit(business.quickUnits[0] ?? '')
    setUnitPrice(0)
    setCurrency(business.defaultCurrency)
    setStockQty(0)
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
    setStockQty(p.stockQty)
    setLowStockAlert(p.lowStockAlert ?? 5)
    setCategory(p.category || '')
    setImageDataUrl(p.imageDataUrl || '')
    setModalOpen(true)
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const next: Product = {
      id: editing?.id ?? generateId('prd'),
      code:
        code.trim().toUpperCase() ||
        formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3),
      name: name.trim(),
      unit: unit.trim(),
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      currency,
      stockQty: Math.max(0, Number(stockQty) || 0),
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
            គ្រប់គ្រងស្តុក រូបភាពមានលេខកូដ និងស្កេនរូបភាពទំនិញ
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
          <div className="text-[11px] font-medium text-slate-500">ចំនួនស្តុកសរុប</div>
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
            placeholder="ស្វែងរកតាមលេខកូដអីវ៉ាន់ (ឧ. P-001) ឈ្មោះ ឬប្រភេទទំនិញ..."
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
            អ្នកអាចបន្ថែមទំនិញថ្មី ឬបញ្ចូលរូបភាពដែលមានឈ្មោះ និងលេខកូដដើម្បីស្កេនចូលស្តុកភ្លាមៗ!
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

            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex gap-3">
                  {/* Product Thumbnail with Code Badge */}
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

                    <h3 className="mt-1.5 line-clamp-2 text-[14.5px] font-bold leading-snug text-slate-900">
                      {p.name}
                    </h3>

                    <div className="mt-1 text-[15px] font-extrabold text-blue-700 tabular-nums">
                      {formatMoney(p.unitPrice, p.currency)}
                      {p.unit && (
                        <span className="ml-1 text-[11.5px] font-normal text-slate-500">
                          / {p.unit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Stock Quantity Adjuster Bar */}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-200/70">
                  <div className="flex items-center gap-1.5 text-[12px]">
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
                      {p.stockQty} {p.unit}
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

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAdjustStock(p.id, -1)}
                      disabled={p.stockQty <= 0}
                      aria-label="ដកស្តុក 1"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustStock(p.id, 1)}
                      aria-label="បន្ថែមស្តុក 1"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Action Footer: Labeled Image Generator + Quick Invoice */}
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
            className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-5"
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
                  ប្រើសម្រាប់បង្ហាញលើវិក្កយបត្រ និងបង្កើតរូបភាពមានឈ្មោះ &amp; លេខកូដ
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

            <div className="space-y-3">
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
                    placeholder="P-001"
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
                    placeholder="ភេសជ្ជៈ / សម្លៀកបំពាក់..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  ឈ្មោះទំនិញ (Product Name) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ឧ. អាវយឺតកប្បាស / កាហ្វេគ្រាប់..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    ចំនួនក្នុងស្តុក (Stock Qty)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] font-bold text-blue-700 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    ដាស់តឿនពេលស្តុកតិចជាង
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockAlert}
                    onChange={(e) =>
                      setLowStockAlert(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-5">
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">ឯកតា</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="កេស / ដប"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div className="col-span-4">
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">តម្លៃលក់</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={unitPrice || ''}
                    onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-[14px] font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div className="col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    រូបិយប័ណ្ណ
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  >
                    <option value="KHR">៛ KHR</option>
                    <option value="USD">$ USD</option>
                  </select>
                </div>
              </div>

              {business.quickUnits.length > 0 && (
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5">
                  {business.quickUnits.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                        unit === u
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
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
