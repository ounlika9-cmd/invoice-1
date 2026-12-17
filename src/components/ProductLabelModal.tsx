import React, { useEffect, useRef, useState } from 'react'
import { toJpeg, toPng } from 'html-to-image'
import QRCode from 'qrcode'
import {
  Barcode,
  Download,
  Loader2,
  Package,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react'
import type { Product } from '../types/invoice'
import { formatMoney } from '../utils/format'
import { encodeProductQrPayload } from '../utils/productScanner'

interface ProductLabelModalProps {
  product: Product
  businessName: string
  onClose: () => void
  onToast: (message: string) => void
}

/**
 * Generates a crisp labeled product image containing:
 * - Product photo
 * - Bold Product Name (ឈ្មោះ)
 * - Prominent Item Code (លេខកូដ)
 * - Embedded QR Code (for instant 100%-accurate future scanning by image!)
 */
export const ProductLabelModal: React.FC<ProductLabelModalProps> = ({
  product,
  businessName,
  onClose,
  onToast,
}) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const [qrUrl, setQrUrl] = useState<string>('')
  const [showPrice, setShowPrice] = useState(true)
  const [showQr, setShowQr] = useState(true)
  const [format, setFormat] = useState<'jpg' | 'png'>('jpg')
  const [saving, setSaving] = useState(false)
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null)
  const [renderedFile, setRenderedFile] = useState<File | null>(null)
  const [canNativeShare, setCanNativeShare] = useState(false)

  useEffect(() => {
    const payload = encodeProductQrPayload(product)
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''))
  }, [product])

  // Render ready-to-save File whenever card content updates
  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(async () => {
      if (!cardRef.current) return
      setSaving(true)
      try {
        const opts = { cacheBust: true, pixelRatio: 3, backgroundColor: '#ffffff', quality: 0.96 }
        const dataUrl =
          format === 'jpg'
            ? await toJpeg(cardRef.current, opts)
            : await toPng(cardRef.current, opts)
        if (cancelled) return
        const res = await fetch(dataUrl)
        const blob = await res.blob()
        const ext = format === 'jpg' ? 'jpg' : 'png'
        const mime = format === 'jpg' ? 'image/jpeg' : 'image/png'
        const file = new File([blob], `${product.code || 'product'}_label.${ext}`, { type: mime })
        setRenderedUrl(dataUrl)
        setRenderedFile(file)
        setCanNativeShare(
          typeof navigator.share === 'function' &&
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
        )
      } catch {
        // Ignore transient render errors
      } finally {
        if (!cancelled) setSaving(false)
      }
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [product, qrUrl, showPrice, showQr, format])

  const handleSaveToPhotos = async () => {
    if (!renderedFile || !renderedUrl) return
    if (canNativeShare) {
      try {
        await navigator.share({
          files: [renderedFile],
          title: `${product.code} - ${product.name}`,
        })
        onToast('បានបើកផ្ទាំងរក្សាទុកចូលរូបភាពទូរស័ព្ទ!')
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return
      }
    }
    handleDownload()
  }

  const handleDownload = () => {
    if (!renderedUrl || !renderedFile) return
    const a = document.createElement('a')
    a.download = renderedFile.name
    a.href = renderedUrl
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    onToast('បានរក្សាទុករូបភាពទំនិញមានឈ្មោះ និងលេខកូដរួចរាល់!')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-slate-900">
                រូបភាពទំនិញមានឈ្មោះ និងលេខកូដ
              </h3>
              <p className="text-[11px] text-slate-500">
                សម្រាប់រក្សាទុក និងយកមកស្កេនវិញបានភ្លាមៗ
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
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Labeled Product Image Canvas (captured to JPG/PNG) */}
          <div className="flex justify-center rounded-2xl bg-slate-100 p-3">
            <div
              ref={cardRef}
              className="w-full max-w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md"
            >
              {/* Top Blue Brand Strip */}
              <div className="flex items-center justify-between bg-gradient-to-r from-blue-600 to-blue-800 px-3.5 py-2 text-white">
                <span className="truncate text-[11px] font-bold">
                  {businessName || 'Invoice KH'}
                </span>
                <span className="font-sku shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-extrabold tracking-wide">
                  {product.code}
                </span>
              </div>

              {/* Product Photo Frame */}
              <div className="relative flex aspect-square w-full items-center justify-center bg-slate-50">
                {product.imageDataUrl ? (
                  <img
                    src={product.imageDataUrl}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-300">
                    <Package className="h-16 w-16" />
                    <span className="mt-1 text-[11px]">គ្មានរូបភាព</span>
                  </div>
                )}

                {/* Corner Code Badge overlaid directly on image */}
                <div className="font-sku absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-lg bg-blue-700/95 px-2.5 py-1 text-[12px] font-extrabold text-white shadow-md">
                  <Barcode className="h-3.5 w-3.5" />
                  <span>{product.code}</span>
                </div>
              </div>

              {/* Bottom Info Plate: Name + Code + Price + Scannable QR */}
              <div className="flex items-center justify-between gap-2.5 bg-white p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold tracking-wider text-blue-600 uppercase">
                    កូដ: {product.code}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[14px] font-extrabold leading-snug text-slate-900">
                    {product.name}
                  </div>
                  {showPrice && (
                    <div className="mt-1.5 space-y-0.5">
                      <div className="text-[15px] font-extrabold text-blue-700 tabular-nums">
                        {product.hasWholesale && (product.unitsPerCase ?? 0) > 1 ? 'រាយ: ' : ''}
                        {formatMoney(product.unitPrice, product.currency)}
                        {product.unit && (
                          <span className="ml-1 text-[11px] font-medium text-slate-500">
                            / {product.unit}
                          </span>
                        )}
                      </div>
                      {product.hasWholesale && (product.unitsPerCase ?? 0) > 1 && (
                        <div className="text-[11.5px] font-bold text-sky-700 tabular-nums">
                          {product.wholesaleUnit || 'កេស'} ({product.unitsPerCase}{' '}
                          {product.unit || 'រាយ'}):{' '}
                          {formatMoney(product.wholesalePrice ?? 0, product.currency)}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {showQr && qrUrl && (
                  <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-1">
                    <img src={qrUrl} alt="Product QR" className="h-16 w-16 object-contain" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-medium text-slate-700">
              <span>បង្ហាញតម្លៃលើរូប</span>
              <input
                type="checkbox"
                checked={showPrice}
                onChange={(e) => setShowPrice(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-medium text-slate-700">
              <span>បង្ហាញ QR ស្កេន</span>
              <input
                type="checkbox"
                checked={showQr}
                onChange={(e) => setShowQr(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>

          <div className="mt-2.5 flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFormat('jpg')}
              className={`flex-1 rounded-lg py-1.5 text-[12px] font-semibold ${
                format === 'jpg' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              JPG (ទូរស័ព្ទ)
            </button>
            <button
              type="button"
              onClick={() => setFormat('png')}
              className={`flex-1 rounded-lg py-1.5 text-[12px] font-semibold ${
                format === 'png' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              PNG (ច្បាស់ខ្ពស់)
            </button>
          </div>

          {renderedUrl && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
              <Smartphone className="h-4 w-4 shrink-0 text-blue-600" />
              <span>
                រក្សាទុករូបនេះទុកក្នុងទូរស័ព្ទ — ពេលក្រោយគ្រាន់តែយករូបនេះមក «ស្កេនរូបភាព»
                អេបនឹងស្គាល់ឈ្មោះ និងកូដអីវ៉ាន់ភ្លាម!
              </span>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="space-y-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {canNativeShare && (
            <button
              type="button"
              disabled={saving || !renderedFile}
              onClick={handleSaveToPhotos}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[14px] font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
              <span>រក្សាទុកចូលរូបភាព (Photos / Share)</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving || !renderedFile}
            onClick={handleDownload}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-semibold disabled:opacity-50 ${
              canNativeShare
                ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                : 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
            }`}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>ទាញយករូបភាព ({format.toUpperCase()})</span>
          </button>
        </div>
      </div>
    </div>
  )
}
