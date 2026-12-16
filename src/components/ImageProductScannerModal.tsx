import React, { useRef, useState } from 'react'
import {
  Barcode,
  CheckCircle2,
  FilePlus2,
  ImagePlus,
  Loader2,
  Package,
  PackagePlus,
  RefreshCw,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react'
import type { BusinessProfile, Currency, Product } from '../types/invoice'
import { formatDocNumber, formatMoney, generateId } from '../utils/format'
import { scanProductImage, type ScannedProductResult } from '../utils/productScanner'
import { compressImageFile } from '../utils/storage'

interface ImageProductScannerModalProps {
  mode: 'stock' | 'invoice'
  products: Product[]
  business: BusinessProfile
  onClose: () => void
  /** Called when selecting or adding a product into an invoice */
  onPickForInvoice?: (item: {
    productId?: string
    code: string
    name: string
    unit: string
    unitPrice: number
    currency: Currency
    imageDataUrl?: string
  }) => void
  /** Called when saving a newly scanned product into Stock */
  onSaveScannedToStock?: (product: Product, isNew: boolean) => void
  /** Called when adjusting stock of a matched product */
  onAdjustStock?: (productId: string, delta: number) => void
  onToast: (message: string) => void
}

export const ImageProductScannerModal: React.FC<ImageProductScannerModalProps> = ({
  mode,
  products,
  business,
  onClose,
  onPickForInvoice,
  onSaveScannedToStock,
  onAdjustStock,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedPreview, setUploadedPreview] = useState<string>('')
  const [ocrLang, setOcrLang] = useState<'khm+eng' | 'eng'>('khm+eng')
  const [scanning, setScanning] = useState(false)
  const [progressPct, setProgressPct] = useState(0)
  const [statusText, setStatusText] = useState('')
  const [result, setResult] = useState<ScannedProductResult | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  // Editable scanned fields (so user can verify/polish OCR result before saving!)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [unitPrice, setUnitPrice] = useState<number>(0)
  const [currency, setCurrency] = useState<Currency>(business.defaultCurrency)
  const [unit, setUnit] = useState<string>(business.quickUnits[0] ?? '')
  const [stockQty, setStockQty] = useState<number>(1)

  const runScan = async (rawDataUrl: string, lang: 'khm+eng' | 'eng', forceOcr = false) => {
    setScanning(true)
    setErrorMsg('')
    setResult(null)
    setProgressPct(5)
    setStatusText('កំពុងរៀបចំរូបភាពសម្រាប់ស្កេន...')

    try {
      const scanRes = await scanProductImage(rawDataUrl, products, {
        ocrLang: lang,
        forceOcr,
        onProgress: (pct, text) => {
          setProgressPct(pct)
          setStatusText(text)
        },
      })
      setResult(scanRes)
      setCode(
        scanRes.code ||
          formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3)
      )
      setName(scanRes.name || '')
      setUnitPrice(scanRes.unitPrice ?? 0)
      setCurrency(scanRes.currency ?? business.defaultCurrency)
      setUnit(scanRes.unit || business.quickUnits[0] || '')
    } catch (err) {
      console.error('Image scan failed:', err)
      const detail = err instanceof Error ? err.message : ''
      setErrorMsg(
        `មិនអាចស្កេនអក្សរដោយស្វ័យប្រវត្តិបានទេ${detail ? ` (${detail})` : ''} — អ្នកនៅតែអាចវាយឈ្មោះ និងកូដខាងក្រោមដើម្បីរក្សាទុកភ្លាមបាន!`
      )
      // Still let user fill/save the uploaded product image immediately instead of blocking them
      setResult({
        method: 'ocr',
        code: '',
        name: '',
        rawText: '',
      })
      setCode(formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3))
      setName('')
      setUnitPrice(0)
      setCurrency(business.defaultCurrency)
      setUnit(business.quickUnits[0] || '')
    } finally {
      setScanning(false)
    }
  }

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    setErrorMsg('')
    try {
      // Keep higher-res copy for OCR/QR accuracy, while compressing later when storing in stock
      const reader = new FileReader()
      reader.onload = async () => {
        const rawDataUrl = reader.result as string
        setUploadedPreview(rawDataUrl)
        await runScan(rawDataUrl, ocrLang, false)
      }
      reader.readAsDataURL(file)
    } catch {
      setErrorMsg('មិនអាចអានឯកសាររូបភាពបានទេ')
    }
  }

  const handleConfirmUseForInvoice = async () => {
    if (!onPickForInvoice) return
    const matched = result?.matchedProduct
    if (matched) {
      onPickForInvoice({
        productId: matched.id,
        code: matched.code,
        name: matched.name,
        unit: matched.unit,
        unitPrice: matched.unitPrice,
        currency: matched.currency,
        imageDataUrl: matched.imageDataUrl,
      })
      onClose()
      return
    }

    if (!name.trim()) {
      setErrorMsg('សូមបញ្ចូលឈ្មោះទំនិញជាមុនសិន')
      return
    }

    let thumbUrl = uploadedPreview
    try {
      if (fileInputRef.current?.files?.[0]) {
        thumbUrl = await compressImageFile(fileInputRef.current.files[0], 300, 0.84)
      }
    } catch {
      // keep preview
    }

    onPickForInvoice({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      unit: unit.trim(),
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      currency,
      imageDataUrl: thumbUrl || undefined,
    })
    onClose()
  }

  const handleSaveNewToStock = async () => {
    if (!onSaveScannedToStock) return
    if (!name.trim()) {
      setErrorMsg('សូមបញ្ចូលឈ្មោះទំនិញជាមុនសិន')
      return
    }

    let compressedImg: string | undefined = uploadedPreview || undefined
    if (uploadedPreview) {
      try {
        const res = await fetch(uploadedPreview)
        const blob = await res.blob()
        const tempFile = new File([blob], 'scanned.jpg', { type: blob.type || 'image/jpeg' })
        compressedImg = await compressImageFile(tempFile, 320, 0.85)
      } catch {
        // fallback
      }
    }

    const newProduct: Product = {
      id: generateId('prd'),
      code:
        code.trim().toUpperCase() ||
        formatDocNumber(business.productCodePrefix, business.nextProductCodeNumber, 3),
      name: name.trim(),
      unit: unit.trim(),
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      currency,
      stockQty: Math.max(0, Number(stockQty) || 0),
      lowStockAlert: 5,
      imageDataUrl: compressedImg,
      category: '',
      createdAt: new Date().toISOString(),
    }

    onSaveScannedToStock(newProduct, true)
    onToast(`បានរក្សាទុក [${newProduct.code}] ចូលស្តុករួចរាល់!`)
    onClose()
  }

  const matched = result?.matchedProduct

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-[500px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15.5px] font-bold text-slate-900">
                ស្កេនទំនិញដោយបញ្ចូលរូបភាព
              </h3>
              <p className="text-[11px] text-slate-500">
                អានឈ្មោះ លេខកូដ តម្លៃ និង QR លើរូបភាពដោយស្វ័យប្រវត្តិ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Language Mode Switcher for OCR */}
          <div className="flex items-center justify-between rounded-xl bg-blue-50/70 px-3 py-2">
            <span className="text-[12px] font-semibold text-blue-900">ភាសាអានអក្សរលើរូបភាព៖</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setOcrLang('khm+eng')}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition ${
                  ocrLang === 'khm+eng'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600'
                }`}
              >
                ខ្មែរ + ENG
              </button>
              <button
                type="button"
                onClick={() => setOcrLang('eng')}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition ${
                  ocrLang === 'eng'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600'
                }`}
              >
                ENG / លេខ (រហ័ស)
              </button>
            </div>
          </div>

          {/* Upload / Drop Zone */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFileChange(e.target.files?.[0])
            }}
          />

          {!uploadedPreview ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 px-4 py-10 text-center transition hover:border-blue-500 hover:bg-blue-50"
            >
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                <ImagePlus className="h-7 w-7" />
              </div>
              <div className="text-[15px] font-bold text-slate-900">
                ចុចបញ្ចូលរូបភាពទំនិញដើម្បីស្កេន
              </div>
              <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-slate-500">
                គាំទ្ររូបភាពទំនិញដែលមានសរសេរ <strong>ឈ្មោះ</strong> និង{' '}
                <strong>លេខកូដ</strong> លើរូប (ពី Telegram, Facebook, Gallery ឬកាមេរ៉ា) ព្រមទាំង
                QR / Barcode។
              </p>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src={uploadedPreview}
                alt="Scanned upload"
                className="mx-auto max-h-52 w-auto object-contain"
              />
              <div className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 text-[12px] font-semibold text-blue-600 hover:underline"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>ប្តូររូបភាពផ្សេង</span>
                </button>
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => void runScan(uploadedPreview, ocrLang, true)}
                  className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>ស្កេនអក្សរ OCR ម្តងទៀត</span>
                </button>
              </div>
            </div>
          )}

          {/* Scanning Progress */}
          {scanning && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="flex items-center gap-2.5 text-[13px] font-bold text-blue-900">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>{statusText || 'កំពុងស្កេនរូបភាព...'}</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-blue-200/70">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Matched Existing Stock Product */}
          {result && !scanning && matched && (
            <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/60 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>រកឃើញទំនិញក្នុងស្តុក! ({result.method.toUpperCase()})</span>
                </span>
                <span className="font-sku rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white">
                  {matched.code}
                </span>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-white p-2.5 shadow-2xs">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  {matched.imageDataUrl ? (
                    <img
                      src={matched.imageDataUrl}
                      alt={matched.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-6 w-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900">{matched.name}</div>
                  <div className="mt-0.5 text-[13px] font-extrabold text-blue-700 tabular-nums">
                    {formatMoney(matched.unitPrice, matched.currency)}
                    {matched.unit && (
                      <span className="ml-1 text-[11px] font-normal text-slate-500">
                        / {matched.unit}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-semibold text-slate-600">
                    ស្តុកនៅសល់៖{' '}
                    <span
                      className={
                        matched.stockQty <= (matched.lowStockAlert ?? 5)
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                      }
                    >
                      {matched.stockQty} {matched.unit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {onPickForInvoice && (
                  <button
                    type="button"
                    onClick={() => void handleConfirmUseForInvoice()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-[13px] font-bold text-white shadow-xs hover:bg-blue-700"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>
                      {mode === 'invoice' ? 'បញ្ចូលក្នុងវិក្កយបត្រនេះ' : 'ចេញវិក្កយបត្រភ្លាម'}
                    </span>
                  </button>
                )}

                {onAdjustStock && (
                  <button
                    type="button"
                    onClick={() => {
                      onAdjustStock(matched.id, 1)
                      onToast(`បានបន្ថែមស្តុក +1 ដល់ [${matched.code}]`)
                    }}
                    className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 text-[13px] font-bold text-emerald-800 hover:bg-emerald-50"
                  >
                    +1 ស្តុក
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scanned New Product Form (Not yet in stock OR review/edit OCR result) */}
          {result && !scanning && !matched && (
            <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-blue-800">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  <span>លទ្ធផលស្កេន ({result.method.toUpperCase()}) — ពិនិត្យ និងកែតម្រូវ</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <Barcode className="h-3 w-3 text-blue-600" />
                    <span>លេខកូដអីវ៉ាន់</span>
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="P-001"
                    className="font-sku w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] font-bold text-blue-700 uppercase outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    ចំនួនស្តុកដំបូង
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  ឈ្មោះទំនិញ *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ឈ្មោះទំនិញដែលស្កេនបាន..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">ឯកតា</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="កញ្ចប់ / ដប"
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">តម្លៃ</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={unitPrice || ''}
                    onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-right text-[13.5px] font-bold text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">ប្រាក់</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-[13px] font-bold text-slate-900 outline-none focus:border-blue-600"
                  >
                    <option value="KHR">៛</option>
                    <option value="USD">$</option>
                  </select>
                </div>
              </div>

              {result.rawText && (
                <details className="rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] text-slate-500">
                  <summary className="cursor-pointer font-medium text-slate-600">
                    មើលអក្សរដើមដែលស្កេនបានពីរូបភាព
                  </summary>
                  <pre className="mt-1 whitespace-pre-wrap font-sans text-[11px] text-slate-700">
                    {result.rawText}
                  </pre>
                </details>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {onSaveScannedToStock && (
                  <button
                    type="button"
                    onClick={() => void handleSaveNewToStock()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-[13px] font-bold text-white shadow-xs hover:bg-blue-700"
                  >
                    <PackagePlus className="h-4 w-4" />
                    <span>រក្សាទុកចូលស្តុកទំនិញ</span>
                  </button>
                )}

                {mode === 'invoice' && onPickForInvoice && (
                  <button
                    type="button"
                    onClick={() => void handleConfirmUseForInvoice()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-blue-300 bg-white py-2.5 text-[13px] font-bold text-blue-700 hover:bg-blue-50"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>ដាក់ចូលវិក្កយបត្រភ្លាម</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
