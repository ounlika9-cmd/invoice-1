import React, { useEffect, useRef, useState } from 'react'
import { toJpeg, toPng } from 'html-to-image'
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  FileImage,
  Loader2,
  Palette,
  Pencil,
  Printer,
  Share2,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import {
  INVOICE_LAYOUTS,
  PAPER_SIZES,
  TEMPLATE_THEMES,
  type BusinessProfile,
  type InvoiceDoc,
  type InvoiceLayoutId,
  type PaperSize,
  type TemplateConfig,
  type TemplateThemeId,
} from '../types/invoice'
import { InvoicePaper } from './InvoicePaper'
import { TemplateLayoutPicker } from './TemplateLayoutPicker'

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
  const [showStyleDrawer, setShowStyleDrawer] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Save-to-Photos Modal state (pre-renders File so mobile Web Share fires inside user gesture!)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [imageFormat, setImageFormat] = useState<'jpg' | 'png'>('jpg')
  const [renderingImg, setRenderingImg] = useState(false)
  const [renderedDataUrl, setRenderedDataUrl] = useState<string | null>(null)
  const [renderedFile, setRenderedFile] = useState<File | null>(null)
  const [canNativeFileShare, setCanNativeFileShare] = useState(false)

  const paperConfig = PAPER_SIZES[template.paperSize] ?? PAPER_SIZES.A4
  const isQuotation = doc.type === 'quotation'
  const isPaid = doc.status === 'paid'

  // Dynamically enforce Portrait @page size matching selected paper (A4 / A5 / 80mm Portrait)
  useEffect(() => {
    const styleId = 'khmerbill-portrait-print-page'
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = styleId
      document.head.appendChild(styleEl)
    }
    const margin = template.paperSize === '80mm' ? '2mm' : template.paperSize === 'A5' ? '6mm' : '8mm'
    styleEl.textContent = `@media print { @page { size: ${paperConfig.cssSize}; margin: ${margin}; } }`
    return () => {
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl)
      }
    }
  }, [template.paperSize, paperConfig.cssSize])

  const generateInvoiceImage = async (fmt: 'jpg' | 'png') => {
    if (!paperRef.current) return
    setRenderingImg(true)
    setRenderedDataUrl(null)
    setRenderedFile(null)

    try {
      const options = {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: '#ffffff',
        quality: 0.96,
      }
      const dataUrl =
        fmt === 'jpg'
          ? await toJpeg(paperRef.current, options)
          : await toPng(paperRef.current, options)

      const response = await fetch(dataUrl)
      const blob = await response.blob()
      const ext = fmt === 'jpg' ? 'jpg' : 'png'
      const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png'
      const safeName = `${doc.number}_${(doc.customerName || 'invoice').replace(/[^\p{L}\p{N}_-]+/gu, '_')}.${ext}`
      const file = new File([blob], safeName, { type: mime })

      setRenderedDataUrl(dataUrl)
      setRenderedFile(file)
      setCanNativeFileShare(
        typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] })
      )
    } catch (err) {
      console.error('Failed to render invoice image:', err)
      onToast('មិនអាចបង្កើតរូបភាពវិក្កយបត្របានទេ សូមសាកល្បងម្តងទៀត')
    } finally {
      setRenderingImg(false)
    }
  }

  const openSavePhotosModal = () => {
    setSaveModalOpen(true)
    void generateInvoiceImage(imageFormat)
  }

  const handleSwitchImageFormat = (fmt: 'jpg' | 'png') => {
    setImageFormat(fmt)
    void generateInvoiceImage(fmt)
  }

  // Triggered synchronously inside user tap so iOS Safari / Android native Save Image sheet always opens
  const handleSaveToPhonePhotos = async () => {
    if (!renderedFile || !renderedDataUrl) return
    if (canNativeFileShare) {
      try {
        await navigator.share({
          files: [renderedFile],
          title: `${business.name} - ${doc.number}`,
        })
        onToast('បានបើកផ្ទាំងរក្សាទុកចូលរូបភាពទូរស័ព្ទ!')
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return
      }
    }
    handleDirectDownload()
  }

  const handleDirectDownload = () => {
    if (!renderedDataUrl || !renderedFile) return
    const link = document.createElement('a')
    link.download = renderedFile.name
    link.href = renderedDataUrl
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    onToast('បានរក្សាទុករូបភាពចូលទៅក្នុងឧបករណ៍ / Gallery រួចរាល់!')
  }

  const handlePrintPortrait = () => {
    window.print()
  }

  return (
    <div className="flex min-h-full flex-col bg-[#ECF1F8]">
      {/* Clean Light Studio Header */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label="ត្រឡប់ក្រោយ"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[15px] font-bold text-slate-900">
                  {doc.number}
                </h2>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                    isQuotation
                      ? 'bg-sky-100 text-sky-800'
                      : isPaid
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {isQuotation ? 'សម្រង់តម្លៃ' : isPaid ? 'បានទូទាត់' : 'មិនទាន់ទូទាត់'}
                </span>
              </div>
              <p className="truncate text-[11.5px] text-slate-500">
                {doc.customerName} • {paperConfig.labelKm}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onEdit}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">កែសម្រួល</span>
            </button>

            <button
              type="button"
              onClick={openSavePhotosModal}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <FileImage className="h-3.5 w-3.5" />
              <span>រក្សាទុករូបភាព</span>
            </button>
          </div>
        </div>

        {/* Action & Portrait Paper Toolbar */}
        <div className="border-t border-slate-100 bg-slate-50/90">
          <div className="no-scrollbar mx-auto flex max-w-4xl items-center gap-2 overflow-x-auto px-3 py-2 sm:px-5">
            <button
              type="button"
              onClick={handlePrintPortrait}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-blue-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>ព្រីន ({paperConfig.labelKm})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStyleDrawer(true)}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              <Palette className="h-3.5 w-3.5 text-blue-600" />
              <span>ទម្រង់ (5) និងពណ៌</span>
            </button>

            {isQuotation && onConvertToInvoice ? (
              <button
                type="button"
                onClick={onConvertToInvoice}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>បំប្លែងជាវិក្កយបត្រ</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onTogglePaid}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition ${
                  isPaid
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isPaid ? 'បានទូទាត់រួច' : 'សម្គាល់ថាទូទាត់'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="ml-auto flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>លុប</span>
            </button>
          </div>
        </div>
      </header>

      {/* Portrait Invoice Canvas Desk */}
      <main className="print-portrait-stage flex flex-1 flex-col items-center px-2.5 pt-4 pb-28 sm:px-6 sm:pt-6 md:pb-12">
        {/* Quick 1-Tap Template Switcher Strip right above the invoice paper */}
        {template.paperSize !== '80mm' && (
          <div className="no-print mb-3 flex w-full max-w-[595px] items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(['modern', 'corporate', 'minimal', 'classic', 'card'] as InvoiceLayoutId[]).map(
              (id) => {
                const info = INVOICE_LAYOUTS[id]
                const active = template.layoutId === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateTemplate({ ...template, layoutId: id })}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-blue-50 hover:text-blue-700'
                    }`}
                  >
                    {info.nameKm}
                  </button>
                )
              }
            )}
          </div>
        )}

        <div className="no-print mb-2.5 flex items-center gap-2 text-[11.5px] font-medium text-slate-500">
          <span>ទម្រង់ក្រដាសបញ្ឈរ៖</span>
          <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200">
            {paperConfig.labelKm} ({paperConfig.dims})
          </span>
        </div>

        <div className="w-full">
          <InvoicePaper
            paperRef={paperRef}
            doc={doc}
            business={business}
            template={template}
          />
        </div>
      </main>

      {/* Save-to-Phone-Photos Modal (iPhone Photos & Android Gallery) */}
      {saveModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSaveModalOpen(false)}
        >
          <div
            className="flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900">
                    រក្សាទុកចូលកម្មវិធីរូបភាពទូរស័ព្ទ
                  </h3>
                  <p className="text-[11px] text-slate-500">Save to iPhone Photos / Android Gallery</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Format Toggle */}
              <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchImageFormat('jpg')}
                  className={`flex-1 rounded-lg py-1.5 text-[12px] font-semibold transition ${
                    imageFormat === 'jpg'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  JPG (ណែនាំសម្រាប់ទូរស័ព្ទ)
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchImageFormat('png')}
                  className={`flex-1 rounded-lg py-1.5 text-[12px] font-semibold transition ${
                    imageFormat === 'png'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  PNG (គុណភាពខ្ពស់បំផុត)
                </button>
              </div>

              {/* Actual Rendered Image Preview (supports native long-press -> Save to Photos on iOS!) */}
              <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-2.5">
                {renderingImg ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-slate-500">
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
                    <span className="text-[13px] font-medium">កំពុងបង្កើតរូបភាពច្បាស់...</span>
                  </div>
                ) : renderedDataUrl ? (
                  <img
                    src={renderedDataUrl}
                    alt={`Invoice ${doc.number}`}
                    className="max-h-[42dvh] w-auto rounded-lg shadow-md"
                  />
                ) : (
                  <span className="text-[13px] text-rose-600">មិនអាចបង្កើតរូបភាពបានទេ</span>
                )}
              </div>

              {/* Phone-specific instructions */}
              <div className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-blue-950">
                <p>
                  <strong>iPhone (iOS):</strong> ចុចប៊ូតុង{' '}
                  <strong>«រក្សាទុកចូលរូបភាព (Photos)»</strong> រួចជ្រើស{' '}
                  <strong>Save Image</strong> ឬចុចសង្កត់ផ្ទាល់លើរូបវិក្កយបត្រខាងលើ រួចជ្រើស{' '}
                  <strong>Save to Photos</strong>។
                </p>
                <p className="mt-1">
                  <strong>Android:</strong> ចុច{' '}
                  <strong>«ទាញយកចូល Gallery ផ្ទាល់»</strong> រូបភាពនឹងរក្សាទុកចូលក្នុងកម្មវិធីរូបភាព
                  (Gallery / Google Photos) ដោយស្វ័យប្រវត្តិ។
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
              {canNativeFileShare && (
                <button
                  type="button"
                  disabled={renderingImg || !renderedFile}
                  onClick={handleSaveToPhonePhotos}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[14px] font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  <span>រក្សាទុកចូលរូបភាព (Photos / Share)</span>
                </button>
              )}

              <button
                type="button"
                disabled={renderingImg || !renderedFile}
                onClick={handleDirectDownload}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-semibold transition disabled:opacity-50 ${
                  canNativeFileShare
                    ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                    : 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
                }`}
              >
                <Download className="h-4 w-4" />
                <span>ទាញយកចូល Gallery ផ្ទាល់ ({imageFormat.toUpperCase()})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paper Size (Portrait) & Style Customizer Sheet */}
      {showStyleDrawer && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowStyleDrawer(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-bold text-slate-900">
                  ជ្រើសទម្រង់វិក្កយបត្រ ក្រដាសបញ្ឈរ និងពណ៌
                </h3>
                <p className="text-[12px] text-slate-500">
                  មាន ៥ ទម្រង់វិក្កយបត្រ ៥ ពណ៌ និងក្រដាសបញ្ឈរ ៣ ទំហំ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStyleDrawer(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 5 Invoice Layout Templates */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-semibold text-slate-700">
                ទម្រង់វិក្កយបត្រ (5 Templates)
              </div>
              <TemplateLayoutPicker
                selectedLayout={template.layoutId}
                themeId={template.themeId}
                onSelect={(layoutId) => onUpdateTemplate({ ...template, layoutId })}
              />
            </div>

            {/* Portrait Paper Size Selector */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-semibold text-slate-700">
                ទំហំក្រដាសព្រីន (បញ្ឈរ / Portrait)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['A4', 'A5', '80mm'] as PaperSize[]).map((size) => {
                  const cfg = PAPER_SIZES[size]
                  const active = template.paperSize === size
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onUpdateTemplate({ ...template, paperSize: size })}
                      className={`rounded-xl border px-2.5 py-2.5 text-center transition ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-[13px] font-bold">{size} បញ្ឈរ</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{cfg.dims}</div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Color Palette */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-semibold text-slate-700">ពណ៌វិក្កយបត្រ</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(TEMPLATE_THEMES) as TemplateThemeId[]).map((id) => {
                  const t = TEMPLATE_THEMES[id]
                  const active = template.themeId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateTemplate({ ...template, themeId: id })}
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

            {/* Font */}
            <div className="mb-4">
              <div className="mb-2 text-[12px] font-semibold text-slate-700">ពុម្ពអក្សរខ្មែរ</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateTemplate({ ...template, fontStyle: 'modern' })}
                  className={`font-invoice-modern rounded-xl border py-2 text-[13px] font-medium ${
                    template.fontStyle === 'modern'
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  កន្ទុំរុយ (Modern)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTemplate({ ...template, fontStyle: 'classic' })}
                  className={`font-invoice-classic rounded-xl border py-2 text-[13px] font-medium ${
                    template.fontStyle === 'classic'
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  បាត់ដំបង (Classic)
                </button>
              </div>
            </div>

            {/* Display Toggles */}
            <div className="space-y-1.5">
              {[
                { key: 'showItemImage' as const, label: 'បង្ហាញរូបភាពទំនិញលើវិក្កយបត្រ' },
                { key: 'showItemCode' as const, label: 'បង្ហាញលេខកូដអីវ៉ាន់ (SKU Code)' },
                { key: 'showBusinessType' as const, label: 'បង្ហាញមុខងារអាជីវកម្ម' },
                { key: 'showOwnerPhone' as const, label: 'បង្ហាញលេខទូរស័ព្ទម្ចាស់អាជីវកម្ម' },
                { key: 'showDualCurrency' as const, label: 'បង្ហាញសរុបជា ២ រូបិយប័ណ្ណ (៛ & $)' },
                { key: 'showSignatures' as const, label: 'បង្ហាញកន្លែងហត្ថលេខាអ្នកទទួល និងអ្នកលក់' },
                { key: 'showQrCode' as const, label: 'បង្ហាញ QR Code ទូទាត់ប្រាក់' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <span className="text-[13px] font-medium text-slate-700">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={template[opt.key]}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, [opt.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-2xl bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-[16px] font-bold text-slate-900">លុបឯកសារ {doc.number}?</h3>
            <p className="mt-1 text-[13px] text-slate-500">
              ឯកសារដែលបានលុបមិនអាចទាញត្រឡប់មកវិញបានទេ។
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-[14px] font-semibold text-slate-700"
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
