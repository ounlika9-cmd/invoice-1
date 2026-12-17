import React, { useEffect, useRef, useState } from 'react'
import { BarChart3, FileText, Package, Plus, Settings, Users } from 'lucide-react'
import { AdminPanel } from './components/AdminPanel'
import { CustomersTab } from './components/CustomersTab'
import { DocumentEditorModal } from './components/DocumentEditorModal'
import { DocumentsTab } from './components/DocumentsTab'
import { InvoicePreviewScreen } from './components/InvoicePreviewScreen'
import { LicenseGateScreen } from './components/LicenseGateScreen'
import { ProductsTab } from './components/ProductsTab'
import { ReportsTab } from './components/ReportsTab'
import { SettingsTab } from './components/SettingsTab'
import {
  isLicenseBackendConfigured,
  loadCachedLicense,
  verifyCachedLicense,
  type CachedLicense,
} from './lib/licenseService'
import {
  APP_THEMES,
  type AppData,
  type AppTab,
  type AppThemeId,
  type BusinessProfile,
  type Customer,
  type DocType,
  type InvoiceDoc,
  type Product,
  type TemplateConfig,
} from './types/invoice'
import { formatDocNumber, generateId, todayIsoDate } from './utils/format'
import { createEmptyData, loadAppData, saveAppData } from './utils/storage'

