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

  // Modal form state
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
    <div className="mx-auto w-full max-w-[540px] px-4 pt-4 pb-32">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[12px] text-zinc-400">សរុប {customers.length} អតិថិជន</p>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            អតិថិជន • Customers
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-lg shadow-rose-950/60 transition hover:bg-rose-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>បន្ថែមអតិថិជន</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ស្វែងរកតាមឈ្មោះ លេខទូរស័ព្ទ ឬទីតាំងអតិថិជន..."
          className="w-full rounded-2xl border border-white/10 bg-[#141419] py-2.5 pr-4 pl-10 text-[13.5px] text-white placeholder-zinc-500 outline-none focus:border-rose-500"
        />
      </div>

      {/* Customer Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-[#121216] py-14 text-center">
          <UserRound className="mx-auto mb-3 h-10 w-10 text-zinc-500" />
          <p className="text-[14px] text-zinc-400">មិនទាន់មានទិន្នន័យអតិថិជនទេ</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const st = customerStats.get(c.id) ?? { count: 0, khr: 0, usd: 0 }
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-white/10 bg-[#141419] p-4 transition hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[16px] font-semibold text-white">{c.name}</h3>

                    <div className="mt-1 space-y-1 text-[12.5px] text-zinc-400">
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-rose-400" />
                        {c.phone ? (
                          <a
                            href={`tel:${c.phone.replace(/\s+/g, '')}`}
                            className="text-zinc-200 underline-offset-2 hover:underline"
                          >
                            {c.phone}
                          </a>
                        ) : (
                          <span>គ្មានលេខទូរស័ព្ទ</span>
                        )}
                      </div>

                      {c.address && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                          <span className="truncate">{c.address}</span>
                        </div>
                      )}
                    </div>

                    {c.note && (
                      <p className="mt-2 rounded-lg bg-white/5 px-2.5 py-1 text-[11.5px] text-zinc-400">
                        {c.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      aria-label="កែសម្រួលអតិថិជន"
                      className="rounded-xl bg-white/5 p-2 text-zinc-300 transition hover:bg-white/15 hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(c.id)}
                      aria-label="លុបអតិថិជន"
                      className="rounded-xl bg-white/5 p-2 text-zinc-400 transition hover:bg-rose-500/20 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Footer stats & quick create invoice */}
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                  <div className="text-[11.5px] text-zinc-400">
                    <span>វិក្កយបត្រ: {st.count}</span>
                    {st.khr > 0 && <span className="ml-2 text-zinc-200">{formatMoney(st.khr, 'KHR')}</span>}
                    {st.usd > 0 && <span className="ml-2 text-emerald-300">{formatMoney(st.usd, 'USD')}</span>}
                  </div>

                  <button
                    type="button"
                    onClick={() => onCreateInvoiceForCustomer(c)}
                    className="flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1.5 text-[12px] font-medium text-rose-200 transition hover:bg-rose-500/25"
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-3xl border border-white/15 bg-[#16161B] p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">
                {editing ? 'កែសម្រួលព័ត៌មានអតិថិជន' : 'បន្ថែមអតិថិជនថ្មី'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] text-zinc-400">ឈ្មោះអតិថិជន *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ឧ. អេងលន់ ឬ ហាង..."
                  className="w-full rounded-xl border border-white/10 bg-[#1F1F26] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] text-zinc-400">
                  លេខទូរស័ព្ទអតិថិជន (Customer Phone)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012 889 900"
                  className="w-full rounded-xl border border-white/10 bg-[#1F1F26] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] text-zinc-400">ទីតាំង / អាសយដ្ឋាន</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="សង្កាត់... ក្រុង..."
                  className="w-full rounded-xl border border-white/10 bg-[#1F1F26] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] text-zinc-400">កំណត់សម្គាល់</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ឧ. អតិថិជនបោះដុំប្រចាំ..."
                  className="w-full rounded-xl border border-white/10 bg-[#1F1F26] px-3.5 py-2 text-[13.5px] text-white outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-2xl bg-rose-600 py-3 text-[14px] font-semibold text-white transition hover:bg-rose-500"
            >
              រក្សាទុកអតិថិជន
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
