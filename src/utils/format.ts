import type { Currency, InvoiceDoc, InvoiceItem } from '../types/invoice'

export function getCurrencySymbol(currency: Currency): string {
  return currency === 'KHR' ? '៛' : '$'
}

export function formatMoneyNumber(amount: number, currency: Currency): string {
  const safe = Number.isFinite(amount) ? amount : 0
  if (currency === 'KHR') {
    return Math.round(safe).toLocaleString('en-US')
  }
  return safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatMoney(amount: number, currency: Currency): string {
  const sym = getCurrencySymbol(currency)
  const num = formatMoneyNumber(amount, currency)
  return currency === 'KHR' ? `${num} ${sym}` : `${sym}${num}`
}

export function calculateItemAmount(item: Pick<InvoiceItem, 'qty' | 'unitPrice'>): number {
  const qty = Number(item.qty) || 0
  const price = Number(item.unitPrice) || 0
  return qty * price
}

export interface InvoiceTotals {
  subtotal: number
  discountAmount: number
  deliveryFee: number
  grandTotal: number
  secondaryCurrency: Currency
  secondaryGrandTotal: number
}

export function calculateDocTotals(doc: Pick<
  InvoiceDoc,
  'items' | 'discountType' | 'discountValue' | 'deliveryFee' | 'currency' | 'exchangeRate'
>): InvoiceTotals {
  const subtotal = doc.items.reduce((sum, item) => sum + calculateItemAmount(item), 0)
  const rawDiscountVal = Math.max(0, Number(doc.discountValue) || 0)
  const discountAmount =
    doc.discountType === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, rawDiscountVal)) / 100)
      : Math.min(subtotal, rawDiscountVal)
  const deliveryFee = Math.max(0, Number(doc.deliveryFee) || 0)
  const grandTotal = Math.max(0, subtotal - discountAmount + deliveryFee)

  const rate = doc.exchangeRate > 0 ? doc.exchangeRate : 4100
  const secondaryCurrency: Currency = doc.currency === 'KHR' ? 'USD' : 'KHR'
  const secondaryGrandTotal =
    doc.currency === 'KHR' ? grandTotal / rate : Math.round((grandTotal * rate) / 100) * 100

  return {
    subtotal,
    discountAmount,
    deliveryFee,
    grandTotal,
    secondaryCurrency,
    secondaryGrandTotal,
  }
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatInvoiceDate(isoDate: string): string {
  if (!isoDate) return '-'
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  const year = parts[0]
  const monthIdx = parseInt(parts[1], 10) - 1
  const day = parts[2].padStart(2, '0')
  const monthName = MONTHS_SHORT[monthIdx] ?? parts[1]
  return `${day} ${monthName} ${year}`
}

export function todayIsoDate(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatQtyWithUnit(qty: number, unit: string): string {
  const qtyText = Number.isInteger(qty) ? String(qty) : Number(qty.toFixed(2)).toString()
  const cleanUnit = unit.trim()
  return cleanUnit ? `${qtyText} ${cleanUnit}` : qtyText
}

/** Formats unified base-unit stock cleanly into Cases + Retail units (e.g. "3 កេស 23 សន្លឹក") */
export function formatStockBreakdown(
  stockQty: number,
  retailUnit: string,
  hasWholesale?: boolean,
  wholesaleUnit?: string,
  unitsPerCase?: number
): { primary: string; detail?: string } {
  const safeQty = Math.max(0, Math.floor(stockQty))
  const rUnit = retailUnit.trim()
  const wUnit = (wholesaleUnit || 'កេស').trim()
  const perCase = Math.max(0, Math.floor(unitsPerCase || 0))

  if (!hasWholesale || perCase <= 1) {
    return { primary: `${safeQty.toLocaleString()}${rUnit ? ` ${rUnit}` : ''}` }
  }

  const cases = Math.floor(safeQty / perCase)
  const remainder = safeQty % perCase

  if (cases === 0) {
    return {
      primary: `${remainder.toLocaleString()}${rUnit ? ` ${rUnit}` : ''}`,
      detail: `1 ${wUnit} = ${perCase} ${rUnit || 'រាយ'}`,
    }
  }

  const primary =
    remainder > 0
      ? `${cases.toLocaleString()} ${wUnit} ${remainder.toLocaleString()}${rUnit ? ` ${rUnit}` : ''}`
      : `${cases.toLocaleString()} ${wUnit}`

  return {
    primary,
    detail: `សរុប ${safeQty.toLocaleString()}${rUnit ? ` ${rUnit}` : ''} (1 ${wUnit} = ${perCase})`,
  }
}

export function formatDocNumber(prefix: string, num: number, pad = 4): string {
  return `${prefix}${String(num).padStart(pad, '0')}`
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}
