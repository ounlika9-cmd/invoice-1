export type Currency = 'KHR' | 'USD'
export type DocType = 'invoice' | 'quotation'
export type DocStatus = 'unpaid' | 'paid'
export type DiscountType = 'amount' | 'percent'
export type TemplateThemeId = 'rose' | 'navy' | 'emerald' | 'amber' | 'slate' | 'purple'
export type AppTab = 'customers' | 'quotations' | 'invoices' | 'settings'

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
  defaultDeliveryFee: number
  quickUnits: string[]
}

export interface TemplateConfig {
  themeId: TemplateThemeId
  fontStyle: 'classic' | 'modern'
  showBusinessType: boolean
  showOwnerPhone: boolean
  showCustomerAddress: boolean
  showLogo: boolean
  showQrCode: boolean
  showDualCurrency: boolean
  showPaidStamp: boolean
  minTableRows: number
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
  customers: Customer[]
  documents: InvoiceDoc[]
}

export interface ThemePalette {
  id: TemplateThemeId
  nameKm: string
  nameEn: string
  accent: string // Title & header text
  headerBg: string // Table header fill
  border: string // Table border
  swatch: string // UI swatch color
}

export const TEMPLATE_THEMES: Record<TemplateThemeId, ThemePalette> = {
  rose: {
    id: 'rose',
    nameKm: 'ក្រហមស្រាល (ដើម)',
    nameEn: 'Classic Rose',
    accent: '#8E1C22',
    headerBg: '#F9DADC',
    border: '#AD5358',
    swatch: '#A62B31',
  },
  navy: {
    id: 'navy',
    nameKm: 'ខៀវរាជវង្ស',
    nameEn: 'Royal Navy',
    accent: '#1B3E73',
    headerBg: '#DCE8F8',
    border: '#5072A6',
    swatch: '#1E4C92',
  },
  emerald: {
    id: 'emerald',
    nameKm: 'បៃតងមរកត',
    nameEn: 'Emerald',
    accent: '#145A3E',
    headerBg: '#D8F1E5',
    border: '#468C6E',
    swatch: '#18754F',
  },
  amber: {
    id: 'amber',
    nameKm: 'មាសកក់ក្តៅ',
    nameEn: 'Warm Gold',
    accent: '#854D0E',
    headerBg: '#FEF0C7',
    border: '#B47B2B',
    swatch: '#B7791F',
  },
  purple: {
    id: 'purple',
    nameKm: 'ស្វាយប្រណីត',
    nameEn: 'Royal Plum',
    accent: '#5B2182',
    headerBg: '#EDE0F9',
    border: '#8A56B0',
    swatch: '#712B9E',
  },
  slate: {
    id: 'slate',
    nameKm: 'ប្រផេះសាមញ្ញ',
    nameEn: 'Minimal Slate',
    accent: '#1F2937',
    headerBg: '#E5E7EB',
    border: '#6B7280',
    swatch: '#374151',
  },
}
