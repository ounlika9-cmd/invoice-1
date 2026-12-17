import React, { useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Barcode,
  Boxes,
  Camera,
  Image as ImageIcon,
  Package,
  PackagePlus,
  Percent,
  Phone,
  Plus,
  Save,
  ScanLine,
  Search,
  Trash2,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import type {
  BusinessProfile,
  Currency,
  Customer,
  DiscountType,
  DocStatus,
  DocType,
  InvoiceDoc,
  InvoiceItem,
  Product,
} from '../types/invoice'
import {
  calculateDocTotals,
  calculateItemAmount,
  formatDocNumber,
  formatMoney,
  formatStockBreakdown,
  generateId,
  getCurrencySymbol,
  todayIsoDate,
} from '../utils/format'
import { compressImageFile } from '../utils/storage'
import { ImageProductScannerModal } from './ImageProductScannerModal'

interface DocumentEditorModalProps {
  mode: 'create' | 'edit'
  docType: DocType
  initialDoc?: InvoiceDoc
  presetCustomer?: Customer
  presetProduct?: Product
  business: BusinessProfile
  products: Product[]
  customers: Customer[]
  onClose: () => void
  onSave: (doc: InvoiceDoc, saveNewCustomer: boolean) => void
  onSaveScannedProduct?: (product: Product, isNew: boolean) => void
  onToast: (message: string) => void
}

function normalizeCodeKey(v: string): string {
  return v.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
}

export const DocumentEditorModal: React.FC<DocumentEditorModalProps> = ({
  mode,
  docType,
  initialDoc,
  presetCustomer,
  presetProduct,
  business,
  products,
  customers,
  onClose,
  onSave,
  onSaveScannedProduct,
  onToast,
}) => {
  const isEditing = mode === 'edit' && Boolean(initialDoc)

  const [number, setNumber] = useState<string>(
    initialDoc?.number ??
      (docType === 'quotation'
        ? formatDocNumber(business.quotationPrefix, business.nextQuotationNumber)
        : formatDocNumber(business.invoicePrefix, business.nextInvoiceNumber))
  )
  const [date, setDate] = useState<string>(initialDoc?.date ?? todayIsoDate())
  const [currency, setCurrency] = useState<Currency>(
    initialDoc?.currency ?? presetProduct?.currency ?? business.defaultCurrency
  )
  const [exchangeRate, setExchangeRate] = useState<number>(
    initialDoc?.exchangeRate ?? business.exchangeRate
  )
  const [customerId, setCustomerId] = useState<string | undefined>(
    initialDoc?.customerId ?? presetCustomer?.id
  )
  const [customerName, setCustomerName] = useState<string>(
    initialDoc?.customerName ?? presetCustomer?.name ?? ''
  )
  const [customerPhone, setCustomerPhone] = useState<string>(
    initialDoc?.customerPhone ?? presetCustomer?.phone ?? ''
  )
  const [customerAddress, setCustomerAddress] = useState<string>(
    initialDoc?.customerAddress ?? presetCustomer?.address ?? ''
  )
  const [saveNewCustomer, setSaveNewCustomer] = useState<boolean>(!presetCustomer && !initialDoc)
  const [showCustomerPicker, setShowCustomerPicker] = useState<boolean>(false)
  const [showProductPicker, setShowProductPicker] = useState<boolean>(false)
  const [pickerTab, setPickerTab] = useState<'photo' | 'code'>('photo')
  const [pickerTargetRowIdx, setPickerTargetRowIdx] = useState<number | null>(null)
  const [activeCodeRowIdx, setActiveCodeRowIdx] = useState<number | null>(null)
  const [showImageScanner, setShowImageScanner] = useState<boolean>(false)
  const [productSearch, setProductSearch] = useState<string>('')

  const [items, setItems] = useState<InvoiceItem[]>(() => {
    if (initialDoc?.items?.length) return initialDoc.items
    if (presetProduct) {
      return [
        {
          id: generateId('item'),
          productId: presetProduct.id,
          code: presetProduct.code,
          imageDataUrl: presetProduct.imageDataUrl,
          name: presetProduct.name,
          qty: 1,
          unit: presetProduct.unit,
          unitPrice: presetProduct.unitPrice,
        },
      ]
    }
    return [
      {
        id: generateId('item'),
        code: '',
        name: '',
        qty: 1,
        unit: business.quickUnits[0] ?? '',
        unitPrice: 0,
      },
    ]
  })

  const [discountType, setDiscountType] = useState<DiscountType>(
    initialDoc?.discountType ?? 'amount'
  )
  const [discountValue, setDiscountValue] = useState<number>(initialDoc?.discountValue ?? 0)
  const [deliveryFee, setDeliveryFee] = useState<number>(
    initialDoc?.deliveryFee ??
      (docType === 'invoice' &&
      (presetProduct?.currency ?? business.defaultCurrency) === business.defaultCurrency
        ? business.defaultDeliveryFee
        : 0)
  )
  const [status, setStatus] = useState<DocStatus>(initialDoc?.status ?? 'unpaid')
  const [notes, setNotes] = useState<string>(initialDoc?.notes ?? '')
  const [errorMsg, setErrorMsg] = useState<string>('')

  const uploadTargetIdxRef = useRef<number | null>(null)
  const itemFileInputRef = useRef<HTMLInputElement>(null)

  const totals = calculateDocTotals({
    items,
    discountType,
    discountValue,
    deliveryFee,
    currency,
    exchangeRate,
  })
  const sym = getCurrencySymbol(currency)

  const filteredCatalog = useMemo(() => {
    const q = productSearch.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        normalizeCodeKey(p.code).includes(normalizeCodeKey(q)) ||
        (p.category || '').toLowerCase().includes(q)
    )
  }, [products, productSearch])

  const convertAmountCurrency = (amount: number, fromCurrency: Currency): number => {
    if (fromCurrency !== currency && exchangeRate > 0) {
      return currency === 'KHR'
        ? Math.round((amount * exchangeRate) / 100) * 100
        : Number((amount / exchangeRate).toFixed(2))
    }
    return amount
  }

  const convertProductPrice = (p: Product): number => convertAmountCurrency(p.unitPrice, p.currency)

  const findLinkedProduct = (item: InvoiceItem): Product | undefined => {
    if (item.productId) {
      const byId = products.find((p) => p.id === item.productId)
      if (byId) return byId
    }
    const key = normalizeCodeKey(item.code)
    if (key.length >= 2) {
      return products.find((p) => normalizeCodeKey(p.code) === key)
    }
    return undefined
  }

  const switchItemSaleMode = (idx: number, p: Product, mode: 'retail' | 'wholesale') => {
    if (mode === 'wholesale' && p.hasWholesale && (p.unitsPerCase ?? 0) > 1) {
      updateItem(idx, {
        productId: p.id,
        unit: p.wholesaleUnit || 'កេស',
        unitPrice: convertAmountCurrency(p.wholesalePrice ?? 0, p.currency),
        saleMode: 'wholesale',
        stockDeductionFactor: p.unitsPerCase || 10,
      })
    } else {
      updateItem(idx, {
        productId: p.id,
        unit: p.unit,
        unitPrice: convertAmountCurrency(p.unitPrice, p.currency),
        saleMode: 'retail',
        stockDeductionFactor: 1,
      })
    }
  }

  const handleSwitchCurrency = (nextCurrency: Currency) => {
    if (nextCurrency === currency) return
    setCurrency(nextCurrency)
    if (!isEditing && deliveryFee === business.defaultDeliveryFee && business.defaultDeliveryFee > 0) {
      setDeliveryFee(nextCurrency === business.defaultCurrency ? business.defaultDeliveryFee : 0)
    }
  }

  const handleSelectCustomer = (c: Customer) => {
    setCustomerId(c.id)
    setCustomerName(c.name)
    setCustomerPhone(c.phone)
    setCustomerAddress(c.address)
    setSaveNewCustomer(false)
    setShowCustomerPicker(false)
  }

  const updateItem = (index: number, patch: Partial<InvoiceItem>) => {
    setItems((prev) => prev.map((it, idx) => (idx === index ? { ...it, ...patch } : it)))
  }

  /** Apply a stock product onto a specific row OR append as a new row (identical result via Photo OR Code!) */
  const applyStockProduct = (
    p: Product,
    targetRowIdx: number | null = null,
    saleMode: 'retail' | 'wholesale' = 'retail'
  ) => {
    const useCase = saleMode === 'wholesale' && Boolean(p.hasWholesale && (p.unitsPerCase ?? 0) > 1)
    const convertedPrice = useCase
      ? convertAmountCurrency(p.wholesalePrice ?? 0, p.currency)
      : convertProductPrice(p)
    const chosenUnit = useCase ? p.wholesaleUnit || 'កេស' : p.unit
    const factor = useCase ? p.unitsPerCase || 10 : 1

    const filledPatch: Partial<InvoiceItem> = {
      productId: p.id,
      code: p.code,
      imageDataUrl: p.imageDataUrl,
      name: p.name,
      unit: chosenUnit,
      unitPrice: convertedPrice,
      saleMode: useCase ? 'wholesale' : 'retail',
      stockDeductionFactor: factor,
    }

    if (targetRowIdx !== null) {
      setItems((prev) =>
        prev.map((it, idx) =>
          idx === targetRowIdx
            ? { ...it, ...filledPatch, qty: it.qty > 0 ? it.qty : 1 }
            : it
        )
      )
      setPickerTargetRowIdx(null)
      setShowProductPicker(false)
      setActiveCodeRowIdx(null)
      onToast(`បានទាញយក [${p.code}] ${p.name}`)
      return
    }

    const newItem: InvoiceItem = {
      id: generateId('item'),
      productId: p.id,
      code: p.code,
      imageDataUrl: p.imageDataUrl,
      name: p.name,
      qty: 1,
      unit: chosenUnit,
      unitPrice: convertedPrice,
      saleMode: useCase ? 'wholesale' : 'retail',
      stockDeductionFactor: factor,
    }
    setItems((prev) => {
      if (prev.length === 1 && !prev[0].name.trim() && !prev[0].code.trim() && prev[0].unitPrice === 0) {
        return [newItem]
      }
      return [...prev, newItem]
    })
    onToast(`បានបន្ថែម [${p.code}] ${p.name}`)
  }

  /** Typing an Item Code automatically matches Stock and fills Photo + Name + Unit + Price! */
  const handleCodeInputChange = (idx: number, rawValue: string) => {
    const key = normalizeCodeKey(rawValue)
    const exactMatch =
      key.length >= 2
        ? products.find((p) => normalizeCodeKey(p.code) === key)
        : undefined

    if (exactMatch) {
      setItems((prev) =>
        prev.map((it, i) =>
          i === idx
            ? {
                ...it,
                productId: exactMatch.id,
                code: rawValue.toUpperCase(),
                imageDataUrl: exactMatch.imageDataUrl,
                name: exactMatch.name,
                unit: exactMatch.unit,
                unitPrice: convertProductPrice(exactMatch),
              }
            : it
        )
      )
      return
    }

    updateItem(idx, { code: rawValue, productId: undefined })
  }

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('item'),
        code: '',
        name: '',
        qty: 1,
        unit: '',
        unitPrice: 0,
      },
    ])
  }

  const removeItem = (index: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev))
  }

  const triggerItemPhotoUpload = (idx: number) => {
    uploadTargetIdxRef.current = idx
    itemFileInputRef.current?.click()
  }

  const handleItemPhotoSelected = async (file: File | undefined) => {
    const idx = uploadTargetIdxRef.current
    if (!file || idx === null) return
    try {
      const compressed = await compressImageFile(file, 300, 0.85)
      updateItem(idx, { imageDataUrl: compressed })
    } catch {
      onToast('មិនអាចបញ្ចូលរូបភាពទំនិញបានទេ')
    }
  }

  const openRowPicker = (idx: number, tab: 'photo' | 'code') => {
    setPickerTargetRowIdx(idx)
    setPickerTab(tab)
    setProductSearch('')
    setShowProductPicker(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validItems = items.filter((it) => it.name.trim().length > 0 || it.code.trim().length > 0)
    if (!customerName.trim()) {
      setErrorMsg('សូមបញ្ចូលឈ្មោះអតិថិជន')
      return
    }
    if (validItems.length === 0) {
      setErrorMsg('សូមបញ្ចូលទំនិញយ៉ាងតិច ១ មុខ')
      return
    }
    setErrorMsg('')

    const now = new Date().toISOString()
    const docToSave: InvoiceDoc = {
      id: initialDoc?.id ?? generateId(docType === 'quotation' ? 'qt' : 'inv'),
      type: docType,
      number: number.trim() || formatDocNumber(business.invoicePrefix, business.nextInvoiceNumber),
      date: date || todayIsoDate(),
      customerId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      currency,
      exchangeRate: exchangeRate > 0 ? exchangeRate : business.exchangeRate,
      items: validItems.map((it) => ({
        ...it,
        code: it.code.trim().toUpperCase(),
        name: it.name.trim() || it.code.trim().toUpperCase(),
        qty: Math.max(0, Number(it.qty) || 0),
        unit: it.unit.trim(),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      })),
      discountType,
      discountValue: Math.max(0, Number(discountValue) || 0),
      deliveryFee: Math.max(0, Number(deliveryFee) || 0),
      status,
      notes: notes.trim(),
      createdAt: initialDoc?.createdAt ?? now,
      updatedAt: now,
    }

    const existsCustomer = customers.some(
      (c) =>
        c.id === customerId ||
        (c.name.trim().toLowerCase() === docToSave.customerName.toLowerCase() &&
          c.phone.trim() === docToSave.customerPhone)
    )
    onSave(docToSave, saveNewCustomer && !existsCustomer)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--app-bg)]">
      <input
        ref={itemFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleItemPhotoSelected(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {/* Sticky Light Header */}
      <header className="border-b border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="text-center">
            <h2 className="text-[15.5px] font-bold text-slate-900">
              {isEditing
                ? docType === 'quotation'
                  ? 'កែសម្រួលសម្រង់តម្លៃ'
                  : 'កែសម្រួលវិក្កយបត្រ'
                : docType === 'quotation'
                  ? 'បង្កើតសម្រង់តម្លៃថ្មី'
                  : 'បង្កើតវិក្កយបត្រថ្មី'}
            </h2>
            <p className="font-sku text-[11px] font-semibold text-blue-600">{number}</p>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-[13px] font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            <span>រក្សាទុក</span>
          </button>
        </div>
      </header>

      {/* Form Content */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-2xl flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-36"
      >
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Number, Date & Currency */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h3 className="mb-3 text-[13px] font-bold text-slate-800">
            ១. ព័ត៌មានឯកសារ និងរូបិយប័ណ្ណ
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                {docType === 'quotation' ? 'លេខសម្រង់តម្លៃ' : 'លេខវិក្កយបត្រ'}
              </label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">កាលបរិច្ឆេទ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSwitchCurrency('KHR')}
              className={`rounded-xl border py-2.5 text-[13px] font-bold transition ${
                currency === 'KHR'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              ៛ ប្រាក់រៀល (KHR)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCurrency('USD')}
              className={`rounded-xl border py-2.5 text-[13px] font-bold transition ${
                currency === 'USD'
                  ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              $ ដុល្លារ (USD)
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[12px] ring-1 ring-slate-200/70">
            <span className="font-medium text-slate-600">អត្រាប្តូរប្រាក់ (1$ =)</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(Number(e.target.value) || 4100)}
                className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-[13px] font-semibold text-slate-900 outline-none focus:border-blue-600"
              />
              <span className="font-semibold text-slate-700">៛</span>
            </div>
          </div>
        </section>

        {/* Section 2: Customer */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-slate-800">២. ព័ត៌មានអតិថិជន</h3>
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCustomerPicker((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[12px] font-semibold text-blue-700 ring-1 ring-blue-200/80 hover:bg-blue-100"
              >
                <Users className="h-3.5 w-3.5" />
                <span>ជ្រើសពីបញ្ជី ({customers.length})</span>
              </button>
            )}
          </div>

          {showCustomerPicker && (
            <div className="mb-3 max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
              {customers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectCustomer(c)}
                  className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left shadow-2xs ring-1 ring-slate-200/60 transition hover:bg-blue-50"
                >
                  <div>
                    <div className="text-[13px] font-semibold text-slate-900">{c.name}</div>
                    <div className="text-[11.5px] text-slate-500">
                      {c.phone || 'គ្មានលេខទូរស័ព្ទ'}
                      {c.address ? ` • ${c.address}` : ''}
                    </div>
                  </div>
                  <UserCheck className="h-4 w-4 text-blue-600" />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                ឈ្មោះអតិថិជន *
              </label>
              <input
                type="text"
                placeholder="ឧ. អ្នកស្រី ចិន្តា ឬ ឈ្មោះហាង..."
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value)
                  setCustomerId(undefined)
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11.5px] font-medium text-slate-600">
                  <Phone className="h-3 w-3 text-blue-600" />
                  <span>លេខទូរស័ព្ទអតិថិជន</span>
                </label>
                <input
                  type="tel"
                  placeholder="012 778 899"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                  ទីតាំងអតិថិជន (ស្រេចចិត្ត)
                </label>
                <input
                  type="text"
                  placeholder="ភ្នំពេញ / ខេត្ត..."
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[14px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {!customerId && (
              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] text-slate-600">
                <input
                  type="checkbox"
                  checked={saveNewCustomer}
                  onChange={(e) => setSaveNewCustomer(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                <span>រក្សាទុកអតិថិជនថ្មីចូលក្នុងបញ្ជីអតិថិជនអូតូ</span>
              </label>
            )}
          </div>
        </section>

        {/* Section 3: Line Items (Dual Photo & Code Picker + Separate Photo & Code Fields) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-bold text-slate-800">
                ៣. បញ្ជីទំនិញ ({items.length} មុខ)
              </h3>
              <p className="text-[11px] text-slate-500">
                ជ្រើសតាម <strong>រូបភាព</strong> ឬ <strong>លេខកូដ</strong> — ទិន្នន័យលោតមកដូចគ្នា!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowImageScanner(true)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-bold text-white shadow-2xs transition hover:bg-blue-700"
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>ស្កេនរូបភាព</span>
              </button>

              {products.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerTargetRowIdx(null)
                      setPickerTab('photo')
                      setShowProductPicker((v) => !(v && pickerTab === 'photo' && pickerTargetRowIdx === null))
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[12px] font-semibold text-blue-700 ring-1 ring-blue-200/80 hover:bg-blue-100"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>ជ្រើសរូប</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPickerTargetRowIdx(null)
                      setPickerTab('code')
                      setShowProductPicker((v) => !(v && pickerTab === 'code' && pickerTargetRowIdx === null))
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[12px] font-semibold text-blue-700 ring-1 ring-blue-200/80 hover:bg-blue-100"
                  >
                    <Barcode className="h-3.5 w-3.5" />
                    <span>ជ្រើសកូដ</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Unified Stock Picker: Switch cleanly between Photo Gallery & Code List */}
          {showProductPicker && products.length > 0 && (
            <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-blue-900">
                  {pickerTargetRowIdx !== null
                    ? `ជ្រើសទំនិញសម្រាប់ជួរ #${pickerTargetRowIdx + 1} (រូបភាព ឬ លេខកូដ)`
                    : 'ជ្រើសទំនិញពីស្តុក (រូបភាព ឬ លេខកូដ លោតមកដូចគ្នា)'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowProductPicker(false)
                    setPickerTargetRowIdx(null)
                  }}
                  className="rounded-full p-1 text-slate-500 hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 2-Tab Switcher: By Photo vs By Code */}
              <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-blue-200/70">
                <button
                  type="button"
                  onClick={() => setPickerTab('photo')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-bold transition ${
                    pickerTab === 'photo'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-blue-700'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>ជ្រើសតាមរូបភាព</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('code')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-bold transition ${
                    pickerTab === 'code'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-blue-700'
                  }`}
                >
                  <Barcode className="h-3.5 w-3.5" />
                  <span>ជ្រើសតាមលេខកូដ</span>
                </button>
              </div>

              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="ស្វែងរកតាមលេខកូដ ឬឈ្មោះទំនិញ..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-[12.5px] text-slate-900 outline-none focus:border-blue-600"
                />
              </div>

              {pickerTab === 'photo' ? (
                /* Visual Photo Grid Picker */
                <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                  {filteredCatalog.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyStockProduct(p, pickerTargetRowIdx)}
                      className="group flex flex-col overflow-hidden rounded-xl bg-white p-1.5 text-left shadow-2xs ring-1 ring-slate-200/80 transition hover:ring-2 hover:ring-blue-600"
                    >
                      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-slate-50">
                        {p.imageDataUrl ? (
                          <img
                            src={p.imageDataUrl}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-7 w-7 text-slate-300" />
                        )}
                        <span className="font-sku absolute right-1 bottom-1 rounded bg-blue-700/90 px-1.5 py-[1px] text-[9px] font-bold text-white">
                          {p.code}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-900">
                        {p.name}
                      </div>
                      <div className="text-[10.5px] font-bold text-blue-600 tabular-nums">
                        {formatMoney(p.unitPrice, p.currency)}
                      </div>
                      {p.hasWholesale && (p.unitsPerCase ?? 0) > 1 && (
                        <div className="truncate text-[9.5px] font-semibold text-sky-700 tabular-nums">
                          {p.wholesaleUnit || 'កេស'}: {formatMoney(p.wholesalePrice ?? 0, p.currency)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                /* Item Code List Picker */
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {filteredCatalog.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyStockProduct(p, pickerTargetRowIdx)}
                      className="flex w-full items-center gap-2.5 rounded-xl bg-white p-2 text-left shadow-2xs ring-1 ring-slate-200/70 transition hover:ring-blue-500"
                    >
                      <span className="font-sku shrink-0 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11.5px] font-extrabold text-white">
                        {p.code}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-slate-900">
                          {p.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-semibold text-blue-600 tabular-nums">
                          <span>
                            រាយ: {formatMoney(p.unitPrice, p.currency)}
                            {p.unit ? `/${p.unit}` : ''}
                          </span>
                          {p.hasWholesale && (p.unitsPerCase ?? 0) > 1 && (
                            <span className="text-sky-700">
                              • {p.wholesaleUnit || 'កេស'} ({p.unitsPerCase}):{' '}
                              {formatMoney(p.wholesalePrice ?? 0, p.currency)}
                            </span>
                          )}
                          <span className="text-[10.5px] font-medium text-slate-500">
                            • ស្តុក:{' '}
                            {
                              formatStockBreakdown(
                                p.stockQty,
                                p.unit,
                                p.hasWholesale,
                                p.wholesaleUnit,
                                p.unitsPerCase
                              ).primary
                            }
                          </span>
                        </div>
                      </div>
                      {p.imageDataUrl && (
                        <img
                          src={p.imageDataUrl}
                          alt={p.name}
                          className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Line Items Cards */}
          <div className="space-y-3">
            {items.map((item, idx) => {
              const rowTotal = calculateItemAmount(item)
              const codeSuggestions =
                activeCodeRowIdx === idx && products.length > 0
                  ? products
                      .filter((p) => {
                        const q = item.code.trim().toLowerCase()
                        if (!q) return true
                        return (
                          p.code.toLowerCase().includes(q) ||
                          normalizeCodeKey(p.code).includes(normalizeCodeKey(q)) ||
                          p.name.toLowerCase().includes(q)
                        )
                      })
                      .slice(0, 6)
                  : []

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      ទំនិញ #{idx + 1}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-bold text-blue-700 tabular-nums">
                        {formatMoney(rowTotal, currency)}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label="លុបទំនិញ"
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Separate Photo Box (Left) & Separate Item Code Field (Right) */}
                  <div className="mb-2.5 grid grid-cols-12 gap-2.5">
                    {/* Dedicated Photo Slot */}
                    <div className="col-span-5 rounded-xl border border-slate-200 bg-white p-2">
                      <div className="mb-1 text-[10.5px] font-semibold text-slate-500">
                        រូបភាពទំនិញ
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              products.length > 0
                                ? openRowPicker(idx, 'photo')
                                : triggerItemPhotoUpload(idx)
                            }
                            className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition hover:border-blue-600 hover:text-blue-600"
                          >
                            {item.imageDataUrl ? (
                              <img
                                src={item.imageDataUrl}
                                alt={item.name || 'Item'}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-5 w-5" />
                            )}
                          </button>
                          {item.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => updateItem(idx, { imageDataUrl: undefined })}
                              aria-label="លុបរូបភាព"
                              className="absolute -top-1.5 -right-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col gap-1">
                          {products.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openRowPicker(idx, 'photo')}
                              className="flex items-center justify-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[10.5px] font-bold text-blue-700 hover:bg-blue-100"
                            >
                              <PackagePlus className="h-3 w-3" />
                              <span>ជ្រើសរូប</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => triggerItemPhotoUpload(idx)}
                            className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Camera className="h-3 w-3" />
                            <span>បញ្ចូលរូប</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Dedicated Item Code Slot (Auto-fills Photo + Name + Price!) */}
                    <div className="relative col-span-7 rounded-xl border border-slate-200 bg-white p-2">
                      <div className="mb-1 flex items-center justify-between">
                        <label className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-500">
                          <Barcode className="h-3 w-3 text-blue-600" />
                          <span>លេខកូដអីវ៉ាន់</span>
                        </label>
                        {products.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openRowPicker(idx, 'code')}
                            className="text-[10.5px] font-bold text-blue-600 hover:underline"
                          >
                            ជ្រើសកូដ
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        placeholder="វាយ ឬជ្រើសកូដ (ឧ. K 014)"
                        value={item.code}
                        onFocus={() => setActiveCodeRowIdx(idx)}
                        onBlur={() => setTimeout(() => setActiveCodeRowIdx(null), 180)}
                        onChange={(e) => handleCodeInputChange(idx, e.target.value)}
                        className="font-sku w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[13px] font-bold text-blue-700 uppercase placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
                      />

                      {/* Live Code Autocomplete Dropdown -> fills Photo + Code + Name + Price! */}
                      {codeSuggestions.length > 0 && (
                        <div className="absolute right-0 left-0 z-20 mt-1 max-h-44 overflow-y-auto rounded-xl border border-blue-200 bg-white p-1.5 shadow-xl">
                          {codeSuggestions.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                applyStockProduct(p, idx)
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-blue-50"
                            >
                              {p.imageDataUrl ? (
                                <img
                                  src={p.imageDataUrl}
                                  alt={p.name}
                                  className="h-7 w-7 shrink-0 rounded object-cover"
                                />
                              ) : (
                                <Package className="h-5 w-5 shrink-0 text-slate-300" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-sku rounded bg-blue-600 px-1.5 py-[1px] text-[10px] font-bold text-white">
                                    {p.code}
                                  </span>
                                  <span className="truncate text-[12px] font-semibold text-slate-900">
                                    {p.name}
                                  </span>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dedicated Product Name Field */}
                  <div className="mb-2.5">
                    <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                      ឈ្មោះទំនិញ *
                    </label>
                    <input
                      type="text"
                      placeholder="ឈ្មោះ និងបរិយាយទំនិញ..."
                      value={item.name}
                      onChange={(e) => updateItem(idx, { name: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13.5px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600"
                    />
                  </div>

                  {/* 1-Tap Retail vs Case/Wholesale Switcher when linked product supports both! */}
                  {(() => {
                    const linked = findLinkedProduct(item)
                    if (!linked || !linked.hasWholesale || (linked.unitsPerCase ?? 0) <= 1) {
                      return null
                    }
                    const isCaseSelected =
                      item.saleMode === 'wholesale' ||
                      (item.stockDeductionFactor ?? 1) > 1
                    const wUnit = linked.wholesaleUnit || 'កេស'
                    const perCase = linked.unitsPerCase || 10
                    const currentStock = formatStockBreakdown(
                      linked.stockQty,
                      linked.unit,
                      true,
                      wUnit,
                      perCase
                    )
                    const deductUnits = (Number(item.qty) || 0) * (isCaseSelected ? perCase : 1)
                    const afterStockQty = Math.max(0, linked.stockQty - deductUnits)
                    const afterStock = formatStockBreakdown(
                      afterStockQty,
                      linked.unit,
                      true,
                      wUnit,
                      perCase
                    )
                    return (
                      <div className="mb-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-2">
                        <div className="mb-1.5 flex items-center justify-between gap-1 text-[10.5px] font-bold text-blue-900">
                          <span className="flex items-center gap-1">
                            <Boxes className="h-3.5 w-3.5 text-blue-600" />
                            <span>ជ្រើសប្រភេទលក់៖</span>
                          </span>
                          <span className="text-[10px] font-semibold text-slate-600">
                            ស្តុកមាន: <strong className="text-blue-700">{currentStock.primary}</strong>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => switchItemSaleMode(idx, linked, 'retail')}
                            className={`rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-bold transition ${
                              !isCaseSelected
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-white text-slate-700 ring-1 ring-blue-200 hover:bg-blue-50'
                            }`}
                          >
                            <div>លក់រាយ ({linked.unit || 'រាយ'})</div>
                            <div
                              className={`text-[10.5px] tabular-nums ${
                                !isCaseSelected ? 'text-blue-100' : 'text-blue-700'
                              }`}
                            >
                              {formatMoney(convertAmountCurrency(linked.unitPrice, linked.currency), currency)}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => switchItemSaleMode(idx, linked, 'wholesale')}
                            className={`rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-bold transition ${
                              isCaseSelected
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-white text-slate-700 ring-1 ring-blue-200 hover:bg-blue-50'
                            }`}
                          >
                            <div>
                              លក់ជា{wUnit} ({perCase} {linked.unit || 'រាយ'})
                            </div>
                            <div
                              className={`text-[10.5px] tabular-nums ${
                                isCaseSelected ? 'text-blue-100' : 'text-blue-700'
                              }`}
                            >
                              {formatMoney(
                                convertAmountCurrency(linked.wholesalePrice ?? 0, linked.currency),
                                currency
                              )}
                            </div>
                          </button>
                        </div>

                        {!isEditing && docType === 'invoice' && deductUnits > 0 && (
                          <div className="mt-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[10.5px] text-slate-600 ring-1 ring-blue-200/70">
                            ក្រោយកាត់ស្តុកនៅសល់៖{' '}
                            <strong
                              className={
                                afterStockQty <= (linked.lowStockAlert ?? 5)
                                  ? 'text-rose-600'
                                  : 'text-emerald-700'
                              }
                            >
                              {afterStock.primary}
                            </strong>
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {/* Qty, Unit, Unit Price */}
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                        ចំនួន
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.qty || ''}
                        onChange={(e) =>
                          updateItem(idx, { qty: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="col-span-4">
                      <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                        ឯកតា
                      </label>
                      <input
                        type="text"
                        placeholder="កញ្ចប់ / ដប"
                        value={item.unit}
                        onChange={(e) => updateItem(idx, { unit: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13.5px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="col-span-5">
                      <label className="mb-1 block text-[10.5px] font-medium text-slate-500">
                        តម្លៃ ({sym})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.unitPrice || ''}
                        onChange={(e) =>
                          updateItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-right text-[13.5px] font-semibold text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {/* Quick Unit Chips */}
                  {business.quickUnits.length > 0 && (
                    <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
                      {business.quickUnits.slice(0, 7).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => updateItem(idx, { unit: item.unit === u ? '' : u })}
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                            item.unit === u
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
              )
            })}
          </div>

          <button
            type="button"
            onClick={addEmptyItem}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-400 bg-blue-50/60 py-3 text-[13.5px] font-semibold text-blue-700 transition hover:bg-blue-50"
          >
            <Plus className="h-4 w-4" />
            <span>បន្ថែមជួរទំនិញថ្មី</span>
          </button>
        </section>

        {/* Section 4: Discount, Delivery, Status & Notes */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h3 className="text-[13px] font-bold text-slate-800">
            ៤. បញ្ចុះតម្លៃ ថ្លៃដឹកជញ្ជូន និងកំណត់សម្គាល់
          </h3>

          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-7">
              <label className="mb-1 flex items-center gap-1 text-[11.5px] font-medium text-slate-600">
                <Percent className="h-3 w-3 text-blue-600" />
                <span>បញ្ចុះតម្លៃ (Discount)</span>
              </label>
              <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white">
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={discountValue || ''}
                  onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                  className="w-full bg-transparent px-3 py-2.5 text-[14px] text-slate-900 outline-none"
                />
                <div className="flex border-l border-slate-200">
                  <button
                    type="button"
                    onClick={() => setDiscountType('amount')}
                    className={`px-2.5 text-[12px] font-bold ${
                      discountType === 'amount'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {sym}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`px-2.5 text-[12px] font-bold ${
                      discountType === 'percent'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
            </div>

            <div className="col-span-5">
              <label className="mb-1 flex items-center gap-1 text-[11.5px] font-medium text-slate-600">
                <Truck className="h-3 w-3 text-blue-600" />
                <span>ថ្លៃដឹកជញ្ជូន ({sym})</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0"
                value={deliveryFee || ''}
                onChange={(e) => setDeliveryFee(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-[14px] font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          {docType === 'invoice' && (
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                ស្ថានភាពទូទាត់
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('unpaid')}
                  className={`rounded-xl border py-2 text-[13px] font-semibold ${
                    status === 'unpaid'
                      ? 'border-amber-500 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  មិនទាន់ទូទាត់ (Unpaid)
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('paid')}
                  className={`rounded-xl border py-2 text-[13px] font-semibold ${
                    status === 'paid'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  បានទូទាត់ (Paid)
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
              កំណត់សម្គាល់បន្ថែម
            </label>
            <textarea
              rows={2}
              placeholder="ឧ. ដឹកជូននៅម៉ោង ៤ ល្ងាច ឬ លេខគណនី ABA..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>
        </section>
      </form>

      {/* Sticky Bottom Summary Bar */}
      <div className="pb-safe fixed right-0 bottom-0 left-0 border-t border-slate-200 bg-white/95 px-4 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">សរុបរួម / Grand Total</div>
            <div className="text-[19px] font-extrabold text-blue-700 tabular-nums">
              {formatMoney(totals.grandTotal, currency)}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-[14px] font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
          >
            <Save className="h-4 w-4" />
            <span>រក្សាទុក និងមើល</span>
          </button>
        </div>
      </div>

      {/* Scan Product by Image straight into this Invoice */}
      {showImageScanner && (
        <ImageProductScannerModal
          mode="invoice"
          products={products}
          business={business}
          onClose={() => setShowImageScanner(false)}
          onSaveScannedToStock={onSaveScannedProduct}
          onPickForInvoice={(picked) => {
            let convertedPrice = picked.unitPrice
            if (picked.currency !== currency && exchangeRate > 0) {
              convertedPrice =
                currency === 'KHR'
                  ? Math.round((picked.unitPrice * exchangeRate) / 100) * 100
                  : Number((picked.unitPrice / exchangeRate).toFixed(2))
            }
            const newItem: InvoiceItem = {
              id: generateId('item'),
              productId: picked.productId,
              code: picked.code,
              imageDataUrl: picked.imageDataUrl,
              name: picked.name,
              qty: 1,
              unit: picked.unit,
              unitPrice: convertedPrice,
            }
            setItems((prev) => {
              if (
                prev.length === 1 &&
                !prev[0].name.trim() &&
                !prev[0].code.trim() &&
                prev[0].unitPrice === 0
              ) {
                return [newItem]
              }
              return [...prev, newItem]
            })
            onToast(`បានស្កេនបញ្ចូល [${picked.code || 'ITEM'}] ${picked.name}`)
          }}
          onToast={onToast}
        />
      )}
    </div>
  )
}
