import React, { useMemo, useRef, useState } from 'react'
import {
  Barcode,
  Camera,
  FilePlus2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { BusinessProfile, Currency, Product } from '../types/invoice'
import { formatDocNumber, formatMoney, generateId } from '../utils/format'
import { compressImageFile } from '../utils/storage'

interface ProductsTabProps {
  products: Product[]
  business: BusinessProfile
  onSaveProduct: (product: Product, isNew: boolean) => void
  onDeleteProduct: (id: string) => void
  onQuickInvoiceProduct: (product: Product) => void
  onToast: (message: string) => void
}

export const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  business,
  onSaveProduct,
  onDeleteProduct,
  onQuickInvoiceProduct,
  onToast,
}) => {
  const [query, setQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [unitPrice, setUnitPrice] = useState<number>(0)
  const [currency, setCurrency] = useState<Currency>(business.defaultCurrency)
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
      category: category.trim(),
      imageDataUrl: imageDataUrl || undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    }
    onSaveProduct(next, !editing)
    setModalOpen(false)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    )
  }, [products, query])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:pb-10">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-teal-700">
            បញ្ជីទំនិញ និងលេខកូដអីវ៉ាន់ ({products.length} មុខ)
          </p>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            ស្តុកទំនិញ • Products
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-sm shadow-teal-900/20 transition hover:bg-teal-800 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>បន្ថែមទំនិញថ្មី</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ស្វែងរកតាមលេខកូដអីវ៉ាន់ (ឧ. SP-101) ឈ្មោះ ឬប្រភេទទំនិញ..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-[13.5px] text-slate-900 placeholder-slate-400 shadow-xs outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
        />
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="text-[14px] font-medium text-slate-600">
            {query ? 'រកមិនឃើញទំនិញដែលត្រូវគ្នាទេ' : 'មិនទាន់មានទំនិញក្នុងបញ្ជីនៅឡើយទេ'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-[13px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>បន្ថែមទំនិញដំបូង</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex gap-3">
                {/* Product Thumbnail */}
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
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
                    <span className="font-sku inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/80">
                      <Barcode className="h-3 w-3" />
                      {p.code}
                    </span>

                    <div className="flex items-center gap-1">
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

                  <h3 className="mt-1.5 line-clamp-2 text-[14.5px] font-semibold leading-snug text-slate-900">
                    {p.name}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
                    {p.category && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        {p.category}
                      </span>
                    )}
                    {p.unit && <span>ឯកតា: {p.unit}</span>}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                <div className="text-[16px] font-bold text-teal-800 tabular-nums">
                  {formatMoney(p.unitPrice, p.currency)}
                  {p.unit && (
                    <span className="ml-1 text-[11.5px] font-normal text-slate-500">
                      / {p.unit}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onQuickInvoiceProduct(p)}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-[12px] font-semibold text-amber-800 ring-1 ring-amber-200/80 transition hover:bg-amber-100"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>ចេញវិក្កយបត្រ</span>
                </button>
              </div>
            </div>
          ))}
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
                {editing ? 'កែសម្រួលព័ត៌មានទំនិញ' : 'បន្ថែមទំនិញថ្មី (មានរូបភាព និងកូដ)'}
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
                <div className="text-[13px] font-semibold text-slate-800">រូបភាពទំនិញ (Product Photo)</div>
                <p className="text-[11.5px] text-slate-500">
                  បង្ហាញលើវិក្កយបត្រ ដើម្បីងាយស្រួលផ្ទៀងផ្ទាត់អីវ៉ាន់
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-teal-800"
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
                    handlePhotoUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                    លេខកូដអីវ៉ាន់ (Item Code / SKU) *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="SP-105"
                    className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] font-semibold text-slate-900 uppercase outline-none focus:border-teal-600 focus:bg-white"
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
                    placeholder="ភេសជ្ជៈ / គ្រឿងសម្អាង..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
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
                  placeholder="ឧ. កាហ្វេគ្រាប់លីង 500g"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-5">
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">ឯកតា</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="កេស / ដប"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-[14px] font-semibold text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                  />
                </div>

                <div className="col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-slate-600">រូបិយប័ណ្ណ</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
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
                          ? 'bg-teal-700 text-white'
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
              className="mt-5 w-full rounded-xl bg-teal-700 py-3 text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              រក្សាទុកទំនិញ
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
