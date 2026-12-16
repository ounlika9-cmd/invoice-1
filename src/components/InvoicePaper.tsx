import React from 'react'
import {
  TEMPLATE_THEMES,
  type BusinessProfile,
  type InvoiceDoc,
  type TemplateConfig,
} from '../types/invoice'
import {
  calculateDocTotals,
  calculateItemAmount,
  formatInvoiceDate,
  formatMoney,
  formatMoneyNumber,
  formatQtyWithUnit,
  getCurrencySymbol,
} from '../utils/format'

interface InvoicePaperProps {
  doc: InvoiceDoc
  business: BusinessProfile
  template: TemplateConfig
  paperRef?: React.RefObject<HTMLDivElement | null>
}

export const InvoicePaper: React.FC<InvoicePaperProps> = ({
  doc,
  business,
  template,
  paperRef,
}) => {
  const theme = TEMPLATE_THEMES[template.themeId] ?? TEMPLATE_THEMES.rose
  const totals = calculateDocTotals(doc)
  const sym = getCurrencySymbol(doc.currency)
  const isQuotation = doc.type === 'quotation'
  const emptyRowCount = Math.max(0, template.minTableRows - doc.items.length)
  const fontClass = template.fontStyle === 'modern' ? 'font-invoice-modern' : 'font-invoice-classic'

  const borderStyle = `1px solid ${theme.border}`

  return (
    <div
      ref={paperRef}
      className={`invoice-paper-sheet ${fontClass} relative flex flex-col bg-white px-3.5 pt-5 pb-4 text-[#222222] shadow-2xl select-text sm:px-5 sm:pt-6`}
      style={{
        width: '100%',
        minHeight: '550px',
        boxSizing: 'border-box',
      }}
    >
      {/* Business Header */}
      <div className="flex flex-col items-center text-center">
        {template.showLogo && business.logoDataUrl && (
          <img
            src={business.logoDataUrl}
            alt="Business Logo"
            className="mb-1.5 h-11 w-auto max-w-[120px] object-contain"
          />
        )}

        <h1 className="text-[17px] font-bold leading-snug tracking-tight text-[#1E1E1E]">
          {business.name || 'ឈ្មោះអាជីវកម្ម'}
        </h1>

        {template.showBusinessType && business.businessType?.trim() && (
          <p className="mt-0.5 text-[10.5px] leading-snug text-[#4B5563]">
            {business.businessType}
          </p>
        )}

        {business.address?.trim() && (
          <p
            className="mt-0.5 text-[10.5px] leading-snug"
            style={{ color: theme.accent, opacity: 0.85 }}
          >
            {business.address}
          </p>
        )}

        {template.showOwnerPhone && business.phone?.trim() && (
          <p className="mt-0.5 text-[10.5px] font-medium leading-snug text-[#374151]">
            ទូរស័ព្ទ / Tel: {business.phone}
            {business.ownerName?.trim() ? ` (${business.ownerName})` : ''}
          </p>
        )}

        <div
          className="mt-2.5 mb-2.5 text-[13px] font-bold tracking-wide"
          style={{ color: theme.accent }}
        >
          {isQuotation ? 'សម្រង់តម្លៃ / QUOTATION' : 'វិក្កយបត្រ / INVOICE'}
        </div>
      </div>

      {/* Customer & Invoice Metadata Row */}
      <div className="mb-2 flex items-start justify-between gap-2 text-[9.5px] leading-[1.55] text-[#2A2A2A] sm:text-[10.5px]">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="truncate">
            <span className="text-[#444444]">អតិថិជន | Customer: </span>
            <span className="font-bold text-[#111111]">{doc.customerName || '-'}</span>
          </div>
          <div className="truncate">
            <span className="text-[#444444]">លេខទូរស័ព្ទ | Phone: </span>
            <span className="font-medium text-[#111111]">{doc.customerPhone?.trim() || '-'}</span>
          </div>
          {template.showCustomerAddress && doc.customerAddress?.trim() && (
            <div className="truncate">
              <span className="text-[#444444]">ទីតាំង | Address: </span>
              <span className="text-[#111111]">{doc.customerAddress}</span>
            </div>
          )}
        </div>

        <div className="shrink-0 space-y-0.5 text-right whitespace-nowrap">
          <div>
            <span className="text-[#444444]">កាលបរិច្ឆេទ | Date: </span>
            <span className="font-medium text-[#111111]">{formatInvoiceDate(doc.date)}</span>
          </div>
          <div>
            <span className="text-[#444444]">
              {isQuotation ? 'លេខ | Quote No: ' : 'វិក្កយបត្រ | Invoice No: '}
            </span>
            <span className="font-bold text-[#111111]">{doc.number}</span>
          </div>
        </div>
      </div>

      {/* Main Items Table + Attached Right Summary Block */}
      <div className="relative w-full">
        <table
          className="w-full border-collapse text-[9.5px] sm:text-[10.5px]"
          style={{ tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '7.5%' }} />
            <col style={{ width: '33.5%' }} />
            <col style={{ width: '19.5%' }} />
            <col style={{ width: '18.5%' }} />
            <col style={{ width: '21%' }} />
          </colgroup>

          <thead>
            <tr style={{ backgroundColor: theme.headerBg, color: theme.accent }}>
              <th
                className="py-1.5 px-1 text-center font-bold leading-[1.35]"
                style={{ border: borderStyle }}
              >
                <div>ល.រ</div>
                <div className="text-[9.5px]">No.</div>
              </th>
              <th
                className="py-1.5 px-1.5 text-center font-bold leading-[1.35]"
                style={{ border: borderStyle }}
              >
                <div>ឈ្មោះ និងបរិយាយទំនិញ</div>
                <div className="text-[9.5px]">Item &amp; Description</div>
              </th>
              <th
                className="py-1.5 px-1 text-center font-bold leading-[1.35]"
                style={{ border: borderStyle }}
              >
                <div>ចំនួន</div>
                <div className="text-[9.5px]">Qty</div>
              </th>
              <th
                className="py-1.5 px-1 text-center font-bold leading-[1.35]"
                style={{ border: borderStyle }}
              >
                <div>តម្លៃ</div>
                <div className="text-[9.5px]">Unit Price</div>
              </th>
              <th
                className="py-1.5 px-1 text-center font-bold leading-[1.35]"
                style={{ border: borderStyle }}
              >
                <div>សរុប</div>
                <div className="text-[9.5px]">Amount</div>
              </th>
            </tr>
          </thead>

          <tbody>
            {doc.items.map((item, idx) => {
              const lineAmount = calculateItemAmount(item)
              return (
                <tr key={item.id} className="align-top text-[#1E1E1E]">
                  <td
                    className="py-[4.5px] px-1 text-center"
                    style={{ borderLeft: borderStyle, borderRight: borderStyle }}
                  >
                    {idx + 1}
                  </td>
                  <td
                    className="py-[4.5px] px-1.5 text-left break-words"
                    style={{ borderRight: borderStyle }}
                  >
                    {item.name}
                  </td>
                  <td
                    className="py-[4.5px] px-1 text-center"
                    style={{ borderRight: borderStyle }}
                  >
                    {formatQtyWithUnit(item.qty, item.unit)}
                  </td>
                  <td
                    className="py-[4.5px] px-1.5"
                    style={{ borderRight: borderStyle }}
                  >
                    <div className="flex items-center justify-between gap-0.5 tabular-nums">
                      <span className="text-[#4B5563]">{sym}</span>
                      <span>{formatMoneyNumber(item.unitPrice, doc.currency)}</span>
                    </div>
                  </td>
                  <td
                    className="py-[4.5px] px-1.5"
                    style={{ borderRight: borderStyle }}
                  >
                    <div className="flex items-center justify-between gap-0.5 tabular-nums">
                      <span className="text-[#4B5563]">{sym}</span>
                      <span>{formatMoneyNumber(lineAmount, doc.currency)}</span>
                    </div>
                  </td>
                </tr>
              )
            })}

            {/* Filler rows to preserve crisp Cambodian receipt proportions */}
            {Array.from({ length: emptyRowCount }).map((_, idx) => (
              <tr key={`empty-${idx}`}>
                <td
                  className="h-[19px]"
                  style={{ borderLeft: borderStyle, borderRight: borderStyle }}
                />
                <td className="h-[19px]" style={{ borderRight: borderStyle }} />
                <td className="h-[19px]" style={{ borderRight: borderStyle }} />
                <td className="h-[19px]" style={{ borderRight: borderStyle }} />
                <td className="h-[19px]" style={{ borderRight: borderStyle }} />
              </tr>
            ))}

            {/* Closing bottom border of the items box */}
            <tr>
              <td colSpan={5} className="p-0" style={{ borderTop: borderStyle }} />
            </tr>

            {/* Summary Row 1: Subtotal */}
            <tr>
              <td colSpan={2} className="p-0 align-top" />
              <td
                colSpan={2}
                className="py-[5px] px-2 text-left text-[10px] font-medium text-[#222222]"
                style={{ borderLeft: borderStyle, borderRight: borderStyle, borderBottom: borderStyle }}
              >
                សរុប / Total Price
              </td>
              <td
                className="py-[5px] px-1.5 font-medium text-[#111111]"
                style={{ borderRight: borderStyle, borderBottom: borderStyle }}
              >
                <div className="flex items-center justify-between gap-0.5 tabular-nums">
                  <span className="text-[#4B5563]">{sym}</span>
                  <span>{formatMoneyNumber(totals.subtotal, doc.currency)}</span>
                </div>
              </td>
            </tr>

            {/* Optional Discount Row */}
            {totals.discountAmount > 0 && (
              <tr>
                <td colSpan={2} className="p-0" />
                <td
                  colSpan={2}
                  className="py-[5px] px-2 text-left text-[10px] text-[#222222]"
                  style={{ borderLeft: borderStyle, borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  បញ្ចុះតម្លៃ / Discount
                  {doc.discountType === 'percent' ? ` (${doc.discountValue}%)` : ''}
                </td>
                <td
                  className="py-[5px] px-1.5 text-[#B91C1C]"
                  style={{ borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  <div className="flex items-center justify-between gap-0.5 tabular-nums">
                    <span>-{sym}</span>
                    <span>{formatMoneyNumber(totals.discountAmount, doc.currency)}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* Delivery Fee Row */}
            {(totals.deliveryFee > 0 || !isQuotation) && (
              <tr>
                <td colSpan={2} className="p-0" />
                <td
                  colSpan={2}
                  className="py-[5px] px-2 text-left text-[10px] text-[#222222]"
                  style={{ borderLeft: borderStyle, borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  ថ្លៃដឹកជញ្ជូន / Delivery Fee
                </td>
                <td
                  className="py-[5px] px-1.5 text-[#111111]"
                  style={{ borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  <div className="flex items-center justify-between gap-0.5 tabular-nums">
                    <span className="text-[#4B5563]">{sym}</span>
                    <span>{formatMoneyNumber(totals.deliveryFee, doc.currency)}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* Grand Total Row */}
            <tr>
              <td colSpan={2} className="p-0" />
              <td
                colSpan={2}
                className="py-[5.5px] px-2 text-left text-[10.5px] font-bold text-[#111111]"
                style={{
                  borderLeft: borderStyle,
                  borderRight: borderStyle,
                  borderBottom: borderStyle,
                  backgroundColor: `${theme.headerBg}55`,
                }}
              >
                សរុបរួម / Sub Total
              </td>
              <td
                className="py-[5.5px] px-1.5 font-bold text-[#111111]"
                style={{
                  borderRight: borderStyle,
                  borderBottom: borderStyle,
                  backgroundColor: `${theme.headerBg}55`,
                }}
              >
                <div className="flex items-center justify-between gap-0.5 tabular-nums">
                  <span>{sym}</span>
                  <span>{formatMoneyNumber(totals.grandTotal, doc.currency)}</span>
                </div>
              </td>
            </tr>

            {/* Optional Dual-Currency Equivalent Row */}
            {template.showDualCurrency && (
              <tr>
                <td colSpan={2} className="p-0" />
                <td
                  colSpan={2}
                  className="py-[4px] px-2 text-left text-[9.5px] text-[#555555]"
                  style={{ borderLeft: borderStyle, borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  គិតជា {totals.secondaryCurrency === 'USD' ? 'ដុល្លារ' : 'រៀល'} (1$={doc.exchangeRate.toLocaleString()}៛)
                </td>
                <td
                  className="py-[4px] px-1.5 text-right text-[10px] font-semibold text-[#333333] tabular-nums"
                  style={{ borderRight: borderStyle, borderBottom: borderStyle }}
                >
                  ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Optional Lower-Left Zone: QR Code / Notes / Paid Stamp */}
        <div className="mt-2.5 flex items-end justify-between gap-3">
          <div className="flex items-end gap-3">
            {template.showQrCode && business.qrDataUrl && (
              <div className="flex flex-col items-center rounded border border-gray-200 p-1.5">
                <img
                  src={business.qrDataUrl}
                  alt="Payment QR"
                  className="h-20 w-20 object-contain"
                />
                {business.qrLabel && (
                  <span className="mt-1 max-w-[96px] text-center text-[8px] font-medium leading-tight text-gray-600">
                    {business.qrLabel}
                  </span>
                )}
              </div>
            )}

            {doc.notes?.trim() && (
              <div className="max-w-[230px] text-[9.5px] leading-relaxed text-[#555555]">
                <span className="font-semibold text-[#333333]">កំណត់សម្គាល់: </span>
                {doc.notes}
              </div>
            )}
          </div>

          {doc.status === 'paid' && template.showPaidStamp && !isQuotation && (
            <div
              className="pointer-events-none select-none rounded border-2 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase"
              style={{
                borderColor: '#15803D',
                color: '#15803D',
                transform: 'rotate(-6deg)',
                opacity: 0.85,
              }}
            >
              PAID • បានទូទាត់
            </div>
          )}
        </div>
      </div>

      {/* Bottom Footer matching reference screenshot */}
      <div className="mt-auto pt-6">
        <div className="flex items-center justify-between border-t border-gray-300 pt-2 text-[9.5px] text-[#333333]">
          <span>{business.footerEn || 'Thank you for support !'}</span>
          <span>{business.footerKm || 'សូមអរគុណចំពោះការគាំទ្រ !'}</span>
        </div>
      </div>
    </div>
  )
}
