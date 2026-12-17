import React, { useEffect, useRef, useState } from 'react'
import {
  Briefcase,
  Building2,
  Check,
  Coins,
  Download,
  ImagePlus,
  LayoutTemplate,
  MapPin,
  Palette,
  Phone,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  formatLicenseDate,
  getOrCreateDeviceId,
  getPlanLabelKm,
  getShortDeviceId,
  type CachedLicense,
} from '../lib/licenseService'
import {
  APP_THEMES,
  INVOICE_LAYOUTS,
  PAPER_SIZES,
  TEMPLATE_THEMES,
  type AppData,
  type AppThemeId,
  type BusinessProfile,
  type Currency,
  type PaperSize,
  type TemplateConfig,
  type TemplateThemeId,
} from '../types/invoice'
import { compressImageFile, exportBackupJson, parseBackupJson } from '../utils/storage'
import { TemplateLayoutPicker } from './TemplateLayoutPicker'

interface SettingsTabProps {
  data: AppData
  onChangeAppTheme: (themeId: AppThemeId) => void
  onUpdateBusiness: (business: BusinessProfile) => void
  onUpdateTemplate: (template: TemplateConfig) => void
  onRestoreData: (restored: AppData) => void
  onResetSample: () => void
  onToast: (message: string) => void
  license: CachedLicense | null
  isLicenseBackendConfigured: boolean
  onOpenAdmin: () => void
}

const APP_THEME_ORDER: AppThemeId[] = ['blue', 'red', 'pink', 'sky', 'emerald', 'purple']

