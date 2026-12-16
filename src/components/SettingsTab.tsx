import React, { useEffect, useRef, useState } from 'react'
import {
  Briefcase,
  Building2,
  Coins,
  Download,
  ImagePlus,
  MapPin,
  Phone,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { AppData, BusinessProfile, Currency } from '../types/invoice'
import { compressImageFile, exportBackupJson, parseBackupJson } from '../utils/storage'

interface SettingsTabProps {
  data: AppData
  onUpdateBusiness: (business: BusinessProfile) => void
  onRestoreData: (restored: AppData) => void
  onResetSample: () => void
  onToast: (message: string) => void
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  data,
  onUpdateBusiness,
  onRestoreData,
  onResetSample,
  onToast,
}) => {
  const [form, setForm] = useState<BusinessProfile>(data.business)
  const [newUnit, setNewUnit] = useState('')

  useEffect(() => {
    setForm(data.business)
  }, [data.business])
  const logoInputRef = useRef<HTMLInputElement>(null)
  const qrInputRef = useRef<HTMLInputElement>(null)
  const restoreInputRef = useRef<HTMLInputElement>(null)

  const updateField = <K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    onUpdateBusiness(form)
    onToast('បានរក្សាទុកការកំណត់អាជីវកម្មរួចរាល់!')
  }

  const handleImageUpload = async (
    file: File | undefined,
    field: 'logoDataUrl' | 'qrDataUrl'
  ) => {
    if (!file) return
    try {
      const compressed = await compressImageFile(file, 420)
      const next = { ...form, [field]: compressed }
      setForm(next)
      onUpdateBusiness(next)
      onToast(field === 'logoDataUrl' ? 'បានបញ្ចូលឡូហ្គោហាងរួចរាល់!' : 'បានបញ្ចូលរូប QR រួចរាល់!')
    } catch {
      onToast('មិនអាចអានឯកសាររូបភាពបានទេ')
    }
  }

  const handleAddUnit = () => {
    const clean = newUnit.trim()
    if (!clean) return
    if (!form.quickUnits.includes(clean)) {
      const next = { ...form, quickUnits: [...form.quickUnits, clean] }
      setForm(next)
      onUpdateBusiness(next)
    }
    setNewUnit('')
  }

  const handleRemoveUnit = (unit: string) => {
    const next = { ...form, quickUnits: form.quickUnits.filter((u) => u !== unit) }
    setForm(next)
    onUpdateBusiness(next)
  }

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseBackupJson(text)
      onRestoreData(parsed)
      setForm(parsed.business)
      onToast('បានស្តារទិន្នន័យពី Backup ដោយជោគជ័យ!')
    } catch (err) {
      onToast((err as Error)?.message || 'ឯកសារ Backup មិនត្រឹមត្រូវទេ')
    }
  }

  return (
    <div className="mx-auto w-full max-w-[540px] px-4 pt-4 pb-36">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[12px] text-zinc-400">កំណត់ព័ត៌មានហាង និងវិក្កយបត្រ</p>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            ការកំណត់ • Settings
          </h1>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-lg shadow-rose-950/60 transition hover:bg-rose-500 active:scale-95"
        >
          <Save className="h-4 w-4" />
          <span>រក្សាទុក</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Section 1: Core Business Info */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Building2 className="h-4 w-4 text-rose-400" />
            <span>ព័ត៌មានអាជីវកម្ម (Business Info)</span>
          </div>

          <div>
            <label className="mb-1 block text-[12px] text-zinc-400">
              ឈ្មោះអាជីវកម្ម / ហាង (Business Name) *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="ឧ. លក់បន្លែ ផ្សាបឹងកុក"
              className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[12px] text-zinc-400">
              <Briefcase className="h-3.5 w-3.5 text-rose-400" />
              <span>មុខងារ / ប្រភេទអាជីវកម្ម (Business Function)</span>
            </label>
            <input
              type="text"
              value={form.businessType}
              onChange={(e) => updateField('businessType', e.target.value)}
              placeholder="ឧ. បោះដុំ និងលក់រាយ បន្លែ សាច់ គ្រឿងសមុទ្រ / លក់គ្រឿងសំណង់..."
              className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[12px] text-zinc-400">
              <MapPin className="h-3.5 w-3.5 text-rose-400" />
              <span>ទីតាំង / អាសយដ្ឋាន (Location)</span>
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="សង្កាត់បឹងកុក ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម"
              className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3.5 py-2 text-[14px] text-white outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[12px] text-zinc-400">
                <Phone className="h-3.5 w-3.5 text-rose-400" />
                <span>លេខទូរស័ព្ទម្ចាស់អាជីវកម្ម (Owner Phone)</span>
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="012 345 678 / 096 789 012"
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] text-zinc-400">
                ឈ្មោះម្ចាស់អាជីវកម្ម (ស្រេចចិត្ត)
              </label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                placeholder="ឧ. លោក/អ្នកស្រី ..."
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Logo & Payment QR */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <QrCode className="h-4 w-4 text-rose-400" />
            <span>ឡូហ្គោហាង និង QR Code ទូទាត់ប្រាក់</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Logo upload */}
            <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#1B1B22] p-3 text-center">
              <div className="mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-white/5">
                {form.logoDataUrl ? (
                  <img src={form.logoDataUrl} alt="Logo" className="h-full w-full object-contain" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-zinc-500" />
                )}
              </div>
              <span className="text-[12px] font-medium text-zinc-200">ឡូហ្គោហាង</span>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'logoDataUrl')}
              />
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-[11.5px] text-white hover:bg-white/20"
                >
                  ជ្រើសរូប
                </button>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...form, logoDataUrl: '' }
                      setForm(next)
                      onUpdateBusiness(next)
                    }}
                    className="rounded-lg bg-rose-500/20 p-1 text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* KHQR upload */}
            <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#1B1B22] p-3 text-center">
              <div className="mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-white/5">
                {form.qrDataUrl ? (
                  <img src={form.qrDataUrl} alt="QR" className="h-full w-full object-contain" />
                ) : (
                  <QrCode className="h-6 w-6 text-zinc-500" />
                )}
              </div>
              <span className="text-[12px] font-medium text-zinc-200">KHQR / ABA QR</span>
              <input
                ref={qrInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'qrDataUrl')}
              />
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-[11.5px] text-white hover:bg-white/20"
                >
                  ជ្រើសរូប
                </button>
                {form.qrDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...form, qrDataUrl: '' }
                      setForm(next)
                      onUpdateBusiness(next)
                    }}
                    className="rounded-lg bg-rose-500/20 p-1 text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {form.qrDataUrl && (
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">
                អក្សរក្រោម QR Code (ឧ. ABA: 000 123 456)
              </label>
              <input
                type="text"
                value={form.qrLabel}
                onChange={(e) => updateField('qrLabel', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[13px] text-white outline-none focus:border-rose-500"
              />
            </div>
          )}
        </section>

        {/* Section 3: Currency, Numbering & Footer */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Coins className="h-4 w-4 text-rose-400" />
            <span>រូបិយប័ណ្ណ លេខវិក្កយបត្រ និងបាតទំព័រ</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['KHR', 'USD'] as Currency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => updateField('defaultCurrency', cur)}
                className={`rounded-xl border py-2.5 text-[13px] font-semibold transition ${
                  form.defaultCurrency === cur
                    ? 'border-rose-500 bg-rose-600/20 text-rose-200'
                    : 'border-white/10 bg-[#1C1C23] text-zinc-400'
                }`}
              >
                {cur === 'KHR' ? '៛ ប្រាក់រៀល (KHR)' : '$ ដុល្លារ (USD)'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">
                អត្រាប្តូរប្រាក់ (1$ = ៛)
              </label>
              <input
                type="number"
                value={form.exchangeRate}
                onChange={(e) => updateField('exchangeRate', Number(e.target.value) || 4100)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">
                ថ្លៃដឹកជញ្ជូនលំនាំដើម
              </label>
              <input
                type="number"
                value={form.defaultDeliveryFee}
                onChange={(e) => updateField('defaultDeliveryFee', Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">បុព្វបទវិក្កយបត្រ</label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => updateField('invoicePrefix', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">លេខបន្ទាប់ (Next #)</label>
              <input
                type="number"
                min={1}
                value={form.nextInvoiceNumber}
                onChange={(e) => updateField('nextInvoiceNumber', Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[14px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">ពាក្យអរគុណ (English)</label>
              <input
                type="text"
                value={form.footerEn}
                onChange={(e) => updateField('footerEn', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[13px] text-white outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] text-zinc-400">ពាក្យអរគុណ (ភាសាខ្មែរ)</label>
              <input
                type="text"
                value={form.footerKm}
                onChange={(e) => updateField('footerKm', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[13px] text-white outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Quick Units Manager */}
          <div className="pt-1">
            <label className="mb-1.5 block text-[11.5px] text-zinc-400">
              ឯកតាទំនិញរហ័ស (Quick Units)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {form.quickUnits.map((u) => (
                <span
                  key={u}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[12px] text-zinc-200"
                >
                  {u}
                  <button
                    type="button"
                    onClick={() => handleRemoveUnit(u)}
                    className="text-zinc-500 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddUnit()
                  }
                }}
                placeholder="បន្ថែមឯកតាថ្មី (ឧ. ឡូ ឬ ដុំ)"
                className="flex-1 rounded-xl border border-white/10 bg-[#1C1C23] px-3 py-2 text-[13px] text-white outline-none focus:border-rose-500"
              />
              <button
                type="button"
                onClick={handleAddUnit}
                className="flex items-center gap-1 rounded-xl bg-white/10 px-3.5 text-[13px] font-medium text-white hover:bg-white/20"
              >
                <Plus className="h-4 w-4" />
                <span>បន្ថែម</span>
              </button>
            </div>
          </div>
        </section>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-[14.5px] font-semibold text-white shadow-lg shadow-rose-950/50 transition hover:bg-rose-500 active:scale-[0.99]"
        >
          <Save className="h-4 w-4" />
          <span>រក្សាទុកការកំណត់ទាំងអស់</span>
        </button>

        {/* Section 4: Offline Backup & Restore */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141419] p-4">
          <div>
            <h3 className="text-[14px] font-semibold text-white">
              បម្រុងទុក និងស្តារទិន្នន័យ (Offline Backup)
            </h3>
            <p className="mt-0.5 text-[12px] text-zinc-400">
              ទិន្នន័យត្រូវបានរក្សាទុកលើឧបករណ៍ផ្ទាល់។ អ្នកអាច Export ទុកជាឯកសារ JSON ដើម្បីការពារបាត់បង់។
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                exportBackupJson(data)
                onToast('បានទាញយកឯកសារ Backup JSON រួចរាល់!')
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-[13px] font-medium text-white transition hover:bg-white/10"
            >
              <Download className="h-4 w-4 text-emerald-400" />
              <span>Export Backup</span>
            </button>

            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-[13px] font-medium text-white transition hover:bg-white/10"
            >
              <Upload className="h-4 w-4 text-sky-400" />
              <span>Import Backup</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportJson(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('តើអ្នកចង់កំណត់ទិន្នន័យឡើងវិញទៅជាគំរូដើមមែនទេ?')) {
                onResetSample()
              }
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2.5 text-[12.5px] font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>កំណត់ឡើងវិញទៅជាទិន្នន័យគំរូដើម (Reset Sample)</span>
          </button>
        </section>
      </form>
    </div>
  )
}
