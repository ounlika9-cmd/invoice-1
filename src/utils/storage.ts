import {
  APP_THEMES,
  INVOICE_LAYOUTS,
  TEMPLATE_THEMES,
  type AppData,
  type AppThemeId,
  type BusinessProfile,
  type InvoiceLayoutId,
  type TemplateConfig,
  type TemplateThemeId,
} from '../types/invoice'

const STORAGE_KEY = 'invoice_kh_data_v1'
const PREV_STORAGE_KEY = 'khmerbill_pro_data_v3'
const LEGACY_KEYS = ['khmer_invoice_app_data_v1', 'khmerbill_pro_data_v2']

export const DEFAULT_BUSINESS: BusinessProfile = {
  name: '',
  businessType: '',
  address: '',
  ownerName: '',
  phone: '',
  logoDataUrl: '',
  qrDataUrl: '',
  qrLabel: '',
  footerEn: 'Thank you for your business!',
  footerKm: 'សូមអរគុណចំពោះការគាំទ្រ!',
  defaultCurrency: 'KHR',
  exchangeRate: 4100,
  invoicePrefix: 'INV-',
  nextInvoiceNumber: 1,
  quotationPrefix: 'QT-',
  nextQuotationNumber: 1,
  productCodePrefix: 'P-',
  nextProductCodeNumber: 1,
  defaultDeliveryFee: 0,
  quickUnits: ['កេស', 'ប្រអប់', 'ដប', 'កញ្ចប់', 'គីឡូក្រាម', 'ឈុត', 'ដើម', 'គ្រាប់'],
}

export const DEFAULT_TEMPLATE: TemplateConfig = {
  layoutId: 'modern',
  themeId: 'blue',
  paperSize: 'A4',
  fontStyle: 'modern',
  showBusinessType: true,
  showOwnerPhone: true,
  showCustomerAddress: true,
  showLogo: true,
  showQrCode: true,
  showItemImage: true,
  showItemCode: true,
  showPaidStamp: true,
}

function normalizeThemeId(themeId?: string): TemplateThemeId {
  if (themeId && themeId in TEMPLATE_THEMES) {
    return themeId as TemplateThemeId
  }
  return 'blue'
}

function normalizeLayoutId(layoutId?: string): InvoiceLayoutId {
  if (layoutId && layoutId in INVOICE_LAYOUTS) {
    return layoutId as InvoiceLayoutId
  }
  return 'modern'
}

function normalizeProducts(raw: unknown): AppData['products'] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    const p = item as Partial<AppData['products'][number]>
    return {
      id: p.id || `prd_${Math.random().toString(36).slice(2, 8)}`,
      code: p.code || '',
      name: p.name || '',
      unit: p.unit || '',
      unitPrice: Number(p.unitPrice) || 0,
      currency: p.currency === 'USD' ? 'USD' : 'KHR',
      hasWholesale: Boolean(p.hasWholesale),
      wholesaleUnit: p.wholesaleUnit || 'កេស',
      unitsPerCase:
        Number.isFinite(Number(p.unitsPerCase)) && Number(p.unitsPerCase) > 0
          ? Math.floor(Number(p.unitsPerCase))
          : 10,
      wholesalePrice: Number.isFinite(Number(p.wholesalePrice)) ? Math.max(0, Number(p.wholesalePrice)) : 0,
      stockQty: Number.isFinite(Number(p.stockQty)) ? Math.max(0, Number(p.stockQty)) : 0,
      lowStockAlert: Number.isFinite(Number(p.lowStockAlert)) ? Math.max(0, Number(p.lowStockAlert)) : 5,
      imageDataUrl: p.imageDataUrl,
      category: p.category || '',
      createdAt: p.createdAt || new Date().toISOString(),
    }
  })
}

function normalizeAppThemeId(id?: string): AppThemeId {
  if (id && id in APP_THEMES) {
    return id as AppThemeId
  }
  return 'blue'
}