export const SettingsTab: React.FC<SettingsTabProps> = ({
  data,
  onChangeAppTheme,
  onUpdateBusiness,
  onUpdateTemplate,
  onRestoreData,
  onResetSample,
  onToast,
  license,
  isLicenseBackendConfigured,
  onOpenAdmin,
}) => {
  const [form, setForm] = useState<BusinessProfile>(data.business)
  const [newUnit, setNewUnit] = useState('')
  const logoInputRef = useRef<HTMLInputElement>(null)
  const qrInputRef = useRef<HTMLInputElement>(null)
  const restoreInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setForm(data.business)
  }, [data.business])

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
    <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 md:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-blue-600">កំណត់ព័ត៌មានហាង ក្រដាសព្រីន និង Backup</p>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            ការកំណត់ • Settings
          </h1>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Save className="h-4 w-4" />
          <span>រក្សាទុក</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Section 0: App Theme Color Picker (6 Themes) */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div>
            <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
              <Palette className="h-4 w-4 text-blue-600" />
              <span>ជ្រើសពណ៌កម្មវិធី (App Color Theme — ៦ ជម្រើស)</span>
            </div>
            <p className="mt-0.5 text-[12px] text-slate-500">
              ប្តូរពណ៌កម្មវិធីទាំងមូល និងពណ៌វិក្កយបត្រភ្លាមៗតាមចំណូលចិត្តហាងរបស់អ្នក។
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {APP_THEME_ORDER.map((id) => {
              const t = APP_THEMES[id]
              const active = data.appThemeId === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeAppTheme(id)}
                  className={`relative flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 shadow-xs"
                    style={{
                      background: `linear-gradient(135deg, ${t.primaryHex} 55%, #ffffff 55%)`,
                    }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-bold text-slate-900">{t.nameKm}</div>
                    <div className="truncate text-[10.5px] text-slate-500">{t.nameEn}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Section 1: Business Profile */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
            <Building2 className="h-4 w-4 text-blue-600" />
            <span>ព័ត៌មានអាជីវកម្ម (Business Profile)</span>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-slate-600">
              ឈ្មោះអាជីវកម្ម / ហាង *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="ឧ. ហាង សុវណ្ណា ម៉ាត"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
              <Briefcase className="h-3.5 w-3.5 text-blue-600" />
              <span>មុខងារ / ប្រភេទអាជីវកម្ម (Business Function)</span>
            </label>
            <input
              type="text"
              value={form.businessType}
              onChange={(e) => updateField('businessType', e.target.value)}
              placeholder="ឧ. លក់ដុំ និងលក់រាយ ទំនិញប្រើប្រាស់ គ្រឿងសំណង់ ឬគ្រឿងសម្អាង..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              <span>ទីតាំង / អាសយដ្ឋាន (Location)</span>
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="ផ្ទះលេខ... ផ្លូវ... សង្កាត់... ខណ្ឌ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
                <Phone className="h-3.5 w-3.5 text-blue-600" />
                <span>លេខទូរស័ព្ទម្ចាស់អាជីវកម្ម (Owner Phone)</span>
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="012 556 778 / 096 889 900"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-medium text-slate-600">
                ឈ្មោះម្ចាស់អាជីវកម្ម (ស្រេចចិត្ត)
              </label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                placeholder="ឧ. លោក/អ្នកស្រី..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Invoice Templates, Color & Portrait Paper Settings */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div>
            <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
              <LayoutTemplate className="h-4 w-4 text-blue-600" />
              <span>ជ្រើសទម្រង់វិក្កយបត្រ (5 Templates)</span>
            </div>
            <p className="mt-0.5 text-[12px] text-slate-500">
              ជ្រើសរើសទម្រង់វិក្កយបត្រលំនាំដើមសម្រាប់អាជីវកម្មរបស់អ្នក (អាចប្តូរពេលមើលវិក្កយបត្របានដែរ)។
            </p>
          </div>

          <TemplateLayoutPicker
            selectedLayout={data.template.layoutId}
            themeId={data.template.themeId}
            onSelect={(layoutId) => {
              onUpdateTemplate({ ...data.template, layoutId })
              onToast(`បានជ្រើសទម្រង់ «${INVOICE_LAYOUTS[layoutId].nameKm}»`)
            }}
          />

          <div>
            <div className="mb-2 text-[12px] font-semibold text-slate-700">ពណ៌វិក្កយបត្រ</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(TEMPLATE_THEMES) as TemplateThemeId[]).map((id) => {
                const t = TEMPLATE_THEMES[id]
                const active = data.template.themeId === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onUpdateTemplate({ ...data.template, themeId: id })
                      onToast(`បានប្តូរពណ៌វិក្កយបត្រទៅ «${t.nameKm}»`)
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] font-medium transition ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/80"
                      style={{ backgroundColor: t.primary }}
                    />
                    <span className="truncate">{t.nameKm}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center gap-2 text-[13.5px] font-bold text-slate-900">
              <Printer className="h-4 w-4 text-blue-600" />
              <span>ទំហំក្រដាសព្រីន (Portrait — ក្រដាសបញ្ឈរ)</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(['A4', 'A5', '80mm'] as PaperSize[]).map((size) => {
                const cfg = PAPER_SIZES[size]
                const active = data.template.paperSize === size
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      onUpdateTemplate({ ...data.template, paperSize: size })
                      onToast(`បានកំណត់ជា ${cfg.labelKm}`)
                    }}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-[13.5px] font-bold">{cfg.labelKm}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{cfg.dims}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Section 3: Logo & Payment QR */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
            <QrCode className="h-4 w-4 text-blue-600" />
            <span>ឡូហ្គោហាង និង QR Code ទូទាត់ប្រាក់</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                {form.logoDataUrl ? (
                  <img src={form.logoDataUrl} alt="Logo" className="h-full w-full object-contain" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-slate-400" />
                )}
              </div>
              <span className="text-[12px] font-semibold text-slate-700">ឡូហ្គោហាង</span>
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
                  className="rounded-lg bg-blue-600 px-3 py-1 text-[11.5px] font-semibold text-white"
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
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                {form.qrDataUrl ? (
                  <img src={form.qrDataUrl} alt="QR" className="h-full w-full object-contain" />
                ) : (
                  <QrCode className="h-6 w-6 text-slate-400" />
                )}
              </div>
              <span className="text-[12px] font-semibold text-slate-700">KHQR / ABA QR</span>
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
                  className="rounded-lg bg-blue-600 px-3 py-1 text-[11.5px] font-semibold text-white"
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
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {form.qrDataUrl && (
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                អក្សរក្រោម QR Code (ឧ. ABA: 000 123 456)
              </label>
              <input
                type="text"
                value={form.qrLabel}
                onChange={(e) => updateField('qrLabel', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          )}
        </section>

        {/* Section 4: Currency, Codes & Footer */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
            <Coins className="h-4 w-4 text-blue-600" />
            <span>រូបិយប័ណ្ណ លេខកូដវិក្កយបត្រ-អីវ៉ាន់ និងឯកតា</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['KHR', 'USD'] as Currency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => updateField('defaultCurrency', cur)}
                className={`rounded-xl border py-2.5 text-[13px] font-bold transition ${
                  form.defaultCurrency === cur
                    ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {cur === 'KHR' ? '៛ ប្រាក់រៀល (KHR)' : '$ ដុល្លារ (USD)'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                អត្រាប្តូរប្រាក់ (1$ = ៛)
              </label>
              <input
                type="number"
                value={form.exchangeRate}
                onChange={(e) => updateField('exchangeRate', Number(e.target.value) || 4100)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                ថ្លៃដឹកជញ្ជូនលំនាំដើម
              </label>
              <input
                type="number"
                value={form.defaultDeliveryFee}
                onChange={(e) => updateField('defaultDeliveryFee', Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                បុព្វបទវិក្កយបត្រ
              </label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => updateField('invoicePrefix', e.target.value)}
                className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                លេខបន្ទាប់
              </label>
              <input
                type="number"
                min={1}
                value={form.nextInvoiceNumber}
                onChange={(e) =>
                  updateField('nextInvoiceNumber', Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                បុព្វបទកូដអីវ៉ាន់
              </label>
              <input
                type="text"
                value={form.productCodePrefix}
                onChange={(e) => updateField('productCodePrefix', e.target.value)}
                className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                ពាក្យអរគុណ (ភាសាខ្មែរ)
              </label>
              <input
                type="text"
                value={form.footerKm}
                onChange={(e) => updateField('footerKm', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
                ពាក្យអរគុណ (English)
              </label>
              <input
                type="text"
                value={form.footerEn}
                onChange={(e) => updateField('footerEn', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          {/* Quick Units */}
          <div className="pt-1">
            <label className="mb-1.5 block text-[11.5px] font-medium text-slate-600">
              ឯកតាទំនិញរហ័ស (Quick Units)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {form.quickUnits.map((u) => (
                <span
                  key={u}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[12px] font-medium text-slate-700"
                >
                  {u}
                  <button
                    type="button"
                    onClick={() => handleRemoveUnit(u)}
                    className="text-slate-400 hover:text-rose-600"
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
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddUnit}
                className="flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 text-[13px] font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span>បន្ថែម</span>
              </button>
            </div>
          </div>
        </section>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Save className="h-4 w-4" />
          <span>រក្សាទុកការកំណត់ទាំងអស់</span>
        </button>

        {/* Section 5: Offline Backup */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div>
            <h3 className="text-[14.5px] font-bold text-slate-900">
              បម្រុងទុក និងស្តារទិន្នន័យ (Offline Backup)
            </h3>
            <p className="mt-0.5 text-[12px] text-slate-500">
              ទិន្នន័យរក្សាទុកលើឧបករណ៍ផ្ទាល់ (វិក្កយបត្រ ស្តុកទំនិញ រូបភាព និងអតិថិជន)។
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                exportBackupJson(data)
                onToast('បានទាញយកឯកសារ Backup JSON រួចរាល់!')
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-[13px] font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-blue-600" />
              <span>Export Backup</span>
            </button>

            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-[13px] font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              <Upload className="h-4 w-4 text-sky-700" />
              <span>Import Backup</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void handleImportJson(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('តើអ្នកចង់លុបទិន្នន័យទាំងអស់ឲ្យមកសូន្យ (0) មែនទេ?')) {
                onResetSample()
              }
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-[12.5px] font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>លុបទិន្នន័យទាំងអស់ទៅសូន្យ (Reset All Data)</span>
          </button>
        </section>

        {/* Section 6: License Info & Owner Admin Panel */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              <span>អាជ្ញាប័ណ្ណកម្មវិធី (1 Code = 1 Device)</span>
            </div>
            {license ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                បានបើកដំណើរការ
              </span>
            ) : !isLicenseBackendConfigured ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                មិនទាន់ភ្ជាប់ Supabase
              </span>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[12.5px] text-slate-700">
            {license ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">លេខកូដអាជ្ញាប័ណ្ណ៖</span>
                  <span className="font-sku font-bold text-slate-900">{license.code}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">គម្រោង៖</span>
                  <span className="font-semibold text-slate-900">
                    {getPlanLabelKm(license.planType)}
                    {license.expiresAt ? ` (ដល់ ${formatLicenseDate(license.expiresAt)})` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">លេខសម្គាល់ឧបករណ៍៖</span>
                  <span className="font-sku font-semibold text-slate-700">
                    {getShortDeviceId(license.deviceId)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">លេខសម្គាល់ឧបករណ៍នេះ៖</span>
                <span className="font-sku font-bold text-slate-800">
                  {getShortDeviceId(getOrCreateDeviceId())}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-[13px] font-bold text-blue-800 transition hover:bg-blue-100"
          >
            <Shield className="h-4 w-4 text-blue-600" />
            <span>ផ្ទាំងគ្រប់គ្រងអេតមីន (Admin Panel)</span>
          </button>
        </section>
      </form>
    </div>
  )
}
