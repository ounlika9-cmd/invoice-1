import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  Cloud,
  FileText,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { CustomersTab } from './components/CustomersTab'
import { DocumentEditorModal } from './components/DocumentEditorModal'
import { DocumentsTab } from './components/DocumentsTab'
import { InvoicePreviewScreen } from './components/InvoicePreviewScreen'
import { PhoneAuthModal } from './components/PhoneAuthModal'
import { ProductsTab } from './components/ProductsTab'
import { ReportsTab } from './components/ReportsTab'
import { SettingsTab } from './components/SettingsTab'
import {
  fetchCloudWorkspace,
  formatDisplayPhone,
  hasAnyMerchantData,
  saveCloudWorkspace,
  signOutCloudAccount,
  supabase,
} from './lib/supabase'
import type {
  AppData,
  AppTab,
  BusinessProfile,
  Customer,
  DocType,
  InvoiceDoc,
  Product,
  TemplateConfig,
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

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData())
  const [activeTab, setActiveTab] = useState<AppTab>('documents')
  const [activeDocType, setActiveDocType] = useState<DocType>('invoice')
  const [previewDocId, setPreviewDocId] = useState<string | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  // Cloud Phone Account + Sync state
  const [cloudUser, setCloudUser] = useState<User | null>(null)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const cloudSyncReadyRef = useRef(false)
  const dataRef = useRef(data)
  dataRef.current = data

  const [editor, setEditor] = useState<EditorState>({
    open: false,
    mode: 'create',
    docType: 'invoice',
  })

  const [toast, setToast] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev))
    }, 3200)
  }, [])

  // Persist to localStorage immediately (offline-first)
  useEffect(() => {
    saveAppData(data)
  }, [data])

  // Restore or initialize Cloud Workspace when a phone user signs in
  const hydrateCloudAccount = useCallback(
    async (user: User, explicitPhone?: string) => {
      cloudSyncReadyRef.current = false
      setSyncStatus('syncing')
      const phoneE164 = explicitPhone || user.phone || ''
      try {
        const cloud = await fetchCloudWorkspace(user.id)
        if (cloud && hasAnyMerchantData(cloud.data)) {
          setData(cloud.data)
          saveAppData(cloud.data)
          setLastSyncedAt(cloud.updatedAt)
          setSyncStatus('synced')
          showToast('បានស្តារវិក្កយបត្រ និងទម្រង់របស់អ្នកពី Cloud ដោយជោគជ័យ!')
        } else {
          // Brand-new phone account: auto-fill owner phone if blank & back up current local data
          const localSnapshot = dataRef.current
          const nextData: AppData =
            !localSnapshot.business.phone.trim() && phoneE164
              ? {
                  ...localSnapshot,
                  business: {
                    ...localSnapshot.business,
                    phone: formatDisplayPhone(phoneE164),
                  },
                }
              : localSnapshot
          if (nextData !== localSnapshot) {
            setData(nextData)
            saveAppData(nextData)
          }
          const updatedAt = await saveCloudWorkspace(user.id, phoneE164, nextData)
          setLastSyncedAt(updatedAt)
          setSyncStatus('synced')
          showToast('បានភ្ជាប់លេខទូរស័ព្ទ និងរក្សាទុកទិន្នន័យលើ Cloud រួចរាល់!')
        }
      } catch (err) {
        console.error('Cloud hydrate error:', err)
        setSyncStatus('error')
        showToast('ភ្ជាប់គណនីជោគជ័យ តែមិនទាន់អាច Sync Cloud បានទេ (សូមពិនិត្យតារាង Supabase)')
      } finally {
        cloudSyncReadyRef.current = true
      }
    },
    [showToast]
  )

  // Listen for existing Supabase phone auth session on startup
  useEffect(() => {
    if (!supabase) return
    let mounted = true

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return
      const user = sessionData.session?.user ?? null
      setCloudUser(user)
      if (user) {
        void hydrateCloudAccount(user)
      }
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      const nextUser = session?.user ?? null
      setCloudUser(nextUser)
      if (!nextUser) {
        cloudSyncReadyRef.current = false
        setSyncStatus('idle')
        setLastSyncedAt(null)
      }
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [hydrateCloudAccount])

  // Debounced auto-sync to Supabase Cloud whenever user edits invoices, templates, stock, or customers
  useEffect(() => {
    if (!cloudUser || !cloudSyncReadyRef.current) return
    const timer = window.setTimeout(async () => {
      setSyncStatus('syncing')
      try {
        const updatedAt = await saveCloudWorkspace(cloudUser.id, cloudUser.phone || '', data)
        setLastSyncedAt(updatedAt)
        setSyncStatus('synced')
      } catch (err) {
        console.error('Cloud auto-sync failed:', err)
        setSyncStatus('error')
      }
    }, 900)
    return () => window.clearTimeout(timer)
  }, [data, cloudUser])

  const handleManualSync = async () => {
    if (!cloudUser) {
      setAuthModalOpen(true)
      return
    }
    setSyncStatus('syncing')
    try {
      const updatedAt = await saveCloudWorkspace(cloudUser.id, cloudUser.phone || '', data)
      setLastSyncedAt(updatedAt)
      setSyncStatus('synced')
      showToast('បានរក្សាទុកទិន្នន័យទៅ Cloud ជោគជ័យ!')
    } catch {
      setSyncStatus('error')
      showToast('មិនអាច Sync ទៅ Cloud បានទេ សូមពិនិត្យអ៊ីនធឺណិត')
    }
  }

  const handleSignOutCloud = async () => {
    if (!window.confirm('តើអ្នកចង់ចាកចេញពីគណនី Cloud លើឧបករណ៍នេះមែនទេ?')) return
    await signOutCloudAccount()
    setCloudUser(null)
    cloudSyncReadyRef.current = false
    setSyncStatus('idle')
    setLastSyncedAt(null)
    showToast('បានចាកចេញពីគណនីរួចរាល់')
  }

  const cloudDisplayPhone = cloudUser?.phone ? formatDisplayPhone(cloudUser.phone) : null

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

  return (
    <div className="flex min-h-dvh bg-[#F4F7FB] text-slate-900">
      {/* Desktop / Tablet Original Brand Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <img
            src="/logo-192.png"
            alt="Invoice KH Logo"
            className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-blue-200/70"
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

        {/* Cloud Phone Account Status Card */}
        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => (cloudDisplayPhone ? handleSelectTab('settings') : setAuthModalOpen(true))}
            className="flex w-full items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-2.5 text-left transition hover:bg-blue-100/70"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
              {cloudDisplayPhone ? <Cloud className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-bold text-slate-900">
                {cloudDisplayPhone || 'ភ្ជាប់លេខទូរស័ព្ទ'}
              </div>
              <div className="truncate text-[10.5px] text-blue-700">
                {cloudDisplayPhone
                  ? syncStatus === 'syncing'
                    ? 'កំពុងរក្សាទុក Cloud...'
                    : 'បានការពារលើ Cloud'
                  : 'SMS OTP • ការពារបាត់ទិន្នន័យ'}
              </div>
            </div>
          </button>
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
            cloudPhone={cloudDisplayPhone}
            syncStatus={syncStatus}
            onChangeDocType={setActiveDocType}
            onOpenDoc={(doc) => setPreviewDocId(doc.id)}
            onCreateNew={(type) => setEditor({ open: true, mode: 'create', docType: type })}
            onOpenSettings={() => handleSelectTab('settings')}
            onOpenReports={() => handleSelectTab('reports')}
            onOpenPhoneAuth={() =>
              cloudDisplayPhone ? handleSelectTab('settings') : setAuthModalOpen(true)
            }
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
            cloudPhone={cloudDisplayPhone}
            syncStatus={syncStatus}
            lastSyncedAt={lastSyncedAt}
            onOpenPhoneAuth={() => setAuthModalOpen(true)}
            onManualSync={() => void handleManualSync()}
            onSignOutCloud={() => void handleSignOutCloud()}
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

      {/* Phone SMS OTP Cloud Auth Modal */}
      {authModalOpen && (
        <PhoneAuthModal
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={async (user, phone) => {
            setCloudUser(user)
            await hydrateCloudAccount(user, phone)
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="no-print pointer-events-none fixed top-16 right-0 left-0 z-50 flex justify-center px-4">
          <div className="rounded-xl bg-slate-900/95 px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl">
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}
