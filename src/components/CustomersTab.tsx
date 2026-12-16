import React, { useMemo, useState } from 'react'
import {
  FilePlus2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import type { Customer, InvoiceDoc } from '../types/invoice'
import { calculateDocTotals, formatMoney, generateId } from '../utils/format'

interface CustomersTabProps {
  customers: Customer[]
  documents: InvoiceDoc[]
  onSaveCustomer: (customer: Customer) => void
  onDeleteCustomer: (id: string) => void
  onCreateInvoiceForCustomer: (customer: Customer) => void
}

export const CustomersTab: React.FC<CustomersTabProps> = ({
  customers,
  documents,
  onSaveCustomer,
  onDeleteCustomer,
  onCreateInvoiceForCustomer,
}) => {
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')

  const openCreateModal = () => {
    setEditing(null)
    setName('')
    setPhone('')
    setAddress('')
    setNote('')
    setIsModalOpen(true)
  }

  const openEditModal = (c: Customer) => {
    setEditing(c)
    setName(c.name)
    setPhone(c.phone)
    setAddress(c.address)
    setNote(c.note || '')
    setIsModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const customer: Customer = {
      id: editing?.id ?? generateId('cust'),
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    }
    onSaveCustomer(customer)
    setIsModalOpen(false)
  }

  const customerStats = useMemo(() => {
    const map = new Map<string, { count: number; khr: number; usd: number }>()
    for (const c of customers) {
      map.set(c.id, { count: 0, khr: 0, usd: 0 })
    }
    for (const d of documents) {
      if (d.type !== 'invoice') continue
      const match =
        (d.customerId && map.has(d.customerId) ? d.customerId : null) ??
        customers.find((c) => c.name.trim().toLowerCase() === d.customerName.trim().toLowerCase())?.id
      if (!match) continue
      const entry = map.get(match)!
      const { grandTotal } = calculateDocTotals(d)
      entry.count += 1
      if (d.currency === 'KHR') entry.khr += grandTotal
      else entry.usd += grandTotal
    }
    return map
  }, [customers, documents])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    )
  }, [customers, query])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-blue-600">សរុប {customers.length} អតិថិជន</p>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            អតិថិជន • Customers
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>បន្ថែមអតិថិជន</span>
        </button>
      </div>

      <div className="relative mb-5">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ស្វែងរកតាមឈ្មោះ លេខទូរស័ព្ទ ឬទីតាំងអតិថិជន..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-[13.5px] text-slate-900 placeholder-slate-400 shadow-2xs outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <UserRound className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="text-[14px] text-slate-600">មិនទាន់មានទិន្នន័យអតិថិជនទេ</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((c) => {
            const st = customerStats.get(c.id) ?? { count: 0, khr: 0, usd: 0 }
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[15.5px] font-bold text-slate-900">{c.name}</h3>

                    <div className="mt-1.5 space-y-1 text-[12.5px] text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-blue-600" />
                        {c.phone ? (
                          <a
                            href={`tel:${c.phone.replace(/\s+/g, '')}`}
                            className="font-semibold text-slate-800 underline-offset-2 hover:text-blue-600 hover:underline"
                          >
                            {c.phone}
                          </a>
                        ) : (
                          <span className="text-slate-400">គ្មានលេខទូរស័ព្ទ</span>
                        )}
                      </div>

                      {c.address && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span className="truncate">{c.address}</span>
                        </div>
                      )}
                    </div>

                    {c.note && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11.5px] text-slate-600 ring-1 ring-slate-200/70">
                        {c.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      aria-label="កែសម្រួលអតិថិជន"
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(c.id)}
                      aria-label="លុបអតិថិជន"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="text-[11.5px] text-slate-500">
                    <span>វិក្កយបត្រ: {st.count}</span>
                    {st.khr > 0 && (
                      <span className="ml-2 font-semibold text-slate-800">
                        {formatMoney(st.khr, 'KHR')}
                      </span>
                    )}
                    {st.usd > 0 && (
                      <span className="ml-2 font-semibold text-blue-600">
                        {formatMoney(st.usd, 'USD')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onCreateInvoiceForCustomer(c)}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-blue-700 ring-1 ring-blue-200/80 transition hover:bg-blue-100"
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

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900">
                {editing ? 'កែសម្រួលព័ត៌មានអតិថិជន' : 'បន្ថែមអតិថិជនថ្មី'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  ឈ្មោះអតិថិជន *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ឧ. អ្នកស្រី ចិន្តា ឬ ឈ្មោះហាង..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  លេខទូរស័ព្ទអតិថិជន (Customer Phone)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012 778 899"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  ទីតាំង / អាសយដ្ឋាន
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="សង្កាត់... ក្រុង/ខេត្ត..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-slate-600">
                  កំណត់សម្គាល់
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ឧ. អតិថិជនប្រចាំ ទូទាត់តាម ABA..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-600 py-3 text-[14px] font-semibold text-white transition hover:bg-blue-700"
            >
              រក្សាទុកអតិថិជន
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