interface EditorState {
  open: boolean
  mode: 'create' | 'edit'
  docType: DocType
  doc?: InvoiceDoc
  presetCustomer?: Customer
  presetProduct?: Product
}

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false
  const hash = window.location.hash.toLowerCase()
  const params = new URLSearchParams(window.location.search)
  return hash === '#admin' || hash === '#/admin' || params.get('admin') === '1'
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData())
  const [activeTab, setActiveTab] = useState<AppTab>('documents')
  const [activeDocType, setActiveDocType] = useState<DocType>('invoice')
  const [previewDocId, setPreviewDocId] = useState<string | null>(null)
  const [adminOpen, setAdminOpen] = useState<boolean>(() => isAdminLocation())
  const [cachedLicense, setCachedLicense] = useState<CachedLicense | null>(() =>
    loadCachedLicense()
  )
  const [lockNotice, setLockNotice] = useState<string | null>(null)
  const secretTapCountRef = useRef(0)
  const secretTapTimerRef = useRef<number | null>(null)

  const [editor, setEditor] = useState<EditorState>({
    open: false,
    mode: 'create',
    docType: 'invoice',
  })

  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    saveAppData(data)
  }, [data])

  // Apply active App Color Theme to <html> and mobile browser status bar
  useEffect(() => {
    const themeId = data.appThemeId || 'blue'
    document.documentElement.setAttribute('data-app-theme', themeId)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', APP_THEMES[themeId]?.darkHex || '#1D4ED8')
    }
  }, [data.appThemeId])

  // Listen for /#admin route shortcut
  useEffect(() => {
    const onHashChange = () => {
      if (isAdminLocation()) setAdminOpen(true)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Background 1-Code = 1-Device verification on startup & when reconnecting online
  useEffect(() => {
    if (!isLicenseBackendConfigured || !cachedLicense) return
    let cancelled = false

    const runVerify = async () => {
      const res = await verifyCachedLicense()
      if (cancelled) return
      if (!res.ok) {
        setCachedLicense(null)
        setLockNotice(res.message)
      } else if (!res.offline) {
        setCachedLicense(res.license)
      }
    }

    void runVerify()
    const onOnline = () => {
      void runVerify()
    }
    window.addEventListener('online', onOnline)
    return () => {
      cancelled = true
      window.removeEventListener('online', onOnline)
    }
  }, [cachedLicense?.code, cachedLicense?.deviceId])

  const handleCloseAdmin = () => {
    setAdminOpen(false)
    if (typeof window !== 'undefined' && isAdminLocation()) {
      const url = new URL(window.location.href)
      url.hash = ''
      url.searchParams.delete('admin')
      window.history.replaceState({}, '', url.pathname + url.search)
    }
  }

  const handleSecretLogoTap = () => {
    secretTapCountRef.current += 1
    if (secretTapTimerRef.current) {
      window.clearTimeout(secretTapTimerRef.current)
    }
    if (secretTapCountRef.current >= 5) {
      secretTapCountRef.current = 0
      setAdminOpen(true)
      return
    }
    secretTapTimerRef.current = window.setTimeout(() => {
      secretTapCountRef.current = 0
    }, 2500)
  }

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev))
    }, 3000)
  }

  const previewDoc = previewDocId
    ? data.documents.find((d) => d.id === previewDocId) ?? null
    : null

  const handleSaveDoc = (savedDoc: InvoiceDoc, shouldSaveNewCustomer: boolean) => {
    setData((prev) => {
      const exists = prev.documents.some((d) => d.id === savedDoc.id)
      const nextDocuments = exists
        ? prev.documents.map((d) => (d.id === savedDoc.id ? savedDoc : d))
        : [savedDoc, ...prev.documents]

      let nextBusiness = prev.business
      let nextProducts = prev.products
      if (!exists) {
        nextBusiness =
          savedDoc.type === 'quotation'
            ? { ...prev.business, nextQuotationNumber: prev.business.nextQuotationNumber + 1 }
            : { ...prev.business, nextInvoiceNumber: prev.business.nextInvoiceNumber + 1 }

        // Automatically deduct sold quantities (retail or cases * unitsPerCase) from Stock
        if (savedDoc.type === 'invoice') {
          const deductById = new Map<string, number>()
          const deductByCode = new Map<string, number>()
          for (const it of savedDoc.items) {
            const factor = Math.max(1, Number(it.stockDeductionFactor) || 1)
            const totalUnitsSold = it.qty * factor
            if (it.productId) {
              deductById.set(it.productId, (deductById.get(it.productId) ?? 0) + totalUnitsSold)
            } else if (it.code?.trim()) {
              const key = it.code.trim().toUpperCase()
              deductByCode.set(key, (deductByCode.get(key) ?? 0) + totalUnitsSold)
            }
          }
          nextProducts = prev.products.map((p) => {
            const d = deductById.get(p.id) ?? deductByCode.get(p.code.trim().toUpperCase()) ?? 0
            if (d <= 0) return p
            return { ...p, stockQty: Math.max(0, p.stockQty - d) }
          })
        }
      }

      let nextCustomers = prev.customers
      if (shouldSaveNewCustomer && savedDoc.customerName.trim()) {
        const newCustomer: Customer = {
          id: generateId('cust'),
          name: savedDoc.customerName.trim(),
          phone: savedDoc.customerPhone.trim(),
          address: savedDoc.customerAddress?.trim() || '',
          createdAt: new Date().toISOString(),
        }
        nextCustomers = [newCustomer, ...prev.customers]
        savedDoc.customerId = newCustomer.id
      }

      return {
        ...prev,
        business: nextBusiness,
        products: nextProducts,
        customers: nextCustomers,
        documents: nextDocuments,
      }
    })

    setEditor((prev) => ({ ...prev, open: false }))
    setActiveTab('documents')
    setActiveDocType(savedDoc.type)
    setPreviewDocId(savedDoc.id)
    showToast(
      savedDoc.type === 'quotation'
        ? `បានរក្សាទុកសម្រង់តម្លៃ ${savedDoc.number}`
        : `បានរក្សាទុកវិក្កយបត្រ ${savedDoc.number}`
    )
  }

  const handleDeleteDoc = (docId: string) => {
    setData((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }))
    setPreviewDocId(null)
    showToast('បានលុបឯកសាររួចរាល់')
  }

  const handleTogglePaid = (docId: string) => {
    let nextLabel = ''
    setData((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => {
        if (d.id !== docId) return d
        const nextStatus = d.status === 'paid' ? 'unpaid' : 'paid'
        nextLabel =
          nextStatus === 'paid'
            ? 'បានសម្គាល់ថា ទូទាត់រួច (Paid)'
            : 'បានប្តូរទៅ មិនទាន់ទូទាត់ (Unpaid)'
        return { ...d, status: nextStatus, updatedAt: new Date().toISOString() }
      }),
    }))
    if (nextLabel) showToast(nextLabel)
  }

  const handleConvertQuotationToInvoice = (quote: InvoiceDoc) => {
    const newNumber = formatDocNumber(
      data.business.invoicePrefix,
      data.business.nextInvoiceNumber
    )
    const now = new Date().toISOString()
    const newInvoice: InvoiceDoc = {
      ...quote,
      id: generateId('inv'),
      type: 'invoice',
      number: newNumber,
      date: todayIsoDate(),
      status: 'unpaid',
      createdAt: now,
      updatedAt: now,
    }
    setData((prev) => {
      const deductById = new Map<string, number>()
      const deductByCode = new Map<string, number>()
      for (const it of newInvoice.items) {
        const factor = Math.max(1, Number(it.stockDeductionFactor) || 1)
        const totalUnitsSold = it.qty * factor
        if (it.productId) {
          deductById.set(it.productId, (deductById.get(it.productId) ?? 0) + totalUnitsSold)
        } else if (it.code?.trim()) {
          const key = it.code.trim().toUpperCase()
          deductByCode.set(key, (deductByCode.get(key) ?? 0) + totalUnitsSold)
        }
      }
      const nextProducts = prev.products.map((p) => {
        const d = deductById.get(p.id) ?? deductByCode.get(p.code.trim().toUpperCase()) ?? 0
        if (d <= 0) return p
        return { ...p, stockQty: Math.max(0, p.stockQty - d) }
      })
      return {
        ...prev,
        business: {
          ...prev.business,
          nextInvoiceNumber: prev.business.nextInvoiceNumber + 1,
        },
        products: nextProducts,
        documents: [newInvoice, ...prev.documents],
      }
    })
    setActiveTab('documents')
    setActiveDocType('invoice')
    setPreviewDocId(newInvoice.id)
    showToast(`បានបំប្លែងជាវិក្កយបត្រ ${newNumber} រួចរាល់!`)
  }

  const handleSaveProduct = (product: Product, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      business: isNew
        ? { ...prev.business, nextProductCodeNumber: prev.business.nextProductCodeNumber + 1 }
        : prev.business,
      products: isNew
        ? [product, ...prev.products]
        : prev.products.map((p) => (p.id === product.id ? product : p)),
    }))
    showToast(`បានរក្សាទុកទំនិញ [${product.code}] ${product.name}`)
  }

  const handleDeleteProduct = (id: string) => {
    if (!window.confirm('តើអ្នកចង់លុបទំនិញនេះចេញពីស្តុកមែនទេ?')) return
    setData((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }))
    showToast('បានលុបទំនិញរួចរាល់')
  }

  const handleAdjustStock = (productId: string, delta: number) => {
    setData((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, stockQty: Math.max(0, p.stockQty + delta) } : p
      ),
    }))
  }

  const handleSaveCustomer = (customer: Customer) => {
    setData((prev) => {
      const exists = prev.customers.some((c) => c.id === customer.id)
      return {
        ...prev,
        customers: exists
          ? prev.customers.map((c) => (c.id === customer.id ? customer : c))
          : [customer, ...prev.customers],
      }
    })
    showToast(`បានរក្សាទុកអតិថិជន ${customer.name}`)
  }

  const handleDeleteCustomer = (id: string) => {
    if (!window.confirm('តើអ្នកចង់លុបអតិថិជននេះមែនទេ?')) return
    setData((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
    }))
    showToast('បានលុបអតិថិជនរួចរាល់')
  }

  const handleUpdateBusiness = (business: BusinessProfile) => {
    setData((prev) => ({ ...prev, business }))
  }

  const handleUpdateTemplate = (template: TemplateConfig) => {
    setData((prev) => ({ ...prev, template }))
  }

  const handleChangeAppTheme = (appThemeId: AppThemeId) => {
    setData((prev) => ({
      ...prev,
      appThemeId,
      template: { ...prev.template, themeId: appThemeId },
    }))
    showToast(`បានប្តូរពណ៌កម្មវិធីទៅ «${APP_THEMES[appThemeId].nameKm}»`)
  }

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab)
    setPreviewDocId(null)
  }

  const desktopNavItems: {
    id: AppTab
    labelKm: string
    icon: React.ComponentType<{ className?: string }>
  }[] = [
    { id: 'documents', labelKm: 'វិក្កយបត្រ', icon: FileText },
    { id: 'products', labelKm: 'ស្តុកទំនិញ', icon: Package },
    { id: 'reports', labelKm: 'របាយការណ៍ខែ/ឆ្នាំ', icon: BarChart3 },
    { id: 'customers', labelKm: 'អតិថិជន', icon: Users },
    { id: 'settings', labelKm: 'ការកំណត់', icon: Settings },
  ]

  const mobileNavItems: {
    id: AppTab
    labelKm: string
    icon: React.ComponentType<{ className?: string }>
  }[] = [
    { id: 'documents', labelKm: 'វិក្កយបត្រ', icon: FileText },
    { id: 'products', labelKm: 'ស្តុកទំនិញ', icon: Package },
    { id: 'customers', labelKm: 'អតិថិជន', icon: Users },
    { id: 'settings', labelKm: 'ការកំណត់', icon: Settings },
  ]

  const toastBanner = toast ? (
    <div className="no-print pointer-events-none fixed top-16 right-0 left-0 z-50 flex justify-center px-4">
      <div className="rounded-xl bg-slate-900/95 px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl">
        {toast}
      </div>
    </div>
  ) : null

  if (adminOpen) {
    return (
      <>
        <AdminPanel onClose={handleCloseAdmin} onToast={showToast} />
        {toastBanner}
      </>
    )
  }

  if (isLicenseBackendConfigured && !cachedLicense) {
    return (
      <>
        <LicenseGateScreen
          initialNotice={lockNotice}
          onActivated={(lic) => {
            setCachedLicense(lic)
            setLockNotice(null)
            showToast('បើកដំណើរការអាជ្ញាប័ណ្ណដោយជោគជ័យ! សូមស្វាគមន៍មកកាន់ Invoice KH')
          }}
          onOpenAdmin={() => setAdminOpen(true)}
          onToast={showToast}
        />
        {toastBanner}
      </>
    )
  }

  return (
    <div className="flex min-h-dvh bg-[var(--app-bg)] text-slate-900">
      {/* Desktop / Tablet Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <img
            src="/logo-192.png"
            alt="Invoice KH Logo"
            onClick={handleSecretLogoTap}
            className="h-10 w-10 shrink-0 cursor-pointer rounded-xl object-cover shadow-sm ring-1 ring-blue-200/70"
          />
          <div className="min-w-0">
            <div className="truncate text-[16px] font-extrabold tracking-tight text-slate-900">
              Invoice KH
            </div>
            <div className="truncate text-[11px] font-medium text-blue-600">
              វិក្កយបត្រអាជីវករ
            </div>
          </div>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() =>
              setEditor({ open: true, mode: 'create', docType: activeDocType })
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>ចេញវិក្កយបត្រថ្មី</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-1">
          {desktopNavItems.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition ${
                  active
                    ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-200/80'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{item.labelKm}</span>
              </button>
            )
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 text-[11.5px] text-slate-500">
          <div className="truncate font-semibold text-slate-700">
            {data.business.name || 'មិនទាន់កំណត់ឈ្មោះហាង'}
          </div>
          <div className="mt-0.5 truncate">
            {data.business.phone || 'ចូល «ការកំណត់» ដើម្បីបំពេញ'}
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {previewDoc ? (
          <InvoicePreviewScreen
            doc={previewDoc}
            business={data.business}
            template={data.template}
            onBack={() => setPreviewDocId(null)}
            onEdit={() =>
              setEditor({
                open: true,
                mode: 'edit',
                docType: previewDoc.type,
                doc: previewDoc,
              })
            }
            onDelete={() => handleDeleteDoc(previewDoc.id)}
            onTogglePaid={() => handleTogglePaid(previewDoc.id)}
            onConvertToInvoice={
              previewDoc.type === 'quotation'
                ? () => handleConvertQuotationToInvoice(previewDoc)
                : undefined
            }
            onUpdateTemplate={handleUpdateTemplate}
            onToast={showToast}
          />
        ) : activeTab === 'documents' ? (
          <DocumentsTab
            documents={data.documents}
            businessName={data.business.name}
            businessType={data.business.businessType}
            activeDocType={activeDocType}
            appThemeId={data.appThemeId}
            onChangeAppTheme={handleChangeAppTheme}
            onChangeDocType={setActiveDocType}
            onOpenDoc={(doc) => setPreviewDocId(doc.id)}
            onCreateNew={(type) => setEditor({ open: true, mode: 'create', docType: type })}
            onOpenSettings={() => handleSelectTab('settings')}
            onOpenReports={() => handleSelectTab('reports')}
            onLogoTap={handleSecretLogoTap}
          />
        ) : activeTab === 'products' ? (
          <ProductsTab
            products={data.products}
            business={data.business}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onAdjustStock={handleAdjustStock}
            onQuickInvoiceProduct={(product) =>
              setEditor({
                open: true,
                mode: 'create',
                docType: 'invoice',
                presetProduct: product,
              })
            }
            onToast={showToast}
          />
        ) : activeTab === 'reports' ? (
          <ReportsTab
            documents={data.documents}
            products={data.products}
            businessName={data.business.name}
            onOpenDoc={(doc) => setPreviewDocId(doc.id)}
            onBackToInvoices={() => handleSelectTab('documents')}
          />
        ) : activeTab === 'customers' ? (
          <CustomersTab
            customers={data.customers}
            documents={data.documents}
            onSaveCustomer={handleSaveCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onCreateInvoiceForCustomer={(customer) =>
              setEditor({
                open: true,
                mode: 'create',
                docType: 'invoice',
                presetCustomer: customer,
              })
            }
          />
        ) : (
          <SettingsTab
            data={data}
            onChangeAppTheme={handleChangeAppTheme}
            onUpdateBusiness={handleUpdateBusiness}
            onUpdateTemplate={handleUpdateTemplate}
            onRestoreData={(restored) => {
              setData(restored)
              setPreviewDocId(null)
            }}
            onResetSample={() => {
              const empty = createEmptyData()
              setData(empty)
              setPreviewDocId(null)
              setActiveTab('documents')
              showToast('បានលុបទិន្នន័យទាំងអស់ទៅសូន្យរួចរាល់!')
            }}
            onToast={showToast}
            license={cachedLicense}
            isLicenseBackendConfigured={isLicenseBackendConfigured}
            onOpenAdmin={() => setAdminOpen(true)}
          />
        )}
      </div>

      {/* Mobile Docked Clean White Navigation Bar with Raised Center Create Button */}
      {!editor.open && (
        <nav
          aria-label="Mobile Navigation"
          className="no-print pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-6px_20px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 pt-1.5">
            {mobileNavItems.slice(0, 2).map((item) => {
              const Icon = item.icon
              const active =
                !previewDoc &&
                (activeTab === item.id || (item.id === 'documents' && activeTab === 'reports'))
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center py-1 transition ${
                    active ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="mt-0.5 text-[10.5px] font-semibold">{item.labelKm}</span>
                </button>
              )
            })}

            {/* Raised Center Quick-Create Action Button */}
            <div className="flex justify-center">
              <button
                type="button"
                aria-label="ចេញវិក្កយបត្រថ្មី"
                onClick={() =>
                  setEditor({ open: true, mode: 'create', docType: 'invoice' })
                }
                className="-mt-6 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-lg shadow-blue-900/30 ring-4 ring-white transition active:scale-95"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>

            {mobileNavItems.slice(2).map((item) => {
              const Icon = item.icon
              const active = !previewDoc && activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center py-1 transition ${
                    active ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="mt-0.5 text-[10.5px] font-semibold">{item.labelKm}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Invoice / Quotation Editor Modal */}
      {editor.open && (
        <DocumentEditorModal
          mode={editor.mode}
          docType={editor.docType}
          initialDoc={editor.doc}
          presetCustomer={editor.presetCustomer}
          presetProduct={editor.presetProduct}
          business={data.business}
          products={data.products}
          customers={data.customers}
          onClose={() => setEditor((prev) => ({ ...prev, open: false }))}
          onSave={handleSaveDoc}
          onSaveScannedProduct={handleSaveProduct}
          onToast={showToast}
        />
      )}

      {/* Toast */}
      {toastBanner}
    </div>
  )
}
