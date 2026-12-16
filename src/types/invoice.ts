export type Currency = 'KHR' | 'USD'
export type DocType = 'invoice' | 'quotation'
export type DocStatus = 'unpaid' | 'paid'
export type DiscountType = 'amount' | 'percent'
export type PaperSize = 'A4' | 'A5' | '80mm'
export type TemplateThemeId = 'emerald' | 'ocean' | 'indigo' | 'terracotta' | 'charcoal'
export type AppTab = 'documents' | 'products' | 'customers' | 'settings'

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
  showDualCurrency: boolean
  showPaidStamp: boolean
  showSignatures: boolean
}

export interface Product {
  id: string
  code: string // លេខកូដអីវ៉ាន់ (SKU)
  name: string
  unit: string
  unitPrice: number
  currency: Currency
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
  emerald: {
    id: 'emerald',
    nameKm: 'បៃតងត្បូងមរកត',
    nameEn: 'Khmer Emerald',
    primary: '#0F766E',
    primaryDark: '#115E59',
    secondary: '#D97706',
    softBg: '#F0FDFA',
    border: '#CBD5E1',
    badgeText: '#0F766E',
  },
  ocean: {
    id: 'ocean',
    nameKm: 'ខៀវសមុទ្រ',
    nameEn: 'Ocean Blue',
    primary: '#0369A1',
    primaryDark: '#075985',
    secondary: '#0EA5E9',
    softBg: '#F0F9FF',
    border: '#CBD5E1',
    badgeText: '#0369A1',
  },
  indigo: {
    id: 'indigo',
    nameKm: 'ស្វាយខៀវប្រណីត',
    nameEn: 'Executive Indigo',
    primary: '#3730A3',
    primaryDark: '#312E81',
    secondary: '#F59E0B',
    softBg: '#EEF2FF',
    border: '#CBD5E1',
    badgeText: '#3730A3',
  },
  terracotta: {
    id: 'terracotta',
    nameKm: 'ទឹកក្រូចដីឥដ្ឋ',
    nameEn: 'Warm Terracotta',
    primary: '#B45309',
    primaryDark: '#92400E',
    secondary: '#0F766E',
    softBg: '#FFFBEB',
    border: '#D6D3D1',
    badgeText: '#B45309',
  },
  charcoal: {
    id: 'charcoal',
    nameKm: 'ខ្មៅសាមញ្ញទំនើប',
    nameEn: 'Modern Charcoal',
    primary: '#1E293B',
    primaryDark: '#0F172A',
    secondary: '#10B981',
    softBg: '#F8FAFC',
    border: '#CBD5E1',
    badgeText: '#1E293B',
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
