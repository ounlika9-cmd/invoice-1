import type { AppData, BusinessProfile, Customer, InvoiceDoc, TemplateConfig } from '../types/invoice'

const STORAGE_KEY = 'khmer_invoice_app_data_v1'

export const DEFAULT_BUSINESS: BusinessProfile = {
  name: 'លក់បន្លែ ផ្សាបឹងកុក',
  businessType: 'បោះដុំ និងលក់រាយ បន្លែ សាច់ និងគ្រឿងទេសស្រស់ៗ',
  address: 'សង្កាត់បឹងកុក ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
  ownerName: '',
  phone: '012 345 678 / 096 789 012',
  logoDataUrl: '',
  qrDataUrl: '',
  qrLabel: 'ស្កេនទូទាត់ប្រាក់ / Scan to Pay',
  footerEn: 'Thank you for support !',
  footerKm: 'សូមអរគុណចំពោះការគាំទ្រ !',
  defaultCurrency: 'KHR',
  exchangeRate: 4100,
  invoicePrefix: 'PN-',
  nextInvoiceNumber: 24,
  quotationPrefix: 'QT-',
  nextQuotationNumber: 2,
  defaultDeliveryFee: 5000,
  quickUnits: ['គីឡូក្រាម', 'កញ្ចប់', 'កេស', 'ដប', 'គ្រាប់', 'ដើម', 'ឈុត', 'ប្រអប់', 'គីឡូ'],
}

export const DEFAULT_TEMPLATE: TemplateConfig = {
  themeId: 'rose',
  fontStyle: 'classic',
  showBusinessType: true,
  showOwnerPhone: true,
  showCustomerAddress: true,
  showLogo: true,
  showQrCode: true,
  showDualCurrency: false,
  showPaidStamp: true,
  minTableRows: 10,
}

export function createSeedData(): AppData {
  const now = new Date().toISOString()

  const customers: Customer[] = [
    {
      id: 'cust_englon',
      name: 'អេងលន់',
      phone: '012 889 900',
      address: 'ក្រុងកំពង់ចាម',
      note: 'អតិថិជនប្រចាំ បញ្ជាទិញរៀងរាល់ព្រឹក',
      createdAt: now,
    },
    {
      id: 'cust_dara',
      name: 'សុខ ដារ៉ា',
      phone: '096 445 566',
      address: 'ផ្សារធំ កំពង់ចាម',
      note: 'ទូទាត់តាម ABA',
      createdAt: now,
    },
    {
      id: 'cust_mlis',
      name: 'ភោជនីយដ្ឋាន ម្លិះ',
      phone: '017 223 344',
      address: 'មាត់ទន្លេ ក្រុងកំពង់ចាម',
      note: 'ត្រូវការសម្រង់តម្លៃរៀងរាល់សប្តាហ៍',
      createdAt: now,
    },
  ]

  const documents: InvoiceDoc[] = [
    {
      id: 'doc_pn0023',
      type: 'invoice',
      number: 'PN-0023',
      date: '2026-08-06',
      customerId: 'cust_englon',
      customerName: 'អេងលន់',
      customerPhone: '012 889 900',
      customerAddress: '',
      currency: 'KHR',
      exchangeRate: 4100,
      items: [
        { id: 'item_1', name: 'សាច់ជ្រូកបីជាន់', qty: 15, unit: 'គីឡូក្រាម', unitPrice: 17500 },
        { id: 'item_2', name: 'សាច់គោ', qty: 25, unit: 'គីឡូក្រាម', unitPrice: 39500 },
        { id: 'item_3', name: 'ព្រុយត្រីសាលមុន', qty: 10, unit: 'កញ្ចប់', unitPrice: 19000 },
        { id: 'item_4', name: 'ហ្គាស', qty: 40, unit: '', unitPrice: 1500 },
      ],
      discountType: 'amount',
      discountValue: 0,
      deliveryFee: 5000,
      status: 'unpaid',
      notes: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'doc_pn0022',
      type: 'invoice',
      number: 'PN-0022',
      date: '2026-08-05',
      customerId: 'cust_dara',
      customerName: 'សុខ ដារ៉ា',
      customerPhone: '096 445 566',
      customerAddress: 'ផ្សារធំ កំពង់ចាម',
      currency: 'USD',
      exchangeRate: 4100,
      items: [
        { id: 'item_5', name: 'បង្គាស្រស់លេខ១', qty: 8, unit: 'គីឡូក្រាម', unitPrice: 12.5 },
        { id: 'item_6', name: 'មឹកស្រស់', qty: 5, unit: 'គីឡូក្រាម', unitPrice: 9.0 },
        { id: 'item_7', name: 'បន្លែចម្រុះ', qty: 3, unit: 'កេស', unitPrice: 15.0 },
      ],
      discountType: 'percent',
      discountValue: 5,
      deliveryFee: 2.0,
      status: 'paid',
      notes: 'ទូទាត់រួចតាម ABA',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'doc_qt0001',
      type: 'quotation',
      number: 'QT-0001',
      date: '2026-08-06',
      customerId: 'cust_mlis',
      customerName: 'ភោជនីយដ្ឋាន ម្លិះ',
      customerPhone: '017 223 344',
      customerAddress: 'មាត់ទន្លេ ក្រុងកំពង់ចាម',
      currency: 'KHR',
      exchangeRate: 4100,
      items: [
        { id: 'item_8', name: 'សាច់គោស្រួយ', qty: 20, unit: 'គីឡូក្រាម', unitPrice: 42000 },
        { id: 'item_9', name: 'ឆ្អឹងជំនីជ្រូក', qty: 15, unit: 'គីឡូក្រាម', unitPrice: 22000 },
        { id: 'item_10', name: 'ស្ពៃក្តោប និងការ៉ុត', qty: 30, unit: 'គីឡូក្រាម', unitPrice: 4500 },
      ],
      discountType: 'amount',
      discountValue: 25000,
      deliveryFee: 0,
      status: 'unpaid',
      notes: 'តម្លៃមានសុពលភាព ៧ ថ្ងៃ',
      createdAt: now,
      updatedAt: now,
    },
  ]

  return {
    version: 1,
    business: { ...DEFAULT_BUSINESS },
    template: { ...DEFAULT_TEMPLATE },
    customers,
    documents,
  }
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeedData()
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (!parsed || typeof parsed !== 'object') return createSeedData()

    return {
      version: 1,
      business: { ...DEFAULT_BUSINESS, ...(parsed.business || {}) },
      template: { ...DEFAULT_TEMPLATE, ...(parsed.template || {}) },
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
    }
  } catch {
    return createSeedData()
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (err) {
    console.error('Failed to persist app data:', err)
  }
}

/** Compress uploaded logo or QR image before saving to localStorage */
export function compressImageFile(file: File, maxSize = 420): Promise<string> {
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
        resolve(canvas.toDataURL('image/png', 0.9))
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
  a.download = `khmer-invoice-backup-${stamp}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function parseBackupJson(text: string): AppData {
  const parsed = JSON.parse(text) as Partial<AppData>
  if (!parsed || typeof parsed !== 'object' || !parsed.business || !Array.isArray(parsed.documents)) {
    throw new Error('ទម្រង់ឯកសារ Backup មិនត្រឹមត្រូវទេ')
  }
  return {
    version: 1,
    business: { ...DEFAULT_BUSINESS, ...parsed.business },
    template: { ...DEFAULT_TEMPLATE, ...(parsed.template || {}) },
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    documents: parsed.documents,
  }
}
