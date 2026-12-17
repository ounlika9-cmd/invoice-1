import React from 'react'
import { MapPin, Package, Phone, Truck, User } from 'lucide-react'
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
  const theme = TEMPLATE_THEMES[template.themeId] ?? TEMPLATE_THEMES.blue
  const paper = PAPER_SIZES[template.paperSize] ?? PAPER_SIZES.A4
  const totals = calculateDocTotals(doc)
  const isQuotation = doc.type === 'quotation'
  const isThermal = template.paperSize === '80mm'
  const isA5 = template.paperSize === 'A5'
  const fontClass = template.fontStyle === 'classic' ? 'font-invoice-classic' : 'font-invoice-modern'
  const businessInitial = (business.name?.trim()?.[0] || 'I').toUpperCase()
  const docTitleKm = isQuotation ? 'សម្រង់តម្លៃ' : 'វិក្កយបត្រ'
  const docTitleEn = isQuotation ? 'QUOTATION' : 'INVOICE'

  const showImg = template.showItemImage
  const showCode = template.showItemCode

  // Dynamic column widths so Photo, Code, and Item Name each have their OWN dedicated crisp column
  const colWidths = {
    index: '5.5%',
    photo: showImg ? '11%' : '0%',
    code: showCode ? '13.5%' : '0%',
    name: showImg && showCode ? '28%' : showImg ? '41.5%' : showCode ? '39%' : '52.5%',
    qty: '11.5%',
    price: '14.5%',
    total: '16%',
  }

  const totalColCount = 5 + (showImg ? 1 : 0) + (showCode ? 1 : 0)
  const classicLeftBlankSpan = 2 + (showImg ? 1 : 0) + (showCode ? 1 : 0)

  // Shared Status Pill
  const renderStatusPill = (inverted = false) => {
    if (isQuotation || !template.showPaidStamp) return null
    const isPaid = doc.status === 'paid'
    if (inverted) {
      return (
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-[8.5px] font-bold tracking-wider uppercase ${
            isPaid
              ? 'bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300/60'
              : 'bg-white/20 text-white ring-1 ring-white/40'
          }`}
        >
          {isPaid ? 'PAID • បានទូទាត់' : 'UNPAID • មិនទាន់ទូទាត់'}
        </span>
      )
    }
    return (
      <span
        className={`inline-block rounded-full px-2 py-0.5 text-[8.5px] font-bold tracking-wider uppercase ${
          isPaid
            ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
            : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
        }`}
      >
        {isPaid ? 'PAID • បានទូទាត់' : 'UNPAID • មិនទាន់ទូទាត់'}
      </span>
    )
  }

  // Shared Footer Strip
  const renderFooter = () => (
    <div className="mt-auto pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-[9.5px] text-slate-500">
        <span className="font-medium text-slate-700">
          {business.footerKm || 'សូមអរគុណចំពោះការគាំទ្រ!'}
        </span>
        <span>{business.footerEn || 'Thank you for your business!'}</span>
      </div>
    </div>
  )

  // Shared QR & Notes Block
  const renderQrAndNotes = () => (
    <div className="space-y-2">
      {template.showQrCode && business.qrDataUrl && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
          <img
            src={business.qrDataUrl}
            alt="Payment QR"
            className="h-16 w-16 shrink-0 rounded-lg bg-white object-contain p-0.5"
          />
          <div className="text-[8.5px] leading-snug text-slate-600">
            <div className="font-bold text-slate-800">ទូទាត់តាម QR</div>
            <div>{business.qrLabel || 'Scan to Pay'}</div>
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
  )

  // Shared Dedicated Photo Cell
  const renderPhotoBox = (imageDataUrl?: string, alt = 'Item') => (
    <div className="mx-auto flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:h-9 sm:w-9">
      {imageDataUrl ? (
        <img src={imageDataUrl} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <Package className="h-3.5 w-3.5 text-slate-300" />
      )}
    </div>
  )

  // Shared Dedicated Code Badge
  const renderCodeBadge = (code?: string) =>
    code?.trim() ? (
      <span
        className="font-sku inline-block max-w-full truncate rounded px-1.5 py-0.5 text-[8.5px] font-bold sm:text-[9px]"
        style={{
          backgroundColor: theme.softBg,
          color: theme.badgeText,
          border: `1px solid ${theme.primary}30`,
        }}
      >
        {code}
      </span>
    ) : (
      <span className="text-slate-300">-</span>
    )

  // Shared Dynamic Colgroup for all tabular layouts
  const renderColGroup = () => (
    <colgroup>
      <col style={{ width: colWidths.index }} />
      {showImg && <col style={{ width: colWidths.photo }} />}
      {showCode && <col style={{ width: colWidths.code }} />}
      <col style={{ width: colWidths.name }} />
      <col style={{ width: colWidths.qty }} />
      <col style={{ width: colWidths.price }} />
      <col style={{ width: colWidths.total }} />
    </colgroup>
  )

  // ---------------------------------------------------------------------------
  // 0. 80mm THERMAL PORTRAIT RECEIPT
  // ---------------------------------------------------------------------------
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
          <h1 className="text-[14px] font-bold text-slate-900">
            {business.name || 'ឈ្មោះអាជីវកម្ម'}
          </h1>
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
            {docTitleKm} / {docTitleEn}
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
                {showImg && (
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                    {item.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Package className="h-4 w-4 text-slate-300" />
                      </div>
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {showCode && item.code && (
                    <div className="mb-0.5">
                      <span
                        className="font-sku rounded px-1.5 py-[1px] text-[8.5px] font-bold"
                        style={{ backgroundColor: theme.softBg, color: theme.primary }}
                      >
                        កូដ: {item.code}
                      </span>
                    </div>
                  )}
                  <div className="font-semibold text-slate-900">
                    {idx + 1}. {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[9.5px] text-slate-600">
                    <span>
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
            <img
              src={business.qrDataUrl}
              alt="QR"
              className="h-24 w-24 rounded-lg border border-slate-200 p-1 object-contain"
            />
            {business.qrLabel && (
              <span className="mt-1 text-[8.5px] text-slate-500">{business.qrLabel}</span>
            )}
          </div>
        )}

        <div className="mt-3 border-t border-dashed border-slate-300 pt-2 text-center text-[9px] text-slate-500">
          <div className="font-medium text-slate-700">{business.footerKm}</div>
          <div>{business.footerEn}</div>
        </div>
      </div>
    )
  }

  const sheetMinHeight = isA5 ? '640px' : '780px'
  const padClass = isA5 ? 'px-4 pt-4 pb-4' : 'px-4 pt-5 pb-5 sm:px-6 sm:pt-6'

  // ---------------------------------------------------------------------------
  // 2. CORPORATE BANNER TEMPLATE (ក្រុមហ៊ុនផ្លូវការ)
  // ---------------------------------------------------------------------------
  if (template.layoutId === 'corporate') {
    return (
      <div
        ref={paperRef}
        className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col overflow-hidden bg-white text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
        style={{ width: '100%', maxWidth: `${paper.maxWidthPx}px`, minHeight: sheetMinHeight }}
      >
        <div
          className={`${isA5 ? 'px-4 py-4' : 'px-5 py-5 sm:px-6'} text-white`}
          style={{
            background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {template.showLogo &&
                (business.logoDataUrl ? (
                  <img
                    src={business.logoDataUrl}
                    alt="Logo"
                    className="h-12 w-12 shrink-0 rounded-xl bg-white object-contain p-1 shadow-xs"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[18px] font-extrabold text-white ring-1 ring-white/30">
                    {businessInitial}
                  </div>
                ))}

              <div className="min-w-0 flex-1">
                <h1 className="text-[15.5px] font-bold leading-snug sm:text-[18px]">
                  {business.name || 'ឈ្មោះអាជីវកម្ម'}
                </h1>
                {template.showBusinessType && business.businessType?.trim() && (
                  <p className="mt-0.5 text-[9.5px] text-white/85 sm:text-[10.5px]">
                    {business.businessType}
                  </p>
                )}
                <div className="mt-1.5 space-y-0.5 text-[9px] text-white/80 sm:text-[10px]">
                  {business.address?.trim() && <div>{business.address}</div>}
                  {template.showOwnerPhone && business.phone?.trim() && (
                    <div className="font-semibold text-white">
                      ទូរស័ព្ទ: {business.phone}
                      {business.ownerName?.trim() ? ` (${business.ownerName})` : ''}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="text-[14px] font-extrabold tracking-wide sm:text-[16px]">
                {docTitleKm}
              </div>
              <div className="text-[9.5px] font-semibold tracking-[0.18em] text-white/75 uppercase">
                {docTitleEn}
              </div>
              <div className="font-sku mt-2 inline-block rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-bold ring-1 ring-white/25">
                #{doc.number}
              </div>
              <div className="mt-1">{renderStatusPill(true)}</div>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col px-4 pt-4 pb-5 sm:px-6">
          <div className="grid grid-cols-12 gap-2.5 text-[9.5px] sm:text-[10.5px]">
            <div className="col-span-7 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div
                className="text-[8.5px] font-bold tracking-wider uppercase"
                style={{ color: theme.primary }}
              >
                ព័ត៌មានអតិថិជន • CUSTOMER
              </div>
              <div className="mt-0.5 text-[11.5px] font-bold text-slate-900">
                {doc.customerName || '-'}
              </div>
              <div className="mt-0.5 text-slate-700">
                ទូរស័ព្ទ: <span className="font-semibold">{doc.customerPhone || '-'}</span>
              </div>
              {template.showCustomerAddress && doc.customerAddress?.trim() && (
                <div className="text-slate-600">ទីតាំង: {doc.customerAddress}</div>
              )}
            </div>

            <div className="col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-right">
              <div
                className="text-[8.5px] font-bold tracking-wider uppercase"
                style={{ color: theme.primary }}
              >
                ព័ត៌មានឯកសារ • DETAILS
              </div>
              <div className="mt-0.5 text-slate-700">
                ថ្ងៃទី: <span className="font-bold text-slate-900">{formatInvoiceDate(doc.date)}</span>
              </div>
              <div className="mt-0.5 text-slate-700">
                រូបិយប័ណ្ណ: <span className="font-bold">{doc.currency}</span>
              </div>
              <div className="text-[9px] text-slate-500">
                1$ = {doc.exchangeRate.toLocaleString()} ៛
              </div>
            </div>
          </div>

          {/* Separate Photo, Code, and Item Name Columns */}
          <div className="mt-3.5 overflow-hidden rounded-lg border border-slate-300">
            <table className="w-full border-collapse text-[9px] sm:text-[10px]" style={{ tableLayout: 'fixed' }}>
              {renderColGroup()}
              <thead>
                <tr style={{ backgroundColor: theme.softBg, color: theme.primaryDark }}>
                  <th className="border-b border-r border-slate-300 py-2 px-0.5 text-center font-bold">#</th>
                  {showImg && (
                    <th className="border-b border-r border-slate-300 py-2 px-1 text-center font-bold">
                      រូបភាព
                    </th>
                  )}
                  {showCode && (
                    <th className="border-b border-r border-slate-300 py-2 px-1 text-center font-bold">
                      លេខកូដ
                    </th>
                  )}
                  <th className="border-b border-r border-slate-300 py-2 px-1.5 text-left font-bold">
                    ឈ្មោះទំនិញ
                  </th>
                  <th className="border-b border-r border-slate-300 py-2 px-1 text-center font-bold">
                    ចំនួន
                  </th>
                  <th className="border-b border-r border-slate-300 py-2 px-1 text-right font-bold">
                    តម្លៃ
                  </th>
                  <th className="border-b border-slate-300 py-2 px-1.5 text-right font-bold">
                    សរុប
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {doc.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border-r border-slate-200 py-1.5 px-0.5 text-center text-slate-500 align-middle">
                      {idx + 1}
                    </td>
                    {showImg && (
                      <td className="border-r border-slate-200 py-1.5 px-1 text-center align-middle">
                        {renderPhotoBox(item.imageDataUrl, item.name)}
                      </td>
                    )}
                    {showCode && (
                      <td className="border-r border-slate-200 py-1.5 px-1 text-center align-middle">
                        {renderCodeBadge(item.code)}
                      </td>
                    )}
                    <td className="border-r border-slate-200 py-1.5 px-1.5 font-semibold text-slate-900 break-words align-middle">
                      {item.name}
                    </td>
                    <td className="border-r border-slate-200 py-1.5 px-1 text-center text-slate-700 align-middle">
                      {formatQtyWithUnit(item.qty, item.unit)}
                    </td>
                    <td className="border-r border-slate-200 py-1.5 px-1 text-right text-slate-700 tabular-nums align-middle">
                      {formatMoney(item.unitPrice, doc.currency)}
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-bold text-slate-900 tabular-nums align-middle">
                      {formatMoney(calculateItemAmount(item), doc.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="avoid-break mt-4 grid grid-cols-12 items-start gap-3">
            <div className="col-span-6">{renderQrAndNotes()}</div>
            <div className="col-span-6 overflow-hidden rounded-lg border border-slate-300">
              <div className="space-y-1.5 bg-white px-3 py-2.5 text-[10px]">
                <div className="flex justify-between text-slate-600">
                  <span>សរុបរង / Subtotal</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatMoney(totals.subtotal, doc.currency)}
                  </span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>បញ្ចុះតម្លៃ / Discount</span>
                    <span className="font-semibold tabular-nums">
                      -{formatMoney(totals.discountAmount, doc.currency)}
                    </span>
                  </div>
                )}
                {totals.deliveryFee > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>ថ្លៃដឹកជញ្ជូន / Delivery</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatMoney(totals.deliveryFee, doc.currency)}
                    </span>
                  </div>
                )}
              </div>
              <div
                className="border-t-2 px-3 py-2.5"
                style={{ borderColor: theme.primary, backgroundColor: theme.softBg }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-slate-800">សរុបរួម / TOTAL</span>
                  <span
                    className="text-[14px] font-extrabold tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {formatMoney(totals.grandTotal, doc.currency)}
                  </span>
                </div>
                {template.showDualCurrency && (
                  <div className="mt-0.5 text-right text-[9.5px] font-medium text-slate-500 tabular-nums">
                    ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {renderFooter()}
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // 3. CLEAN MINIMALIST TEMPLATE (សាមញ្ញសន្សំទឹកថ្នាំ)
  // ---------------------------------------------------------------------------
  if (template.layoutId === 'minimal') {
    return (
      <div
        ref={paperRef}
        className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col bg-white text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
        style={{ width: '100%', maxWidth: `${paper.maxWidthPx}px`, minHeight: sheetMinHeight }}
      >
        <div className={`flex flex-1 flex-col ${padClass}`}>
          <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div className="min-w-0 flex-1">
              <div
                className="text-[10px] font-bold tracking-[0.2em] uppercase"
                style={{ color: theme.primary }}
              >
                {docTitleEn} • {docTitleKm}
              </div>
              <div className="mt-1 flex items-center gap-2.5">
                {template.showLogo && business.logoDataUrl && (
                  <img
                    src={business.logoDataUrl}
                    alt="Logo"
                    className="h-9 w-9 rounded-lg object-contain"
                  />
                )}
                <h1 className="text-[17px] font-extrabold tracking-tight text-slate-900 sm:text-[19px]">
                  {business.name || 'ឈ្មោះអាជីវកម្ម'}
                </h1>
              </div>
              {template.showBusinessType && business.businessType && (
                <p className="mt-0.5 text-[10px] text-slate-500">{business.businessType}</p>
              )}
            </div>

            <div className="shrink-0 text-right">
              <div className="font-sku text-[14px] font-extrabold text-slate-900">
                #{doc.number}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                {formatInvoiceDate(doc.date)}
              </div>
              <div className="mt-1">{renderStatusPill()}</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-12 gap-3 text-[9.5px] sm:text-[10.5px]">
            <div className="col-span-6 space-y-0.5">
              <div className="text-[8.5px] font-bold tracking-widest text-slate-400 uppercase">
                BILL TO • អតិថិជន
              </div>
              <div className="text-[11.5px] font-bold text-slate-900">
                {doc.customerName || '-'}
              </div>
              {doc.customerPhone && (
                <div className="text-slate-600">Tel: {doc.customerPhone}</div>
              )}
              {template.showCustomerAddress && doc.customerAddress && (
                <div className="text-slate-500">{doc.customerAddress}</div>
              )}
            </div>

            <div className="col-span-6 space-y-0.5 text-right">
              <div className="text-[8.5px] font-bold tracking-widest text-slate-400 uppercase">
                FROM • ព័ត៌មានហាង
              </div>
              {template.showOwnerPhone && business.phone && (
                <div className="font-semibold text-slate-800">Tel: {business.phone}</div>
              )}
              {business.address && <div className="text-slate-500">{business.address}</div>}
              <div className="text-[9px] text-slate-400">
                Rate: 1$ = {doc.exchangeRate.toLocaleString()} ៛
              </div>
            </div>
          </div>

          {/* Separate Photo, Code, and Item Name Columns */}
          <table
            className="mt-5 w-full border-collapse text-[9px] sm:text-[10px]"
            style={{ tableLayout: 'fixed' }}
          >
            {renderColGroup()}
            <thead>
              <tr className="border-y border-slate-300 text-[8.5px] font-bold tracking-wider text-slate-500 uppercase sm:text-[9px]">
                <th className="py-2 text-center">#</th>
                {showImg && <th className="py-2 text-center">រូបភាព</th>}
                {showCode && <th className="py-2 text-center">លេខកូដ</th>}
                <th className="py-2 px-1.5 text-left">ឈ្មោះទំនិញ</th>
                <th className="py-2 text-center">ចំនួន</th>
                <th className="py-2 text-right">តម្លៃ</th>
                <th className="py-2 text-right">សរុប</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doc.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2 text-center text-slate-400 align-middle">{idx + 1}</td>
                  {showImg && (
                    <td className="py-2 px-0.5 text-center align-middle">
                      {renderPhotoBox(item.imageDataUrl, item.name)}
                    </td>
                  )}
                  {showCode && (
                    <td className="py-2 px-0.5 text-center align-middle">
                      {renderCodeBadge(item.code)}
                    </td>
                  )}
                  <td className="py-2 px-1.5 font-semibold text-slate-900 break-words align-middle">
                    {item.name}
                  </td>
                  <td className="py-2 text-center text-slate-700 align-middle">
                    {formatQtyWithUnit(item.qty, item.unit)}
                  </td>
                  <td className="py-2 text-right text-slate-600 tabular-nums align-middle">
                    {formatMoney(item.unitPrice, doc.currency)}
                  </td>
                  <td className="py-2 text-right font-bold text-slate-900 tabular-nums align-middle">
                    {formatMoney(calculateItemAmount(item), doc.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="avoid-break mt-4 grid grid-cols-12 items-start gap-4 border-t border-slate-200 pt-3.5">
            <div className="col-span-6">{renderQrAndNotes()}</div>
            <div className="col-span-6 space-y-1.5 text-[10px]">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal / សរុបរង</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {formatMoney(totals.subtotal, doc.currency)}
                </span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount / បញ្ចុះតម្លៃ</span>
                  <span className="tabular-nums">-{formatMoney(totals.discountAmount, doc.currency)}</span>
                </div>
              )}
              {totals.deliveryFee > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Delivery / ដឹកជញ្ជូន</span>
                  <span className="text-slate-800 tabular-nums">
                    {formatMoney(totals.deliveryFee, doc.currency)}
                  </span>
                </div>
              )}
              <div
                className="mt-2 flex items-baseline justify-between border-t-2 pt-2"
                style={{ borderColor: theme.primary }}
              >
                <span className="text-[11px] font-bold text-slate-900">សរុបរួម / Total</span>
                <span
                  className="text-[16px] font-extrabold tabular-nums"
                  style={{ color: theme.primary }}
                >
                  {formatMoney(totals.grandTotal, doc.currency)}
                </span>
              </div>
              {template.showDualCurrency && (
                <div className="text-right text-[9.5px] text-slate-500 tabular-nums">
                  ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                </div>
              )}
            </div>
          </div>

          {renderFooter()}
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // 4. KHMER CLASSIC GRID TEMPLATE (តារាងផ្លូវការកម្ពុជា)
  // ---------------------------------------------------------------------------
  if (template.layoutId === 'classic') {
    const gridBorder = `1px solid ${theme.primary}88`
    const fillerCount = Math.max(0, 7 - doc.items.length)

    return (
      <div
        ref={paperRef}
        className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col bg-white text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
        style={{ width: '100%', maxWidth: `${paper.maxWidthPx}px`, minHeight: sheetMinHeight }}
      >
        <div className={`flex flex-1 flex-col ${padClass}`}>
          <div className="flex flex-col items-center text-center">
            {template.showLogo && business.logoDataUrl && (
              <img
                src={business.logoDataUrl}
                alt="Logo"
                className="mb-1.5 h-11 w-auto max-w-[120px] object-contain"
              />
            )}
            <h1 className="text-[17px] font-extrabold text-slate-900 sm:text-[19px]">
              {business.name || 'ឈ្មោះអាជីវកម្ម'}
            </h1>
            {template.showBusinessType && business.businessType && (
              <p className="mt-0.5 text-[10px] font-medium text-slate-600">
                {business.businessType}
              </p>
            )}
            {business.address && (
              <p className="mt-0.5 text-[9.5px] text-slate-600">{business.address}</p>
            )}
            {template.showOwnerPhone && business.phone && (
              <p className="mt-0.5 text-[10px] font-semibold text-slate-800">
                ទូរស័ព្ទ / Tel: {business.phone}
                {business.ownerName?.trim() ? ` (${business.ownerName})` : ''}
              </p>
            )}

            <div
              className="mt-2.5 mb-2.5 inline-block border-b-2 pb-0.5 text-[13.5px] font-extrabold tracking-wide"
              style={{ color: theme.primary, borderColor: theme.primary }}
            >
              {docTitleKm} / {docTitleEn}
            </div>
          </div>

          <div className="mb-2 flex items-start justify-between gap-2 text-[9.5px] leading-relaxed text-slate-700 sm:text-[10.5px]">
            <div className="min-w-0 flex-1">
              <div className="truncate">
                អតិថិជន | Customer: <strong className="text-slate-900">{doc.customerName || '-'}</strong>
              </div>
              <div className="truncate">
                លេខទូរស័ព្ទ | Phone: <strong className="text-slate-900">{doc.customerPhone || '-'}</strong>
              </div>
              {template.showCustomerAddress && doc.customerAddress && (
                <div className="truncate">ទីតាំង | Address: {doc.customerAddress}</div>
              )}
            </div>
            <div className="shrink-0 text-right whitespace-nowrap">
              <div>
                កាលបរិច្ឆេទ | Date: <strong className="text-slate-900">{formatInvoiceDate(doc.date)}</strong>
              </div>
              <div>
                លេខ | No: <strong className="font-sku text-slate-900">{doc.number}</strong>
              </div>
              <div className="mt-0.5">{renderStatusPill()}</div>
            </div>
          </div>

          {/* Structured Khmer Boxed Table with Separate Photo & Code Columns */}
          <table
            className="w-full border-collapse text-[9px] sm:text-[10px]"
            style={{ tableLayout: 'fixed' }}
          >
            {renderColGroup()}
            <thead>
              <tr style={{ backgroundColor: theme.softBg, color: theme.primaryDark }}>
                <th className="py-1.5 px-0.5 text-center font-bold" style={{ border: gridBorder }}>
                  ល.រ<div className="text-[8px]">No.</div>
                </th>
                {showImg && (
                  <th className="py-1.5 px-0.5 text-center font-bold" style={{ border: gridBorder }}>
                    រូបភាព<div className="text-[8px]">Photo</div>
                  </th>
                )}
                {showCode && (
                  <th className="py-1.5 px-0.5 text-center font-bold" style={{ border: gridBorder }}>
                    លេខកូដ<div className="text-[8px]">Code</div>
                  </th>
                )}
                <th className="py-1.5 px-1.5 text-center font-bold" style={{ border: gridBorder }}>
                  ឈ្មោះទំនិញ<div className="text-[8px]">Item</div>
                </th>
                <th className="py-1.5 px-0.5 text-center font-bold" style={{ border: gridBorder }}>
                  ចំនួន<div className="text-[8px]">Qty</div>
                </th>
                <th className="py-1.5 px-1 text-center font-bold" style={{ border: gridBorder }}>
                  តម្លៃ<div className="text-[8px]">Price</div>
                </th>
                <th className="py-1.5 px-1 text-center font-bold" style={{ border: gridBorder }}>
                  សរុប<div className="text-[8px]">Amount</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((item, idx) => (
                <tr key={item.id}>
                  <td
                    className="py-1.5 px-0.5 text-center align-middle"
                    style={{
                      borderLeft: gridBorder,
                      borderRight: gridBorder,
                      borderBottom: `1px solid ${theme.primary}25`,
                    }}
                  >
                    {idx + 1}
                  </td>
                  {showImg && (
                    <td
                      className="py-1.5 px-0.5 text-center align-middle"
                      style={{
                        borderRight: gridBorder,
                        borderBottom: `1px solid ${theme.primary}25`,
                      }}
                    >
                      {renderPhotoBox(item.imageDataUrl, item.name)}
                    </td>
                  )}
                  {showCode && (
                    <td
                      className="py-1.5 px-0.5 text-center align-middle"
                      style={{
                        borderRight: gridBorder,
                        borderBottom: `1px solid ${theme.primary}25`,
                      }}
                    >
                      {renderCodeBadge(item.code)}
                    </td>
                  )}
                  <td
                    className="py-1.5 px-1.5 font-semibold text-slate-900 break-words align-middle"
                    style={{
                      borderRight: gridBorder,
                      borderBottom: `1px solid ${theme.primary}25`,
                    }}
                  >
                    {item.name}
                  </td>
                  <td
                    className="py-1.5 px-0.5 text-center align-middle"
                    style={{
                      borderRight: gridBorder,
                      borderBottom: `1px solid ${theme.primary}25`,
                    }}
                  >
                    {formatQtyWithUnit(item.qty, item.unit)}
                  </td>
                  <td
                    className="py-1.5 px-1 text-right tabular-nums align-middle"
                    style={{
                      borderRight: gridBorder,
                      borderBottom: `1px solid ${theme.primary}25`,
                    }}
                  >
                    {formatMoney(item.unitPrice, doc.currency)}
                  </td>
                  <td
                    className="py-1.5 px-1 text-right font-bold tabular-nums align-middle"
                    style={{
                      borderRight: gridBorder,
                      borderBottom: `1px solid ${theme.primary}25`,
                    }}
                  >
                    {formatMoney(calculateItemAmount(item), doc.currency)}
                  </td>
                </tr>
              ))}

              {Array.from({ length: fillerCount }).map((_, idx) => (
                <tr key={`fill-${idx}`}>
                  <td className="h-[22px]" style={{ borderLeft: gridBorder, borderRight: gridBorder }} />
                  {showImg && <td className="h-[22px]" style={{ borderRight: gridBorder }} />}
                  {showCode && <td className="h-[22px]" style={{ borderRight: gridBorder }} />}
                  <td className="h-[22px]" style={{ borderRight: gridBorder }} />
                  <td className="h-[22px]" style={{ borderRight: gridBorder }} />
                  <td className="h-[22px]" style={{ borderRight: gridBorder }} />
                  <td className="h-[22px]" style={{ borderRight: gridBorder }} />
                </tr>
              ))}

              <tr>
                <td colSpan={totalColCount} className="p-0" style={{ borderTop: gridBorder }} />
              </tr>

              <tr>
                <td colSpan={classicLeftBlankSpan} className="p-0" />
                <td
                  colSpan={2}
                  className="py-1.5 px-2 text-left font-medium text-slate-700"
                  style={{ borderLeft: gridBorder, borderRight: gridBorder, borderBottom: gridBorder }}
                >
                  សរុបរង / Subtotal
                </td>
                <td
                  className="py-1.5 px-1.5 text-right font-semibold tabular-nums"
                  style={{ borderRight: gridBorder, borderBottom: gridBorder }}
                >
                  {formatMoney(totals.subtotal, doc.currency)}
                </td>
              </tr>

              {totals.discountAmount > 0 && (
                <tr>
                  <td colSpan={classicLeftBlankSpan} className="p-0" />
                  <td
                    colSpan={2}
                    className="py-1.5 px-2 text-left text-rose-600"
                    style={{ borderLeft: gridBorder, borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    បញ្ចុះតម្លៃ / Discount
                  </td>
                  <td
                    className="py-1.5 px-1.5 text-right font-semibold text-rose-600 tabular-nums"
                    style={{ borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    -{formatMoney(totals.discountAmount, doc.currency)}
                  </td>
                </tr>
              )}

              {totals.deliveryFee > 0 && (
                <tr>
                  <td colSpan={classicLeftBlankSpan} className="p-0" />
                  <td
                    colSpan={2}
                    className="py-1.5 px-2 text-left text-slate-700"
                    style={{ borderLeft: gridBorder, borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    ថ្លៃដឹកជញ្ជូន / Delivery
                  </td>
                  <td
                    className="py-1.5 px-1.5 text-right font-semibold tabular-nums"
                    style={{ borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    {formatMoney(totals.deliveryFee, doc.currency)}
                  </td>
                </tr>
              )}

              <tr>
                <td colSpan={classicLeftBlankSpan} className="p-0" />
                <td
                  colSpan={2}
                  className="py-2 px-2 text-left font-bold"
                  style={{
                    borderLeft: gridBorder,
                    borderRight: gridBorder,
                    borderBottom: gridBorder,
                    backgroundColor: theme.softBg,
                    color: theme.primaryDark,
                  }}
                >
                  សរុបរួម / Grand Total
                </td>
                <td
                  className="py-2 px-1.5 text-right font-extrabold tabular-nums"
                  style={{
                    borderRight: gridBorder,
                    borderBottom: gridBorder,
                    backgroundColor: theme.softBg,
                    color: theme.primary,
                  }}
                >
                  {formatMoney(totals.grandTotal, doc.currency)}
                </td>
              </tr>

              {template.showDualCurrency && (
                <tr>
                  <td colSpan={classicLeftBlankSpan} className="p-0" />
                  <td
                    colSpan={2}
                    className="py-1 px-2 text-left text-[9px] text-slate-500"
                    style={{ borderLeft: gridBorder, borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    សមមូល (1$={doc.exchangeRate.toLocaleString()}៛)
                  </td>
                  <td
                    className="py-1 px-1.5 text-right text-[9.5px] font-semibold text-slate-600 tabular-nums"
                    style={{ borderRight: gridBorder, borderBottom: gridBorder }}
                  >
                    ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="avoid-break mt-3">{renderQrAndNotes()}</div>
          {renderFooter()}
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // 5. ONLINE SHOP & DELIVERY CARD TEMPLATE (ហាងអនឡាញ & ដឹកជញ្ជូន)
  // ---------------------------------------------------------------------------
  if (template.layoutId === 'card') {
    return (
      <div
        ref={paperRef}
        className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col bg-[#F5F8FC] text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
        style={{ width: '100%', maxWidth: `${paper.maxWidthPx}px`, minHeight: sheetMinHeight }}
      >
        <div className={`flex flex-1 flex-col gap-3 ${padClass}`}>
          <div
            className="rounded-2xl p-4 text-white shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {template.showLogo &&
                  (business.logoDataUrl ? (
                    <img
                      src={business.logoDataUrl}
                      alt="Logo"
                      className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-[16px] font-extrabold">
                      {businessInitial}
                    </div>
                  ))}
                <div className="min-w-0">
                  <h1 className="truncate text-[15px] font-bold sm:text-[16.5px]">
                    {business.name || 'ឈ្មោះហាងអនឡាញ'}
                  </h1>
                  {template.showBusinessType && business.businessType && (
                    <p className="truncate text-[9.5px] text-white/80">{business.businessType}</p>
                  )}
                  {template.showOwnerPhone && business.phone && (
                    <p className="mt-0.5 text-[10px] font-semibold text-white/95">
                      Tel: {business.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="font-sku rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-bold">
                  #{doc.number}
                </div>
                <div className="mt-1 text-[9.5px] text-white/80">
                  {formatInvoiceDate(doc.date)}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/20 pt-2.5">
              <div>
                <div className="text-[9.5px] text-white/80">ទឹកប្រាក់ត្រូវទូទាត់ / TOTAL DUE</div>
                <div className="text-[18px] font-extrabold tabular-nums">
                  {formatMoney(totals.grandTotal, doc.currency)}
                </div>
              </div>
              <div className="text-right">
                {renderStatusPill(true)}
                {template.showDualCurrency && (
                  <div className="mt-1 text-[9.5px] text-white/85 tabular-nums">
                    ≈ {formatMoney(totals.secondaryGrandTotal, totals.secondaryCurrency)}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
            <div
              className="mb-1.5 flex items-center gap-1.5 text-[9.5px] font-bold tracking-wider uppercase"
              style={{ color: theme.primary }}
            >
              <Truck className="h-3.5 w-3.5" />
              <span>ព័ត៌មានអតិថិជន និងការដឹកជញ្ជូន • DELIVERY INFO</span>
            </div>
            <div className="grid grid-cols-12 gap-2 text-[10.5px]">
              <div className="col-span-7 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  <span>{doc.customerName || '-'}</span>
                </div>
                {template.showCustomerAddress && doc.customerAddress && (
                  <div className="flex items-start gap-1.5 text-[10px] text-slate-600">
                    <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                    <span>{doc.customerAddress}</span>
                  </div>
                )}
              </div>
              <div className="col-span-5 text-right">
                <div className="text-[9px] text-slate-400">លេខទូរស័ព្ទអតិថិជន</div>
                <div className="text-[12px] font-extrabold text-slate-900">
                  {doc.customerPhone || '-'}
                </div>
              </div>
            </div>
          </div>

          {/* Visual Product Cards: Dedicated Photo slot + Dedicated Code column + Name */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1 text-[10px] font-bold text-slate-500">
              <span>បញ្ជីទំនិញកម្ម៉ង់ ({doc.items.length} មុខ)</span>
              <span>សរុបទំនិញ</span>
            </div>

            {doc.items.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-12 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs"
              >
                {showImg && (
                  <div className="col-span-2 flex justify-center">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      {item.imageDataUrl ? (
                        <img
                          src={item.imageDataUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-slate-300" />
                      )}
                    </div>
                  </div>
                )}

                {showCode && (
                  <div className="col-span-2 flex flex-col items-center justify-center border-x border-slate-100 px-1 text-center">
                    <span className="text-[8px] font-semibold text-slate-400">កូដ</span>
                    <div className="mt-0.5">{renderCodeBadge(item.code)}</div>
                  </div>
                )}

                <div
                  className={`${
                    showImg && showCode
                      ? 'col-span-5'
                      : showImg || showCode
                        ? 'col-span-7'
                        : 'col-span-9'
                  } min-w-0`}
                >
                  <div className="text-[11px] font-bold leading-snug text-slate-900 break-words">
                    <span className="mr-1 text-[9.5px] text-slate-400">#{idx + 1}</span>
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-slate-500">
                    {formatQtyWithUnit(item.qty, item.unit)} × {formatMoney(item.unitPrice, doc.currency)}
                  </div>
                </div>

                <div className="col-span-3 text-right">
                  <div
                    className="text-[11.5px] font-extrabold tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {formatMoney(calculateItemAmount(item), doc.currency)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="avoid-break rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
            <div className="grid grid-cols-12 items-center gap-3">
              <div className="col-span-5">{renderQrAndNotes()}</div>
              <div className="col-span-7 space-y-1.5 text-[10.5px]">
                <div className="flex justify-between text-slate-600">
                  <span>សរុបទំនិញ</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatMoney(totals.subtotal, doc.currency)}
                  </span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>បញ្ចុះតម្លៃ</span>
                    <span className="font-semibold tabular-nums">
                      -{formatMoney(totals.discountAmount, doc.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>ថ្លៃដឹកជញ្ជូន</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatMoney(totals.deliveryFee, doc.currency)}
                  </span>
                </div>
                <div
                  className="mt-2 flex items-center justify-between rounded-xl px-3 py-2 text-white"
                  style={{ backgroundColor: theme.primary }}
                >
                  <span className="text-[10.5px] font-bold">សរុបរួម</span>
                  <span className="text-[14px] font-extrabold tabular-nums">
                    {formatMoney(totals.grandTotal, doc.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {business.address && (
            <div className="text-center text-[9px] text-slate-500">
              ទីតាំងហាង: {business.address}
            </div>
          )}

          {renderFooter()}
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // 1. DEFAULT: MODERN STUDIO TEMPLATE (ទំនើបប្រណីត)
  // ---------------------------------------------------------------------------
  return (
    <div
      ref={paperRef}
      className={`invoice-portrait-sheet ${fontClass} relative mx-auto flex flex-col overflow-hidden bg-white text-slate-900 shadow-xl ring-1 ring-slate-200/80 select-text`}
      style={{
        width: '100%',
        maxWidth: `${paper.maxWidthPx}px`,
        minHeight: sheetMinHeight,
        boxSizing: 'border-box',
      }}
    >
      {/* Top Accent Dual-Tone Ribbon */}
      <div className="flex h-2 w-full">
        <div className="w-[72%]" style={{ backgroundColor: theme.primary }} />
        <div className="w-[28%]" style={{ backgroundColor: theme.secondary }} />
      </div>

      <div className={`flex flex-1 flex-col ${padClass}`}>
        <div className="flex items-start justify-between gap-3">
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

          <div className="shrink-0 text-right">
            <div
              className="inline-block rounded-lg px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white shadow-xs sm:text-[11.5px]"
              style={{ backgroundColor: theme.primary }}
            >
              {docTitleKm} • {docTitleEn}
            </div>

            <div className="font-sku mt-1.5 text-[12px] font-bold text-slate-900 sm:text-[13px]">
              #{doc.number}
            </div>
            <div className="text-[9.5px] text-slate-500 sm:text-[10px]">
              ថ្ងៃទី: <span className="font-medium text-slate-700">{formatInvoiceDate(doc.date)}</span>
            </div>

            <div className="mt-1">{renderStatusPill()}</div>
          </div>
        </div>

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

        {/* Modern Product Table with Separate Photo, Code, and Item Name Columns */}
        <div className="mt-3.5 overflow-hidden rounded-xl border" style={{ borderColor: theme.border }}>
          <table className="w-full border-collapse text-[9px] sm:text-[10px]" style={{ tableLayout: 'fixed' }}>
            {renderColGroup()}

            <thead>
              <tr style={{ backgroundColor: theme.primary, color: '#ffffff' }}>
                <th className="py-2 px-0.5 text-center font-semibold">#</th>
                {showImg && <th className="py-2 px-1 text-center font-semibold">រូបភាព</th>}
                {showCode && <th className="py-2 px-1 text-center font-semibold">លេខកូដ</th>}
                <th className="py-2 px-1.5 text-left font-semibold">ឈ្មោះទំនិញ</th>
                <th className="py-2 px-0.5 text-center font-semibold">ចំនួន</th>
                <th className="py-2 px-1 text-right font-semibold">តម្លៃ</th>
                <th className="py-2 px-1.5 text-right font-semibold">សរុប</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {doc.items.map((item, idx) => {
                const lineAmount = calculateItemAmount(item)
                return (
                  <tr key={item.id} className={idx % 2 === 1 ? 'bg-slate-50/75' : 'bg-white'}>
                    <td className="py-2 px-0.5 text-center font-medium text-slate-500 align-middle">
                      {idx + 1}
                    </td>

                    {showImg && (
                      <td className="py-1.5 px-1 text-center align-middle">
                        {renderPhotoBox(item.imageDataUrl, item.name)}
                      </td>
                    )}

                    {showCode && (
                      <td className="py-1.5 px-1 text-center align-middle">
                        {renderCodeBadge(item.code)}
                      </td>
                    )}

                    <td className="py-2 px-1.5 font-semibold leading-snug text-slate-900 break-words align-middle">
                      {item.name}
                    </td>

                    <td className="py-2 px-0.5 text-center font-medium text-slate-700 align-middle">
                      {formatQtyWithUnit(item.qty, item.unit)}
                    </td>

                    <td className="py-2 px-1 text-right text-slate-700 tabular-nums align-middle">
                      {formatMoney(item.unitPrice, doc.currency)}
                    </td>

                    <td className="py-2 px-1.5 text-right font-bold text-slate-900 tabular-nums align-middle">
                      {formatMoney(lineAmount, doc.currency)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="avoid-break mt-4 grid grid-cols-12 items-start gap-3">
          <div className="col-span-6">{renderQrAndNotes()}</div>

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

              <div className="px-3 py-2.5 text-white" style={{ backgroundColor: theme.primary }}>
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

        {renderFooter()}
      </div>
    </div>
  )
}
