import React, { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  Download,
  Printer,
  Share2,
  SlidersHorizontal,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react'
import {
  TEMPLATE_THEMES,
  type BusinessProfile,
  type InvoiceDoc,
  type TemplateConfig,
  type TemplateThemeId,
} from '../types/invoice'
import { InvoicePaper } from './InvoicePaper'

interface InvoicePreviewScreenProps {
  doc: InvoiceDoc
  business: BusinessProfile
  template: TemplateConfig
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onTogglePaid: () => void
  onConvertToInvoice?: () => void
  onUpdateTemplate: (next: TemplateConfig) => void
  onToast: (message: string) => void
}

export const InvoicePreviewScreen: React.FC<InvoicePreviewScreenProps> = ({
  doc,
  business,
  template,
  onBack,
  onEdit,
  onDelete,
  onTogglePaid,
  onConvertToInvoice,
  onUpdateTemplate,
  onToast,
}) => {
  const paperRef = useRef<HTMLDivElement>(null)
  const [showTemplateSheet, setShowTemplateSheet] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  const captureInvoicePng = async (): Promise<string | null> => {
    if (!paperRef.current) return null
    setIsExporting(true)
    try {
      const dataUrl = await toPng(paperRef.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: '#ffffff',
      })
      return dataUrl
    } catch (err) {
      console.error('PNG export failed:', err)
      onToast('មិនអាចបង្កើតជារូបភាពបានទេ សូមសាកល្បងម្តងទៀត')
      return null
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadPng = async () => {
    const dataUrl = await captureInvoicePng()
    if (!dataUrl) return
    const link = document.createElement('a')
    link.download = `${doc.number}_${doc.customerName || 'invoice'}.png`
    link.href = dataUrl
    link.click()
    onToast('បានទាញយកវិក្កយបត្រជារូបភាព PNG រួចរាល់!')
  }

  const handleShare = async () => {
    const dataUrl = await captureInvoicePng()
    if (!dataUrl) return

    try {
      const res = await fetch(dataUrl)
      const blob = await res.blob()
      const fileName = `${doc.number}_${doc.customerName || 'invoice'}.png`
      const file = new File([blob], fileName, { type: 'image/png' })

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${doc.type === 'quotation' ? 'Quotation' : 'Invoice'} ${doc.number}`,
          text: `${business.name} - ${doc.number}`,
          files: [file],
        })
        return
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
    }

    // Desktop / unsupported browser fallback: direct PNG download
    const link = document.createElement('a')
    link.download = `${doc.number}_${doc.customerName || 'invoice'}.png`
    link.href = dataUrl
    link.click()
    onToast('បានរក្សាទុករូបភាព PNG សម្រាប់ផ្ញើទៅ Telegram / Messenger!')
  }

  const handlePrint = () => {
    window.print()
  }

  const isQuotation = doc.type === 'quotation'
  const isPaid = doc.status === 'paid'

  return (
    <div className="flex min-h-full flex-col">
      {/* Top iOS-style Navigation Bar */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between bg-[#09090B]/90 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={onBack}
          aria-label="ត្រឡប់ក្រោយ"
          className="glass-btn flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/15"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div className="text-center">
          <h2 className="text-[17px] font-semibold tracking-tight text-white">
            {isQuotation ? 'Quotation Preview' : 'Invoice Preview'}
          </h2>
          <p className="text-[11px] text-zinc-400">
            {doc.number} • {isQuotation ? 'សម្រង់តម្លៃ' : isPaid ? 'បានទូទាត់' : 'មិនទាន់ទូទាត់'}
          </p>
        </div>

        <button
          type="button"
          onClick={onEdit}
          aria-label="កែសម្រួលវិក្កយបត្រ"
          className="glass-btn flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/15"
        >
          <SquarePen className="h-5 w-5" />
        </button>
      </header>

      {/* Printable Invoice Canvas Area */}
      <main className="print-only-container flex flex-1 items-start justify-center px-2.5 pt-2 pb-44 sm:px-4">
        <div className="w-full max-w-[540px] overflow-hidden rounded-[4px] shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
          <InvoicePaper
            paperRef={paperRef}
            doc={doc}
            business={business}
            template={template}
          />
        </div>
      </main>

      {/* Floating Scrollable Action Pills matching screenshot */}
      <div
        className="no-print fixed right-0 left-0 z-30 mx-auto max-w-[540px] px-3"
        style={{ bottom: 'calc(76px + max(14px, env(safe-area-inset-bottom)))' }}
      >
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-1">
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="glass-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={isExporting}
            className="glass-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-white/15 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" />
            <span>{isExporting ? 'កំពុងបង្កើត...' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="glass-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-white/15"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTemplateSheet(true)}
            className="glass-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-white/15"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Template</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExporting}
            className="glass-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-white/15 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>PNG</span>
          </button>

          {isQuotation && onConvertToInvoice ? (
            <button
              type="button"
              onClick={onConvertToInvoice}
              className="glass-btn flex shrink-0 items-center gap-2 rounded-full border-emerald-500/40 bg-emerald-600/25 px-4 py-2.5 text-[14px] font-medium text-emerald-300 transition hover:bg-emerald-600/35"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>បង្កើតវិក្កយបត្រ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTogglePaid}
              title={isPaid ? 'សម្គាល់ថាមិនទាន់ទូទាត់' : 'សម្គាល់ថាបានទូទាត់'}
              aria-label={isPaid ? 'Mark as unpaid' : 'Mark as paid'}
              className={`glass-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                isPaid
                  ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-300'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <Check className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Template Customizer Bottom Sheet */}
      {showTemplateSheet && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setShowTemplateSheet(false)}
        >
          <div
            className="w-full max-w-[540px] rounded-t-3xl border-t border-white/15 bg-[#16161A] p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-semibold text-white">កែទម្រង់វិក្កយបត្រ • Template</h3>
                <p className="text-[12px] text-zinc-400">ប្តូរពណ៌ ពុម្ពអក្សរ និងព័ត៌មានបង្ហាញលើវិក្កយបត្រ</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateSheet(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-zinc-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Color Swatches */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-medium text-zinc-400">ពណ៌តារាងវិក្កយបត្រ</div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TEMPLATE_THEMES) as TemplateThemeId[]).map((id) => {
                  const t = TEMPLATE_THEMES[id]
                  const active = template.themeId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateTemplate({ ...template, themeId: id })}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] transition ${
                        active
                          ? 'border-white bg-white/15 text-white'
                          : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/25"
                        style={{ backgroundColor: t.swatch }}
                      />
                      <span className="truncate">{t.nameKm}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Font Selector */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-medium text-zinc-400">ពុម្ពអក្សរខ្មែរ</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateTemplate({ ...template, fontStyle: 'classic' })}
                  className={`font-invoice-classic rounded-xl border px-3 py-2 text-[13px] ${
                    template.fontStyle === 'classic'
                      ? 'border-white bg-white/15 text-white'
                      : 'border-white/10 bg-white/5 text-zinc-400'
                  }`}
                >
                  បាត់ដំបង (Battambang)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTemplate({ ...template, fontStyle: 'modern' })}
                  className={`font-invoice-modern rounded-xl border px-3 py-2 text-[13px] ${
                    template.fontStyle === 'modern'
                      ? 'border-white bg-white/15 text-white'
                      : 'border-white/10 bg-white/5 text-zinc-400'
                  }`}
                >
                  កន្ទុំរុយ (Kantumruy Pro)
                </button>
              </div>
            </div>

            {/* Visibility Toggles */}
            <div className="space-y-2">
              {[
                { key: 'showBusinessType' as const, label: 'បង្ហាញមុខងារអាជីវកម្ម (Business Function)' },
                { key: 'showOwnerPhone' as const, label: 'បង្ហាញលេខទូរស័ព្ទម្ចាស់អាជីវកម្ម' },
                { key: 'showDualCurrency' as const, label: 'បង្ហាញសរុបជា ២ រូបិយប័ណ្ណ (៛ & $)' },
                { key: 'showPaidStamp' as const, label: 'បង្ហាញត្រា PAID ពេលទូទាត់រួច' },
                { key: 'showQrCode' as const, label: 'បង្ហាញ QR Code ទូទាត់ប្រាក់ (បើមាន)' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                >
                  <span className="text-[13px] text-zinc-200">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={template[opt.key]}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, [opt.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-rose-500"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-2xl border border-white/15 bg-[#18181D] p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-[16px] font-semibold text-white">លុបឯកសារ {doc.number}?</h3>
            <p className="mt-1 text-[13px] text-zinc-400">
              ទិន្នន័យដែលលុបហើយមិនអាចទាញត្រឡប់មកវិញបានទេ។
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-xl bg-white/10 py-2.5 text-[14px] font-medium text-white"
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false)
                  onDelete()
                }}
                className="rounded-xl bg-rose-600 py-2.5 text-[14px] font-semibold text-white"
              >
                លុបចោល
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