export function normalizeAppData(parsed: Partial<AppData>): AppData {
  return {
    version: 4,
    appThemeId: normalizeAppThemeId(parsed.appThemeId),
    business: { ...DEFAULT_BUSINESS, ...(parsed.business || {}) },
    template: {
      ...DEFAULT_TEMPLATE,
      ...(parsed.template || {}),
      layoutId: normalizeLayoutId(parsed.template?.layoutId),
      themeId: normalizeThemeId(parsed.template?.themeId),
    },
    products: normalizeProducts(parsed.products),
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    documents: Array.isArray(parsed.documents) ? parsed.documents : [],
  }
}

export function createEmptyData(): AppData {
  return {
    version: 4,
    appThemeId: 'blue',
    business: { ...DEFAULT_BUSINESS },
    template: { ...DEFAULT_TEMPLATE },
    products: [],
    customers: [],
    documents: [],
  }
}

export function loadAppData(): AppData {
  try {
    for (const oldKey of LEGACY_KEYS) {
      localStorage.removeItem(oldKey)
    }
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      // Preserve any real data saved in v3 while switching default theme cleanly to blue
      const prevRaw = localStorage.getItem(PREV_STORAGE_KEY)
      if (prevRaw) {
        localStorage.removeItem(PREV_STORAGE_KEY)
        const prevParsed = JSON.parse(prevRaw) as Partial<AppData>
        return {
          version: 4,
          appThemeId: 'blue',
          business: { ...DEFAULT_BUSINESS, ...(prevParsed.business || {}) },
          template: {
            ...DEFAULT_TEMPLATE,
            ...(prevParsed.template || {}),
            layoutId: normalizeLayoutId(prevParsed.template?.layoutId),
            themeId: 'blue',
          },
          products: normalizeProducts(prevParsed.products),
          customers: Array.isArray(prevParsed.customers) ? prevParsed.customers : [],
          documents: Array.isArray(prevParsed.documents) ? prevParsed.documents : [],
        }
      }
      return createEmptyData()
    }
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (!parsed || typeof parsed !== 'object') return createEmptyData()

    return {
      version: 4,
      appThemeId: normalizeAppThemeId(parsed.appThemeId),
      business: { ...DEFAULT_BUSINESS, ...(parsed.business || {}) },
      template: {
        ...DEFAULT_TEMPLATE,
        ...(parsed.template || {}),
        layoutId: normalizeLayoutId(parsed.template?.layoutId),
        themeId: normalizeThemeId(parsed.template?.themeId),
      },
      products: normalizeProducts(parsed.products),
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
    }
  } catch {
    return createEmptyData()
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (err) {
    console.error('Failed to persist app data:', err)
  }
}

/** Compress uploaded logo, QR, or product photo cleanly for fast offline storage */
export function compressImageFile(file: File, maxSize = 360, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width)
            width = maxSize
          } else {
            width = Math.round((width * maxSize) / height)
            height = maxSize
          }
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(reader.result as string)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
        resolve(canvas.toDataURL(mime, quality))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

export function exportBackupJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 10)
  a.href = url
  a.download = `invoice-kh-backup-${stamp}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function parseBackupJson(text: string): AppData {
  const parsed = JSON.parse(text) as Partial<AppData>
  if (!parsed || typeof parsed !== 'object' || !parsed.business || !Array.isArray(parsed.documents)) {
    throw new Error('ទម្រង់ឯកសារ Backup មិនត្រឹមត្រូវទេ')
  }
  return {
    version: 4,
    appThemeId: normalizeAppThemeId(parsed.appThemeId),
    business: { ...DEFAULT_BUSINESS, ...parsed.business },
    template: {
      ...DEFAULT_TEMPLATE,
      ...(parsed.template || {}),
      layoutId: normalizeLayoutId(parsed.template?.layoutId),
      themeId: normalizeThemeId(parsed.template?.themeId),
    },
    products: Array.isArray(parsed.products) ? parsed.products : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    documents: parsed.documents,
  }
}
