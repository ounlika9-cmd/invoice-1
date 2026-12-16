import jsQR from 'jsqr'
import type { Currency, Product } from '../types/invoice'

export interface ScannedProductResult {
  method: 'qr' | 'barcode' | 'ocr'
  code: string
  name: string
  unitPrice?: number
  currency?: Currency
  unit?: string
  rawText: string
  matchedProduct?: Product
}

interface InvoiceKhQrPayload {
  ik: 1
  c?: string // code
  n?: string // name
  p?: number // unitPrice
  cur?: Currency // currency
  u?: string // unit
}

export function encodeProductQrPayload(product: Pick<Product, 'code' | 'name' | 'unitPrice' | 'currency' | 'unit'>): string {
  const payload: InvoiceKhQrPayload = {
    ik: 1,
    c: product.code,
    n: product.name,
    p: product.unitPrice,
    cur: product.currency,
    u: product.unit,
  }
  return JSON.stringify(payload)
}

function tryParseQrPayload(raw: string): InvoiceKhQrPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<InvoiceKhQrPayload>
    if (parsed && parsed.ik === 1 && (parsed.c || parsed.n)) {
      return parsed as InvoiceKhQrPayload
    }
  } catch {
    // Plain text QR/barcode
  }
  return null
}

function normalizeCode(val: string): string {
  return val.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
}

export function findMatchingStockProduct(
  products: Product[],
  code: string,
  name: string
): Product | undefined {
  const cleanCode = normalizeCode(code)
  if (cleanCode.length >= 2) {
    const exact = products.find((p) => normalizeCode(p.code) === cleanCode)
    if (exact) return exact
    const partial = products.find((p) => {
      const pc = normalizeCode(p.code)
      return pc.length >= 3 && (pc.includes(cleanCode) || cleanCode.includes(pc))
    })
    if (partial) return partial
  }

  const cleanName = name.trim().toLowerCase()
  if (cleanName.length >= 2) {
    const exactName = products.find((p) => p.name.trim().toLowerCase() === cleanName)
    if (exactName) return exactName
    const partialName = products.find((p) => {
      const pn = p.name.trim().toLowerCase()
      return pn.length >= 3 && (pn.includes(cleanName) || cleanName.includes(pn))
    })
    if (partialName) return partialName
  }

  return undefined
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('មិនអាចបើករូបភាពបានទេ'))
    img.src = src
  })
}

function tryJsQrOnRegion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): string | null {
  if (w < 24 || h < 24) return null
  const imageData = ctx.getImageData(x, y, w, h)
  const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' })
  return decoded?.data?.trim() || null
}

/** Fast local QR + native 1D/2D Barcode detection on an uploaded image */
export async function detectCodeFromImage(
  imageDataUrl: string
): Promise<{ method: 'qr' | 'barcode'; raw: string } | null> {
  const img = await loadImageElement(imageDataUrl)

  // Prepare canvas scaled reasonably for fast accurate QR decode
  const maxDim = 1200
  let width = img.naturalWidth || img.width
  let height = img.naturalHeight || img.height
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width)
      width = maxDim
    } else {
      width = Math.round((width * maxDim) / height)
      height = maxDim
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, width, height)

  // 1) Try native BarcodeDetector if browser supports it (reads 1D barcodes + QR)
  const BarcodeDetectorCtor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string; format?: string }>>
      }
    }
  ).BarcodeDetector

  if (typeof BarcodeDetectorCtor === 'function') {
    try {
      const detector = new BarcodeDetectorCtor({
        formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e'],
      })
      const hits = await detector.detect(canvas)
      const first = hits.find((h) => h.rawValue && h.rawValue.trim())
      if (first?.rawValue) {
        return {
          method: first.format === 'qr_code' ? 'qr' : 'barcode',
          raw: first.rawValue.trim(),
        }
      }
    } catch {
      // Fallback to jsQR
    }
  }

  // 2) Try jsQR on full image, then bottom half & bottom-right quadrant (for labeled product photos)
  const full = tryJsQrOnRegion(ctx, 0, 0, width, height)
  if (full) return { method: 'qr', raw: full }

  const bottomHalf = tryJsQrOnRegion(ctx, 0, Math.floor(height * 0.45), width, Math.ceil(height * 0.55))
  if (bottomHalf) return { method: 'qr', raw: bottomHalf }

  const bottomRight = tryJsQrOnRegion(
    ctx,
    Math.floor(width * 0.45),
    Math.floor(height * 0.45),
    Math.ceil(width * 0.55),
    Math.ceil(height * 0.55)
  )
  if (bottomRight) return { method: 'qr', raw: bottomRight }

  const bottomLeft = tryJsQrOnRegion(
    ctx,
    0,
    Math.floor(height * 0.45),
    Math.ceil(width * 0.55),
    Math.ceil(height * 0.55)
  )
  if (bottomLeft) return { method: 'qr', raw: bottomLeft }

  return null
}

