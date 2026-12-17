export type Currency = 'KHR' | 'USD'
export type DocType = 'invoice' | 'quotation'
export type DocStatus = 'unpaid' | 'paid'
export type DiscountType = 'amount' | 'percent'
export type PaperSize = 'A4' | 'A5' | '80mm'
export type InvoiceLayoutId = 'modern' | 'corporate' | 'minimal' | 'classic' | 'card'
export type TemplateThemeId = 'blue' | 'sky' | 'navy' | 'emerald' | 'charcoal'
export type AppTab = 'documents' | 'products' | 'reports' | 'customers' | 'settings'

export interface BusinessProfile {
  name: string
  businessType: string // មុខងារ / ប្រភេទអាជីវកម្ម
  address: string // ទីតាំង
  ownerName: string // ឈ្មោះម្ចាស់អាជីវកម្ម
  phone: string // លេខទូរស័ព្ទម្ចាស់អាជីវកម្ម
  logoDataUrl?: string
  qrDataUrl?: string
  qrLabel: string
  footerEn: string
  footerKm: string
  defaultCurrency: Currency
  exchangeRate: number // 1 USD = X KHR
  invoicePrefix: string
  nextInvoiceNumber: number
  quotationPrefix: string
  nextQuotationNumber: number
  productCodePrefix: string
  nextProductCodeNumber: number
  defaultDeliveryFee: number
  quickUnits: string[]
}

export interface TemplateConfig {
  layoutId: InvoiceLayoutId
  themeId: TemplateThemeId
  paperSize: PaperSize // Always portrait orientation
  fontStyle: 'modern' | 'classic'
  showBusinessType: boolean
  showOwnerPhone: boolean
  showCustomerAddress: boolean
  showLogo: boolean
  showQrCode: boolean
  showItemImage: boolean
  showItemCode: boolean
  showPaidStamp: boolean
}

export interface Product {
  id: string
  code: string // លេខកូដអីវ៉ាន់ (SKU)
  name: string
  unit: string // ឯកតាលក់រាយ (ឧ. សន្លឹក, ដប, កញ្ចប់)
  unitPrice: number // តម្លៃលក់រាយ
  currency: Currency
  hasWholesale?: boolean // បើកមុខងារលក់ជាកេស / បោះដុំសម្រាប់ទំនិញដូចគ្នា
  wholesaleUnit?: string // ឯកតាដុំ (ឧ. កេស, ឡូ, បាវ)
  unitsPerCase?: number // ចំនួនរាយក្នុង ១ កេស (ឧ. 10, 12, 24)
  wholesalePrice?: number // តម្លៃលក់ ១ កេស
  stockQty: number // ចំនួនស្តុកសរុបគិតជាឯកតារាយ (Base unit)
  lowStockAlert?: number // ដាស់តឿនពេលស្តុកជិតអស់
  imageDataUrl?: string
  category?: string
  createdAt: string
}

export interface Customer {
  id: string
  name: string
  phone: string
  address: string
  note?: string
  createdAt: string
}

export interface InvoiceItem {
  id: string
  productId?: string
  code: string // លេខកូដអីវ៉ាន់
  imageDataUrl?: string // រូបភាពអីវ៉ាន់
  name: string
  qty: number
  unit: string
  unitPrice: number
  saleMode?: 'retail' | 'wholesale'
  stockDeductionFactor?: number // 1 សម្រាប់លក់រាយ ឬ unitsPerCase សម្រាប់លក់ជាកេស
}

