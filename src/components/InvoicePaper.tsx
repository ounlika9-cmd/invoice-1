import React from 'react'
import { MapPin, Package, Phone } from 'lucide-react'
import {
  PAPER_SIZES,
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
  formatQtyWithUnit,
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
  const theme = TEMPLATE_THEMES[template.themeId] ?? TEMPLATE_THEMES.emerald
  const paper = PAPER_SIZES[template.paperSize] ?? PAPER_SIZES.A4
  const totals = calculateDocTotals(doc)
  const isQuotation = doc.type === 'quotation'
  const isThermal = template.paperSize === '80mm'
  const isA5 = template.paperSize === 'A5'
  const fontClass = template.fontStyle === 'classic' ? 'font-invoice-classic' : 'font-invoice-modern'

  // Compact 80mm Thermal Portrait Receipt Layout
  if (isThermal) {
    return (
      <div
        ref={paperRef}
        className={`invoice-portrait-sheet ${fontClass} mx-auto flex flex-col bg-white text-slate-900 shadow-lg select-text`}
        style={{
          width: '100%',
          maxWidth: `${paper.maxWidthPx}px`,
          padding: '16px 14px',
          boxSizing: 'border-box',
        }}
      >
        <div
          className="mb-3 h-1.5 w-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})` }}
        />

        <div className="text-center">
          {template.showLogo && business.logoDataUrl && (
            <img
              src={business.logoDataUrl}
              alt="Logo"
              className="mx-auto mb-1.5 h-10 w-auto object-contain"
            />
          )}
          <h1 className="text-[14px] font-bold text-slate-900">{business.name}</h1>
          {template.showBusinessType && business.businessType && (
            <p className="mt-0.5 text-[9.5px] text-slate-600">{business.businessType}</p>
          )}
          {business.address && (
            <p className="mt-0.5 text-[9.5px] text-slate-500">{business.address}</p>
          )}
          {template.showOwnerPhone && business.phone && (
            <p className="mt-0.5 text-[10px] font-semibold text-slate-700">
              Tel: {business.phone}
            </p>
          )}
        </div>

        <div className="my-2.5 border-y border-dashed border-slate-300 py-1.5 text-center">
          <div className="text-[12px] font-bold tracking-wide" style={{ color: theme.primary }}>
            {isQuotation ? 'សម្រង់តម្លៃ / QUOTATION' : 'វិក្កយបត្រ / INVOICE'}
          </div>
          <div className="font-sku mt-0.5 text-[10px] font-semibold text-slate-700">
            #{doc.number} • {formatInvoiceDate(doc.date)}
          </div>
        </div>

        <div className="mb-2.5 space-y-0.5 text-[10px] text-slate-700">
          <div>
            <span className="text-slate-500">អតិថិជន: </span>
            <span className="font-bold text-slate-900">{doc.customerName}</span>
          </div>
          {doc.customerPhone && (
            <div>
              <span className="text-slate-500">ទូរស័ព្ទ: </span>
              <span className="font-medium text-slate-900">{doc.customerPhone}</span>
            </div>
          )}
        </div>

        <div className="divide-y divide-dashed divide-slate-200 border-y border-slate-300">
          {doc.items.map((item, idx) => {
            const amount = calculateItemAmount(item)
            return (
              <div key={item.id} className="flex items-start gap-2 py-2 text-[10px]">
                {template.showItemImage && item.imageDataUrl && (
                  <img
                    src={item.imageDataUrl}
                    alt={item.name}
                    className="h-8 w-8 shrink-0 rounded-md border border-slate-200 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">
                    {idx + 1}. {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[9.5px] text-slate-600">
                    <span>
                      {template.showItemCode && item.code ? `[${item.code}] ` : ''}
                      {formatQtyWithUnit(item.qty, item.unit)} ×{' '}
                      {formatMoney(item.unitPrice, doc.currency)}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatMoney(amount, doc.currency)}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-2.5 space-y-1 text-[10.5px]">
          <div className="flex justify-between text-slate-600">
            <span>សរុបរង / Subtotal</span>
            <span className="tabular-nums">{formatMoney(totals.subtotal, doc.currency)}</span>
          </div>
          {totals.discountAmount > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>បញ្ចុះតម្លៃ / Discount</span>
              <span className="tabular-nums">-{formatMoney(totals.discountAmount, doc.currency)}</span>
            </div>
          )}
          {totals.deliveryFee > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>ថ្លៃដឹកជញ្ជូន / Delivery</span>
              <span className="tabular-nums">{formatMoney(totals.deliveryFee, doc.currency)}</span>
            </div>
          )}
          <div
            className="mt-1.5 flex items-center justify-between rounded-lg px-2.5 py-2 text-[12px] font-bold text-white"
            style={{ backgroundColor: theme.primary }}
          >
            <span>សរុបរួម / TOTAL</span>
            <span className="tabular-nums">{formatMoney(totals.grandTotal, doc.currency)}</span>
          </div>
          {template.showDualCurrency && (
            <div className="text-right text-[9.5px] font-medium text-slate-500 tabular-nums">
              ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)} (1$=
              {doc.exchangeRate.toLocaleString()}៛)
            </div>
          )}
        </div>

        {template.showQrCode && business.qrDataUrl && (
          <div className="mt-3 flex flex-col items-center">
            <img src={business.qrDataUrl} alt="QR" className="h-24 w-24 rounded-lg border border-slate-200 p-1 object-contain" />
            <span className="mt-1 text-[8.5px] text-slate-500">{business.qrLabel}</span>
          </div>
        )}

        <div className="mt-3 border-t border-dashed border-slate-300 pt-2 text-center text-[9px] text-slate-500">
          <div className="font-medium text-slate-700">{business.footerKm}</div>
          <div>{business.footerEn}</div>
        </div>
      </div>
    )
  }

  // Executive Portrait Layout (A4 Portrait & A5 Portrait)
  const businessInitial = (business.name?.trim()?.[0] || 'K').toUpperCase()

  return (
    <div
      ref={paperRef}
      className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col overflow-hidden bg-white text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
      style={{
        width: '100%',
        maxWidth: `${paper.maxWidthPx}px`,
        minHeight: isA5 ? '640px' : '780px',
        boxSizing: 'border-box',
      }}
    >
      {/* Top Signature Dual-Tone Ribbon */}
      <div className="flex h-2 w-full">
        <div className="w-[72%]" style={{ backgroundColor: theme.primary }} />
        <div className="w-[28%]" style={{ backgroundColor: theme.secondary }} />
      </div>

      <div className={`flex flex-1 flex-col ${isA5 ? 'px-4 pt-4 pb-4' : 'px-4 pt-5 pb-5 sm:px-6 sm:pt-6'}`}>
        {/* Asymmetric Executive Header */}
        <div className="flex items-start justify-between gap-3">
          {/* Left: Business Identity */}
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {template.showLogo &&
              (business.logoDataUrl ? (
                <img
                  src={business.logoDataUrl}
                  alt="Business Logo"
                  className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[18px] font-extrabold text-white shadow-xs"
                  style={{ backgroundColor: theme.primary }}
                >
                  {businessInitial}
                </div>
              ))}

            <div className="min-w-0 flex-1">
              <h1
                className={`${
                  isA5 ? 'text-[14px]' : 'text-[15px] sm:text-[17px]'
                } font-bold leading-snug tracking-tight text-slate-900`}
              >
                {business.name || 'ឈ្មោះអាជីវកម្ម'}
              </h1>

              {template.showBusinessType && business.businessType?.trim() && (
                <p
                  className="mt-0.5 text-[9.5px] font-medium leading-snug sm:text-[10.5px]"
                  style={{ color: theme.primary }}
                >
                  {business.businessType}
                </p>
              )}

              <div className="mt-1 space-y-0.5 text-[9px] leading-snug text-slate-600 sm:text-[10px]">
                {business.address?.trim() && (
                  <div className="flex items-start gap-1">
                    <MapPin className="mt-0.5 h-2.5 w-2.5 shrink-0 text-slate-400" />
                    <span>{business.address}</span>
                  </div>
                )}
                {template.showOwnerPhone && business.phone?.trim() && (
                  <div className="flex items-center gap-1 font-medium text-slate-700">
                    <Phone className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                    <span>
                      {business.phone}
                      {business.ownerName?.trim() ? ` (${business.ownerName})` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Document Title & Metadata Badge */}
          <div className="shrink-0 text-right">
            <div
              className="inline-block rounded-lg px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white shadow-xs sm:text-[11.5px]"
              style={{ backgroundColor: theme.primary }}
            >
              {isQuotation ? 'សម្រង់តម្លៃ • QUOTE' : 'វិក្កយបត្រ • INVOICE'}
            </div>

            <div className="font-sku mt-1.5 text-[12px] font-bold text-slate-900 sm:text-[13px]">
              #{doc.number}
            </div>
            <div className="text-[9.5px] text-slate-500 sm:text-[10px]">
              ថ្ងៃទី: <span className="font-medium text-slate-700">{formatInvoiceDate(doc.date)}</span>
            </div>

            {!isQuotation && template.showPaidStamp && (
              <div className="mt-1">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[8.5px] font-bold tracking-wider uppercase ${
                    doc.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                      : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                  }`}
                >
                  {doc.status === 'paid' ? 'PAID • បានទូទាត់' : 'UNPAID • មិនទាន់ទូទាត់'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Customer Info & Billing Strip */}
        <div
          className="mt-3.5 grid grid-cols-12 gap-2 rounded-xl border p-2.5 text-[9.5px] sm:p-3 sm:text-[10.5px]"
          style={{
            backgroundColor: theme.softBg,
            borderColor: theme.border,
            borderLeftWidth: '4px',
            borderLeftColor: theme.primary,
          }}
        >
          <div className="col-span-7 min-w-0 space-y-0.5">
            <div
              className="text-[8.5px] font-bold tracking-wider uppercase"
              style={{ color: theme.badgeText }}
            >
              អតិថិជន • BILL TO
            </div>
            <div className="truncate text-[11.5px] font-bold text-slate-900 sm:text-[12.5px]">
              {doc.customerName || '-'}
            </div>
            <div className="text-slate-700">
              ទូរស័ព្ទ: <span className="font-semibold text-slate-900">{doc.customerPhone?.trim() || '-'}</span>
            </div>
            {template.showCustomerAddress && doc.customerAddress?.trim() && (
              <div className="truncate text-slate-600">ទីតាំង: {doc.customerAddress}</div>
            )}
          </div>

          <div className="col-span-5 flex flex-col justify-between border-l border-slate-200/80 pl-2.5 text-right">
            <div>
              <div className="text-[8.5px] font-bold tracking-wider text-slate-500 uppercase">
                រូបិយប័ណ្ណ • CURRENCY
              </div>
              <div className="mt-0.5 font-bold text-slate-800">
                {doc.currency === 'KHR' ? 'ប្រាក់រៀល (KHR ៛)' : 'ដុល្លារ (USD $)'}
              </div>
            </div>
            <div className="mt-1 text-[9px] text-slate-500">
              អត្រាប្តូរប្រាក់: 1$ = {doc.exchangeRate.toLocaleString()} ៛
            </div>
          </div>
        </div>

        {/* Modern Product Table with Photo & SKU Item Code */}
        <div className="mt-3.5 overflow-hidden rounded-xl border" style={{ borderColor: theme.border }}>
          <table className="w-full border-collapse text-[9.5px] sm:text-[10.5px]" style={{ tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '6.5%' }} />
              <col style={{ width: '44.5%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '16.5%' }} />
              <col style={{ width: '18.5%' }} />
            </colgroup>

            <thead>
              <tr style={{ backgroundColor: theme.primary, color: '#ffffff' }}>
                <th className="py-2 px-1 text-center font-semibold">#</th>
                <th className="py-2 px-2 text-left font-semibold">
                  ទំនិញ {template.showItemCode ? 'និងលេខកូដ' : ''} / Product
                </th>
                <th className="py-2 px-1 text-center font-semibold">ចំនួន / Qty</th>
                <th className="py-2 px-1.5 text-right font-semibold">តម្លៃ / Price</th>
                <th className="py-2 px-2 text-right font-semibold">សរុប / Total</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {doc.items.map((item, idx) => {
                const lineAmount = calculateItemAmount(item)
                return (
                  <tr
                    key={item.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/75' : 'bg-white'}
                  >
                    <td className="py-2 px-1 text-center font-medium text-slate-500 align-middle">
                      {idx + 1}
                    </td>

                    <td className="py-2 px-2 align-middle">
                      <div className="flex items-center gap-2">
                        {template.showItemImage && (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:h-9 sm:w-9">
                            {item.imageDataUrl ? (
                              <img
                                src={item.imageDataUrl}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4 text-slate-300" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold leading-snug text-slate-900 break-words">
                            {item.name}
                          </div>
                          {template.showItemCode && item.code?.trim() && (
                            <span
                              className="font-sku mt-0.5 inline-block rounded px-1.5 py-[1px] text-[8.5px] font-semibold"
                              style={{
                                backgroundColor: theme.softBg,
                                color: theme.badgeText,
                                border: `1px solid ${theme.primary}30`,
                              }}
                            >
                              {item.code}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-2 px-1 text-center font-medium text-slate-700 align-middle">
                      {formatQtyWithUnit(item.qty, item.unit)}
                    </td>

                    <td className="py-2 px-1.5 text-right text-slate-700 tabular-nums align-middle">
                      {formatMoney(item.unitPrice, doc.currency)}
                    </td>

                    <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums align-middle">
                      {formatMoney(lineAmount, doc.currency)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Lower Split Section: Notes & QR (Left) + Totals Box (Right) */}
        <div className="avoid-break mt-4 grid grid-cols-12 items-start gap-3">
          {/* Left: Payment QR & Notes */}
          <div className="col-span-6 space-y-2">
            {template.showQrCode && business.qrDataUrl && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={business.qrDataUrl}
                  alt="Payment QR"
                  className="h-16 w-16 shrink-0 rounded-lg bg-white object-contain p-0.5"
                />
                <div className="text-[8.5px] leading-snug text-slate-600">
                  <div className="font-bold text-slate-800">ទូទាត់តាម QR</div>
                  <div>{business.qrLabel}</div>
                </div>
              </div>
            )}

            {doc.notes?.trim() && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-[9.5px] leading-relaxed text-slate-600">
                <div className="mb-0.5 text-[8.5px] font-bold tracking-wider text-slate-500 uppercase">
                  កំណត់សម្គាល់ • NOTE
                </div>
                {doc.notes}
              </div>
            )}
          </div>

          {/* Right: Summary Totals Card */}
          <div className="col-span-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="space-y-1.5 px-3 py-2.5 text-[10px]">
                <div className="flex items-center justify-between text-slate-600">
                  <span>សរុបរង / Subtotal</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatMoney(totals.subtotal, doc.currency)}
                  </span>
                </div>

                {totals.discountAmount > 0 && (
                  <div className="flex items-center justify-between text-rose-600">
                    <span>
                      បញ្ចុះតម្លៃ / Discount
                      {doc.discountType === 'percent' ? ` (${doc.discountValue}%)` : ''}
                    </span>
                    <span className="font-semibold tabular-nums">
                      -{formatMoney(totals.discountAmount, doc.currency)}
                    </span>
                  </div>
                )}

                {totals.deliveryFee > 0 && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>ថ្លៃដឹកជញ្ជូន / Delivery</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatMoney(totals.deliveryFee, doc.currency)}
                    </span>
                  </div>
                )}
              </div>

              {/* Bold Brand Grand Total Bar */}
              <div
                className="px-3 py-2.5 text-white"
                style={{ backgroundColor: theme.primary }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10.5px] font-semibold">សរុបរួម / Grand Total</span>
                  <span className="text-[13.5px] font-extrabold tabular-nums sm:text-[14.5px]">
                    {formatMoney(totals.grandTotal, doc.currency)}
                  </span>
                </div>
                {template.showDualCurrency && (
                  <div className="mt-0.5 text-right text-[9.5px] text-white/85 tabular-nums">
                    ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Optional Signatures Row */}
        {template.showSignatures && (
          <div className="avoid-break mt-auto pt-8">
            <div className="grid grid-cols-2 gap-6 px-4 text-center text-[9.5px] text-slate-500">
              <div>
                <div className="mx-auto mb-1.5 h-8 w-32 border-b border-dashed border-slate-300" />
                <div className="font-semibold text-slate-700">ហត្ថលេខាអ្នកទទួល</div>
                <div className="text-[8.5px]">Customer Signature</div>
              </div>
              <div>
                <div className="mx-auto mb-1.5 h-8 w-32 border-b border-dashed border-slate-300" />
                <div className="font-semibold text-slate-700">អ្នកចេញវិក្កយបត្រ</div>
                <div className="text-[8.5px]">Authorized Signature</div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Thank-You Strip */}
        <div
          className={`${template.showSignatures ? 'mt-5' : 'mt-auto pt-6'} flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-[9.5px] text-slate-500`}
        >
          <span className="font-medium text-slate-700">
            {business.footerKm || 'សូមអរគុណដែលបានគាំទ្រ!'}
          </span>
          <span>{business.footerEn || 'Thank you for your business!'}</span>
        </div>
      </div>
    </div>
  )
}