/** Smart parser for extracting Item Code, Product Name & Price from Khmer/English OCR text */
export function parseOcrProductText(rawText: string): {
  code: string
  name: string
  unitPrice?: number
  currency?: Currency
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0)

  let code = ''
  let name = ''
  let unitPrice: number | undefined
  let currency: Currency | undefined

  const fullText = lines.join('\n')

  // 1) Extract explicit labeled Item Code (កូដ / លេខកូដ / Code / SKU / ID)
  const explicitCodeMatch = fullText.match(
    /(?:លេខកូដ|កូដអីវ៉ាន់|កូដ|code|sku|item\s*no|id)\s*[:#\-–]?\s*([A-Za-z0-9][A-Za-z0-9\-_/.]{1,20})/i
  )
  if (explicitCodeMatch?.[1]) {
    code = explicitCodeMatch[1].trim().toUpperCase()
  }

  // 2) Fallback: standalone SKU-like pattern (e.g. P-001, SP-102, AB123, 885123456)
  if (!code) {
    const hyphenSku = fullText.match(/\b([A-Za-z]{1,5}[-_]\d{1,8})\b/)
    if (hyphenSku?.[1]) {
      code = hyphenSku[1].toUpperCase()
    } else {
      const alphaNumSku = fullText.match(/\b([A-Za-z]{1,4}\d{2,8})\b/)
      if (alphaNumSku?.[1]) {
        code = alphaNumSku[1].toUpperCase()
      } else {
        const barcodeNum = fullText.match(/\b(\d{6,14})\b/)
        if (barcodeNum?.[1]) {
          code = barcodeNum[1]
        }
      }
    }
  }

  // 3) Extract Price (USD or KHR)
  const usdMatch =
    fullText.match(/\$\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/) ||
    fullText.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\$|USD)/i)
  const khrMatch =
    fullText.match(/(\d+(?:[.,]\d{3})+|\d{3,8})\s*(?:៛|KHR|រៀល|r\b)/i) ||
    fullText.match(/៛\s*(\d+(?:[.,]\d{3})+|\d{3,8})/)

  if (khrMatch?.[1]) {
    const num = parseInt(khrMatch[1].replace(/[.,]/g, ''), 10)
    if (Number.isFinite(num) && num > 0) {
      unitPrice = num
      currency = 'KHR'
    }
  } else if (usdMatch?.[1]) {
    const num = parseFloat(usdMatch[1].replace(/,/g, ''))
    if (Number.isFinite(num) && num > 0) {
      unitPrice = num
      currency = 'USD'
    }
  }

  // 4) Extract Product Name
  const explicitNameMatch = fullText.match(/(?:ឈ្មោះទំនិញ|ឈ្មោះ|ទំនិញ|product|name|item)\s*[:\-–]\s*(.+)/i)
  if (explicitNameMatch?.[1]) {
    name = explicitNameMatch[1].trim()
  }

  if (!name) {
    const candidateLines = lines
      .map((line) =>
        line
          .replace(/(?:លេខកូដ|កូដអីវ៉ាន់|កូដ|code|sku)\s*[:#\-–]?\s*[A-Za-z0-9\-_/.]+/gi, '')
          .replace(/\$\s*\d+(?:,\d{3})*(?:\.\d{1,2})?/g, '')
          .replace(/\d+(?:[.,]\d{3})*\s*(?:៛|KHR|រៀល|\$|USD)/gi, '')
          .replace(code ? new RegExp(code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : /$^/, '')
          .replace(/^[:#\-–•|.\s]+|[:#\-–•|.\s]+$/g, '')
          .trim()
      )
      .filter((line) => line.length >= 2 && /[\u1780-\u17FFA-Za-z]/.test(line))

    // Prefer lines with Khmer text or longest meaningful line
    const khmerLine = candidateLines.find((l) => /[\u1780-\u17FF]/.test(l))
    name = khmerLine || candidateLines.sort((a, b) => b.length - a.length)[0] || ''
  }

  return { code, name, unitPrice, currency }
}

/** Full scan pipeline: 1) Instant QR/Barcode -> 2) Khmer+English OCR fallback */
export async function scanProductImage(
  imageDataUrl: string,
  products: Product[],
  options: {
    ocrLang: 'khm+eng' | 'eng'
    forceOcr?: boolean
    onProgress?: (pct: number, statusText: string) => void
  }
): Promise<ScannedProductResult> {
  options.onProgress?.(10, 'កំពុងស្កេន QR / Barcode លើរូបភាព...')

  if (!options.forceOcr) {
    const detected = await detectCodeFromImage(imageDataUrl)
    if (detected) {
      const payload = tryParseQrPayload(detected.raw)
      if (payload) {
        const code = (payload.c || '').trim().toUpperCase()
        const name = (payload.n || '').trim()
        const matched = findMatchingStockProduct(products, code, name)
        options.onProgress?.(100, 'ស្កេនជោគជ័យតាម QR!')
        return {
          method: 'qr',
          code: matched?.code || code,
          name: matched?.name || name,
          unitPrice: matched?.unitPrice ?? payload.p,
          currency: matched?.currency ?? payload.cur,
          unit: matched?.unit ?? payload.u,
          rawText: `${code} - ${name}`,
          matchedProduct: matched,
        }
      }

      // Plain QR or 1D Barcode (e.g. SKU / EAN)
      const matched = findMatchingStockProduct(products, detected.raw, '')
      options.onProgress?.(100, 'ស្កេនលេខកូដជោគជ័យ!')
      return {
        method: detected.method,
        code: matched?.code || detected.raw.toUpperCase(),
        name: matched?.name || '',
        unitPrice: matched?.unitPrice,
        currency: matched?.currency,
        unit: matched?.unit,
        rawText: detected.raw,
        matchedProduct: matched,
      }
    }
  }

  // Step 2: OCR text recognition (Khmer + English) directly from image
  options.onProgress?.(20, 'កំពុងផ្ទុកប្រព័ន្ធអានអក្សរខ្មែរ/អង់គ្លេស (OCR)...')

  const { createWorker } = await import('tesseract.js')
  const langs = options.ocrLang === 'khm+eng' ? ['khm', 'eng'] : ['eng']

  const worker = await createWorker(langs, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        const pct = Math.min(95, 35 + Math.round(m.progress * 60))
        options.onProgress?.(pct, `កំពុងអានឈ្មោះ និងលេខកូដលើរូបភាព... ${pct}%`)
      } else if (m.status && m.status.includes('loading')) {
        options.onProgress?.(28, 'កំពុងទាញទិន្នន័យភាសាអានអក្សរ (លើកដំបូង)...')
      }
    },
  })

  try {
    const {
      data: { text },
    } = await worker.recognize(imageDataUrl)

    const parsed = parseOcrProductText(text || '')
    const matched = findMatchingStockProduct(products, parsed.code, parsed.name)

    options.onProgress?.(100, 'អានទិន្នន័យលើរូបភាពរួចរាល់!')
    return {
      method: 'ocr',
      code: matched?.code || parsed.code,
      name: matched?.name || parsed.name,
      unitPrice: matched?.unitPrice ?? parsed.unitPrice,
      currency: matched?.currency ?? parsed.currency,
      unit: matched?.unit,
      rawText: (text || '').trim(),
      matchedProduct: matched,
    }
  } finally {
    await worker.terminate()
  }
}