export interface InvoiceDoc {
  id: string
  type: DocType
  number: string
  date: string // YYYY-MM-DD
  customerId?: string
  customerName: string
  customerPhone: string
  customerAddress?: string
  currency: Currency
  exchangeRate: number
  items: InvoiceItem[]
  discountType: DiscountType
  discountValue: number
  deliveryFee: number
  status: DocStatus
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface AppData {
  version: number
  business: BusinessProfile
  template: TemplateConfig
  products: Product[]
  customers: Customer[]
  documents: InvoiceDoc[]
}

export interface ThemePalette {
  id: TemplateThemeId
  nameKm: string
  nameEn: string
  primary: string // Main header/badge/total fill
  primaryDark: string
  secondary: string // Gold / accent stripe
  softBg: string // Subtle card tint
  border: string // Soft dividers
  badgeText: string
}

export const TEMPLATE_THEMES: Record<TemplateThemeId, ThemePalette> = {
  blue: {
    id: 'blue',
    nameKm: 'ខៀវ និងស (ដើម)',
    nameEn: 'Classic Blue',
    primary: '#1D4ED8',
    primaryDark: '#1E40AF',
    secondary: '#60A5FA',
    softBg: '#EFF6FF',
    border: '#CBD5E1',
    badgeText: '#1D4ED8',
  },
  sky: {
    id: 'sky',
    nameKm: 'ខៀវផ្ទៃមេឃ',
    nameEn: 'Sky Blue',
    primary: '#0284C7',
    primaryDark: '#0369A1',
    secondary: '#38BDF8',
    softBg: '#F0F9FF',
    border: '#CBD5E1',
    badgeText: '#0284C7',
  },
  navy: {
    id: 'navy',
    nameKm: 'ខៀវចាស់ប្រណីត',
    nameEn: 'Royal Navy',
    primary: '#1E3A8A',
    primaryDark: '#172554',
    secondary: '#3B82F6',
    softBg: '#EFF6FF',
    border: '#CBD5E1',
    badgeText: '#1E3A8A',
  },
  emerald: {
    id: 'emerald',
    nameKm: 'បៃតងមរកត',
    nameEn: 'Emerald',
    primary: '#0F766E',
    primaryDark: '#115E59',
    secondary: '#14B8A6',
    softBg: '#F0FDFA',
    border: '#CBD5E1',
    badgeText: '#0F766E',
  },
  charcoal: {
    id: 'charcoal',
    nameKm: 'ខ្មៅសាមញ្ញទំនើប',
    nameEn: 'Modern Charcoal',
    primary: '#1E293B',
    primaryDark: '#0F172A',
    secondary: '#3B82F6',
    softBg: '#F8FAFC',
    border: '#CBD5E1',
    badgeText: '#1E293B',
  },
}

export const INVOICE_LAYOUTS: Record<
  InvoiceLayoutId,
  { id: InvoiceLayoutId; nameKm: string; nameEn: string; descKm: string }
> = {
  modern: {
    id: 'modern',
    nameKm: 'ទំនើបប្រណីត',
    nameEn: 'Modern Studio',
    descKm: 'ក្បាលពីរផ្នែក ស្អាតទាន់សម័យ',
  },
  corporate: {
    id: 'corporate',
    nameKm: 'ក្រុមហ៊ុនផ្លូវការ',
    nameEn: 'Corporate Banner',
    descKm: 'ក្បាលពណ៌ពេញ ផ្លូវការសម្រាប់ក្រុមហ៊ុន',
  },
  minimal: {
    id: 'minimal',
    nameKm: 'សាមញ្ញសន្សំទឹកថ្នាំ',
    nameEn: 'Clean Minimal',
    descKm: 'ស្អាតស្រឡះ សន្សំទឹកថ្នាំព្រីន',
  },
  classic: {
    id: 'classic',
    nameKm: 'តារាងផ្លូវការកម្ពុជា',
    nameEn: 'Khmer Classic Grid',
    descKm: 'ក្បាលកណ្តាល តារាងបន្ទាត់ច្បាស់លាស់',
  },
  card: {
    id: 'card',
    nameKm: 'ហាងអនឡាញ & ដឹកជញ្ជូន',
    nameEn: 'Online Shop Card',
    descKm: 'បង្ហាញរូបទំនិញធំៗ ច្បាស់លើទូរស័ព្ទ',
  },
}

export const PAPER_SIZES: Record<
  PaperSize,
  { id: PaperSize; labelKm: string; dims: string; cssSize: string; maxWidthPx: number }
> = {
  A4: {
    id: 'A4',
    labelKm: 'ក្រដាស A4 បញ្ឈរ',
    dims: '210 × 297 mm',
    cssSize: 'A4 portrait',
    maxWidthPx: 595,
  },
  A5: {
    id: 'A5',
    labelKm: 'ក្រដាស A5 បញ្ឈរ',
    dims: '148 × 210 mm',
    cssSize: 'A5 portrait',
    maxWidthPx: 480,
  },
  '80mm': {
    id: '80mm',
    labelKm: 'ក្រដាសបង្កាន់ដៃ 80mm បញ្ឈរ',
    dims: '80 mm Portrait',
    cssSize: '80mm auto',
    maxWidthPx: 340,
  },
}
