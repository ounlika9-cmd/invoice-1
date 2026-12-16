import React, { useMemo, useState } from 'react'
import {
  ChevronLeft,
  Percent,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  Users,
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
} from '../types/invoice'
import {
  calculateDocTotals,
  calculateItemAmount,
  formatDocNumber,
  formatMoney,
  generateId,
  getCurrencySymbol,
  todayIsoDate,
} from '../utils/format'

interface DocumentEditorModalProps {
  mode: 'create' | 'edit'
  docType: DocType
  initialDoc?: InvoiceDoc
  presetCustomer?: Customer
  business: BusinessProfile
  customers: Customer[]
  allDocuments: InvoiceDoc[]
  onClose: () => void
  onSave: (doc: InvoiceDoc, saveNewCustomer: boolean) => void
}

interface ItemSuggestion {
  name: string
  unit: string
  unitPrice: number
  currency: Currency
}

export const DocumentEditorModal: React.FC<DocumentEditorModalProps> = ({
  mode,
  docType,
  initialDoc,
  presetCustomer,
  business,
  customers,
  allDocuments,
  onClose,
  onSave,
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
    initialDoc?.currency ?? business.defaultCurrency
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

  const [items, setItems] = useState<InvoiceItem[]>(
    initialDoc?.items?.length
      ? initialDoc.items
      : [{ id: generateId('item'), name: '', qty: 1, unit: business.quickUnits[0] ?? '', unitPrice: 0 }]
  )
  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null)

  const [discountType, setDiscountType] = useState<DiscountType>(
    initialDoc?.discountType ?? 'amount'
  )
  const [discountValue, setDiscountValue] = useState<number>(initialDoc?.discountValue ?? 0)
  const [deliveryFee, setDeliveryFee] = useState<number>(
    initialDoc?.deliveryFee ?? (docType === 'invoice' ? business.defaultDeliveryFee : 0)
  )
  const [status, setStatus] = useState<DocStatus>(initialDoc?.status ?? 'unpaid')
  const [notes, setNotes] = useState<string>(initialDoc?.notes ?? '')
  const [errorMsg, setErrorMsg] = useState<string>('')

  // Build unique historical item suggestions for fast re-entry
  const itemSuggestions = useMemo<ItemSuggestion[]>(() => {
    const map = new Map<string, ItemSuggestion>()
    for (const d of allDocuments) {
      for (const it of d.items) {
        const key = it.name.trim().toLowerCase()
        if (key && !map.has(key)) {
          map.set(key, {
            name: it.name.trim(),
            unit: it.unit,
            unitPrice: it.unitPrice,
            currency: d.currency,
          })
        }
      }
    }
    return Array.from(map.values())
  }, [allDocuments])

  const totals = calculateDocTotals({
    items,
    discountType,
    discountValue,
    deliveryFee,
    currency,
    exchangeRate,
  })

  const sym = getCurrencySymbol(currency)

  const handleSwitchCurrency = (nextCurrency: Currency) => {
    if (nextCurrency === currency) return
    setCurrency(nextCurrency)
    if (!isEditing && deliveryFee === business.defaultDeliveryFee && business.defaultDeliveryFee > 0) {
      if (nextCurrency === business.defaultCurrency) {
        setDeliveryFee(business.defaultDeliveryFee)
      } else {
        setDeliveryFee(0)
      }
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

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId('item'), name: '', qty: 1, unit: '', unitPrice: 0 },
    ])
  }

  const removeItem = (index: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev))
  }

  const applySuggestion = (index: number, s: ItemSuggestion) => {
    let price = s.unitPrice
    if (s.currency !== currency && exchangeRate > 0) {
      price =
        currency === 'KHR'
          ? Math.round((s.unitPrice * exchangeRate) / 100) * 100
          : Number((s.unitPrice / exchangeRate).toFixed(2))
    }
    updateItem(index, { name: s.name, unit: s.unit, unitPrice: price })
    setActiveItemIndex(null)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validItems = items.filter((it) => it.name.trim().length > 0)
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
        name: it.name.trim(),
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
    <div className="fixed inset-0 z-50 flex flex-col bg-[#09090B]">
      {/* Sticky Editor Header */}
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0F0F13]/95 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={onClose}
          className="glass-btn flex h-10 w-10 items-center justify-center rounded-full text-white"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="text-center">
          <h2 className="text-[16px] font-semibold text-white">
            {isEditing
              ? docType === 'quotation'
                ? 'កែសម្រួលសម្រង់តម្លៃ'
                : 'កែសម្រួលវិក្កយបត្រ'
              : docType === 'quotation'
                ? 'បង្កើតសម្រង់តម្លៃថ្មី'
                : 'បង្កើតវិក្កយបត្រថ្មី'}
          </h2>
          <p className="text-[11px] text-zinc-400">{number}</p>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          className="flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-[13px] font-semibold text-white shadow-lg shadow-rose-900/40 transition hover:bg-rose-500 active:scale-95"
        >
          <Save className="h-4 w-4" />
          <span>រក្សាទុក</span>
        </button>
      </header>

      {/* Scrollable Form Body */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-[560px] flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-36"
      >
        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-[13px] text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Document Number, Date & Currency */}
        <section className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <h3 className="mb-3 text-[13px] font-semibold text-zinc-300">
            ព័ត៌មានឯកសារ និងរូបិយប័ណ្ណ
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">
                {docType === 'quotation' ? 'លេខសម្រង់តម្លៃ' : 'លេខវិក្កយបត្រ (Invoice No)'}
              </label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-[14px] font-medium text-white outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">កាលបរិច្ឆេទ (Date)</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSwitchCurrency('KHR')}
              className={`rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition ${
                currency === 'KHR'
                  ? 'border-rose-500 bg-rose-600/20 text-rose-200'
                  : 'border-white/10 bg-[#1C1C22] text-zinc-400'
              }`}
            >
              ៛ ប្រាក់រៀល (KHR)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCurrency('USD')}
              className={`rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition ${
                currency === 'USD'
                  ? 'border-emerald-500 bg-emerald-600/20 text-emerald-200'
                  : 'border-white/10 bg-[#1C1C22] text-zinc-400'
              }`}
            >
              $ ដុល្លារ (USD)
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-[12px]">
            <span className="text-zinc-400">អត្រាប្តូរប្រាក់ (1$ =)</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(Number(e.target.value) || 4100)}
                className="w-24 rounded-lg border border-white/10 bg-[#1C1C22] px-2 py-1 text-right text-[13px] font-medium text-white outline-none focus:border-rose-500"
              />
              <span className="text-zinc-300">៛</span>
            </div>
          </div>
        </section>

        {/* Section 2: Customer Information */}
        <section className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-zinc-300">
              ព័ត៌មានអតិថិជន (Customer)
            </h3>
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCustomerPicker((v) => !v)}
                className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-rose-200 transition hover:bg-white/15"
              >
                <Users className="h-3.5 w-3.5" />
                <span>ជ្រើសរើសអតិថិជន ({customers.length})</span>
              </button>
            )}
          </div>

          {showCustomerPicker && (
            <div className="mb-3 max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-[#1B1B21] p-2">
              {customers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectCustomer(c)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition hover:bg-white/10"
                >
                  <div>
                    <div className="text-[13px] font-semibold text-white">{c.name}</div>
                    <div className="text-[11.5px] text-zinc-400">
                      {c.phone || 'គ្មានលេខទូរស័ព្ទ'}
                      {c.address ? ` • ${c.address}` : ''}
                    </div>
                  </div>
                  <UserCheck className="h-4 w-4 text-rose-400" />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">
                ឈ្មោះអតិថិជន (Customer Name) *
              </label>
              <input
                type="text"
                placeholder="ឧ. អេងលន់ ឬ ហាង..."
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value)
                  setCustomerId(undefined)
                }}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-[14px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11.5px] text-zinc-400">
                  <Phone className="h-3 w-3" />
                  <span>លេខទូរស័ព្ទអតិថិជន (Phone)</span>
                </label>
                <input
                  type="tel"
                  placeholder="012 888 999"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-[14px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] text-zinc-400">
                  ទីតាំងអតិថិជន (ស្រេចចិត្ត)
                </label>
                <input
                  type="text"
                  placeholder="ភ្នំពេញ / កំពង់ចាម..."
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-[14px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
                />
              </div>
            </div>

            {!customerId && (
              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={saveNewCustomer}
                  onChange={(e) => setSaveNewCustomer(e.target.checked)}
                  className="h-4 w-4 accent-rose-500"
                />
                <span>រក្សាទុកអតិថិជននេះចូលបញ្ជីអតិថិជនដោយស្វ័យប្រវត្តិ</span>
              </label>
            )}
          </div>
        </section>

        {/* Section 3: Line Items */}
        <section className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-zinc-300">
              បញ្ជីទំនិញ ({items.length} មុខ)
            </h3>
            <span className="text-[12px] text-zinc-400">
              សរុប: {formatMoney(totals.subtotal, currency)}
            </span>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => {
              const rowTotal = calculateItemAmount(item)
              const filteredSuggestions =
                activeItemIndex === idx
                  ? itemSuggestions
                      .filter((s) =>
                        !item.name.trim()
                          ? true
                          : s.name.toLowerCase().includes(item.name.trim().toLowerCase())
                      )
                      .slice(0, 5)
                  : []

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-[#1B1B21] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                      ទំនិញ #{idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-rose-300 tabular-nums">
                        {formatMoney(rowTotal, currency)}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label="លុបទំនិញ"
                          className="rounded-lg p-1 text-zinc-400 transition hover:bg-rose-500/20 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Item Name */}
                  <div className="relative mb-2">
                    <input
                      type="text"
                      placeholder="ឈ្មោះ និងបរិយាយទំនិញ (ឧ. សាច់ជ្រូកបីជាន់)"
                      value={item.name}
                      onFocus={() => setActiveItemIndex(idx)}
                      onBlur={() => setTimeout(() => setActiveItemIndex(null), 160)}
                      onChange={(e) => updateItem(idx, { name: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-[#121216] px-3 py-2 text-[14px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
                    />

                    {/* Quick historical item autocomplete */}
                    {filteredSuggestions.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {filteredSuggestions.map((s) => (
                          <button
                            key={s.name}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              applySuggestion(idx, s)
                            }}
                            className="flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11.5px] text-rose-200 hover:bg-rose-500/20"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>{s.name}</span>
                            <span className="text-zinc-400">
                              ({formatMoney(s.unitPrice, s.currency)})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Qty, Unit, Unit Price */}
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <label className="mb-1 block text-[10.5px] text-zinc-400">ចំនួន (Qty)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.qty || ''}
                        onChange={(e) =>
                          updateItem(idx, { qty: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-2 text-[13.5px] text-white outline-none focus:border-rose-500"
                      />
                    </div>

                    <div className="col-span-4">
                      <label className="mb-1 block text-[10.5px] text-zinc-400">ឯកតា (Unit)</label>
                      <input
                        type="text"
                        placeholder="គីឡូក្រាម"
                        value={item.unit}
                        onChange={(e) => updateItem(idx, { unit: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-2 text-[13.5px] text-white placeholder-zinc-600 outline-none focus:border-rose-500"
                      />
                    </div>

                    <div className="col-span-5">
                      <label className="mb-1 block text-[10.5px] text-zinc-400">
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
                        className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-2 text-right text-[13.5px] font-medium text-white outline-none focus:border-rose-500"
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
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] transition ${
                            item.unit === u
                              ? 'bg-rose-600 text-white'
                              : 'bg-white/5 text-zinc-400 hover:bg-white/10'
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
            onClick={addItem}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-white/5 py-3 text-[13.5px] font-medium text-white transition hover:border-rose-400/50 hover:bg-rose-500/10"
          >
            <Plus className="h-4 w-4" />
            <span>បន្ថែមទំនិញថ្មី (Add Item)</span>
          </button>
        </section>

        {/* Section 4: Discount, Delivery Fee, Status & Notes */}
        <section className="rounded-2xl border border-white/10 bg-[#141418] p-4 space-y-3">
          <h3 className="text-[13px] font-semibold text-zinc-300">
            បញ្ចុះតម្លៃ ថ្លៃដឹកជញ្ជូន និងកំណត់សម្គាល់
          </h3>

          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-7">
              <label className="mb-1 flex items-center gap-1 text-[11.5px] text-zinc-400">
                <Percent className="h-3 w-3" />
                <span>បញ្ចុះតម្លៃ (Discount)</span>
              </label>
              <div className="flex overflow-hidden rounded-xl border border-white/10 bg-[#1C1C22]">
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={discountValue || ''}
                  onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                  className="w-full bg-transparent px-3 py-2.5 text-[14px] text-white outline-none"
                />
                <div className="flex border-l border-white/10">
                  <button
                    type="button"
                    onClick={() => setDiscountType('amount')}
                    className={`px-2.5 text-[12px] font-semibold ${
                      discountType === 'amount'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {sym}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`px-2.5 text-[12px] font-semibold ${
                      discountType === 'percent'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
            </div>

            <div className="col-span-5">
              <label className="mb-1 flex items-center gap-1 text-[11.5px] text-zinc-400">
                <Truck className="h-3 w-3" />
                <span>ថ្លៃដឹកជញ្ជូន ({sym})</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0"
                value={deliveryFee || ''}
                onChange={(e) => setDeliveryFee(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2.5 text-right text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {docType === 'invoice' && (
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">ស្ថានភាពទូទាត់</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('unpaid')}
                  className={`rounded-xl border py-2 text-[13px] font-medium ${
                    status === 'unpaid'
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-[#1C1C22] text-zinc-400'
                  }`}
                >
                  មិនទាន់ទូទាត់ (Unpaid)
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('paid')}
                  className={`rounded-xl border py-2 text-[13px] font-medium ${
                    status === 'paid'
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-[#1C1C22] text-zinc-400'
                  }`}
                >
                  បានទូទាត់ (Paid)
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11.5px] text-zinc-400">
              កំណត់សម្គាល់ (ស្រេចចិត្ត)
            </label>
            <textarea
              rows={2}
              placeholder="ឧ. ដឹកជូននៅម៉ោង ៤ ល្ងាច ឬ ទូទាត់តាម ABA..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#1C1C22] px-3 py-2 text-[13.5px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
            />
          </div>
        </section>
      </form>

      {/* Sticky Bottom Grand Total & Save CTA */}
      <div className="pb-safe fixed right-0 bottom-0 left-0 border-t border-white/10 bg-[#111115]/95 px-4 pt-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-zinc-400">សរុបរួម / Grand Total</div>
            <div className="text-[20px] font-bold text-white tabular-nums">
              {formatMoney(totals.grandTotal, currency)}
            </div>
            <div className="text-[11px] text-zinc-400 tabular-nums">
              ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-[14px] font-semibold text-white shadow-lg shadow-rose-900/40 transition hover:bg-rose-500 active:scale-95"
          >
            <Save className="h-4 w-4" />
            <span>រក្សាទុក និងមើល</span>
          </button>
        </div>
      </div>
    </div>
  )
}
