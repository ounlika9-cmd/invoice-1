import React, { useEffect, useState } from 'react'
import { ClipboardList, FileText, Settings, Users } from 'lucide-react'
import { CustomersTab } from './components/CustomersTab'
import { DocumentEditorModal } from './components/DocumentEditorModal'
import { DocumentsTab } from './components/DocumentsTab'
import { InvoicePreviewScreen } from './components/InvoicePreviewScreen'
import { SettingsTab } from './components/SettingsTab'
import type {
  AppData,
  AppTab,
  BusinessProfile,
  Customer,
  DocType,
  InvoiceDoc,
  TemplateConfig,
} from './types/invoice'
import { formatDocNumber, generateId, todayIsoDate } from './utils/format'
import { createSeedData, loadAppData, saveAppData } from './utils/storage'

interface EditorState {
  open: boolean
  mode: 'create' | 'edit'
  docType: DocType
  doc?: InvoiceDoc
  presetCustomer?: Customer
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData())
  const [activeTab, setActiveTab] = useState<AppTab>('invoices')

  // Open the first sample invoice right away on launch so the user sees the Invoice Preview format immediately
  const [previewDocId, setPreviewDocId] = useState<string | null>(() => {
    const initial = loadAppData()
    const firstInv = initial.documents.find((d) => d.type === 'invoice')
    return firstInv ? firstInv.id : null
  })

  const [editor, setEditor] = useState<EditorState>({
    open: false,
    mode: 'create',
    docType: 'invoice',
  })

  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    saveAppData(data)
  }, [data])

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev))
    }, 2800)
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
      if (!exists) {
        if (savedDoc.type === 'quotation') {
          nextBusiness = {
            ...prev.business,
            nextQuotationNumber: prev.business.nextQuotationNumber + 1,
          }
        } else {
          nextBusiness = {
            ...prev.business,
            nextInvoiceNumber: prev.business.nextInvoiceNumber + 1,
          }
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
        customers: nextCustomers,
        documents: nextDocuments,
      }
    })

    setEditor((prev) => ({ ...prev, open: false }))
    setActiveTab(savedDoc.type === 'quotation' ? 'quotations' : 'invoices')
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
        nextLabel = nextStatus === 'paid' ? 'បានសម្គាល់ថា ទូទាត់រួច (Paid)' : 'បានប្តូរទៅ មិនទាន់ទូទាត់ (Unpaid)'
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
    setData((prev) => ({
      ...prev,
      business: {
        ...prev.business,
        nextInvoiceNumber: prev.business.nextInvoiceNumber + 1,
      },
      documents: [newInvoice, ...prev.documents],
    }))
    setActiveTab('invoices')
    setPreviewDocId(newInvoice.id)
    showToast(`បានបំប្លែងជាវិក្កយបត្រ ${newNumber} រួចរាល់!`)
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

  const handleTabPress = (tab: AppTab) => {
    setActiveTab(tab)
    setPreviewDocId(null)
  }

  const navItems: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'quotations', label: 'Quotations', icon: ClipboardList },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="min-h-dvh bg-[#09090B] text-white">
      {/* Main Active View */}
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
      ) : activeTab === 'invoices' ? (
        <DocumentsTab
          docType="invoice"
          documents={data.documents}
          businessName={data.business.name}
          onOpenDoc={(doc) => setPreviewDocId(doc.id)}
          onCreateNew={() =>
            setEditor({ open: true, mode: 'create', docType: 'invoice' })
          }
        />
      ) : activeTab === 'quotations' ? (
        <DocumentsTab
          docType="quotation"
          documents={data.documents}
          businessName={data.business.name}
          onOpenDoc={(doc) => setPreviewDocId(doc.id)}
          onCreateNew={() =>
            setEditor({ open: true, mode: 'create', docType: 'quotation' })
          }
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
          onUpdateBusiness={handleUpdateBusiness}
          onRestoreData={(restored) => {
            setData(restored)
            setPreviewDocId(null)
          }}
          onResetSample={() => {
            const seed = createSeedData()
            setData(seed)
            setPreviewDocId(seed.documents[0]?.id ?? null)
            setActiveTab('invoices')
            showToast('បានកំណត់ឡើងវិញទៅទិន្នន័យគំរូដើម!')
          }}
          onToast={showToast}
        />
      )}

      {/* Floating iOS-style Pill Bottom Navigation Bar matching screenshot */}
      {!editor.open && (
        <nav
          aria-label="Main navigation"
          className="no-print pb-safe fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-[540px] px-4 pt-2"
        >
          <div className="glass-pill grid grid-cols-4 items-center gap-1 rounded-full p-1.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = previewDoc
                ? (previewDoc.type === 'quotation' ? 'quotations' : 'invoices') === item.id
                : activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabPress(item.id)}
                  className={`flex flex-col items-center justify-center rounded-full py-2 transition ${
                    isActive
                      ? 'bg-white/15 text-white shadow-inner'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" />
                  <span className="mt-0.5 text-[10.5px] font-medium tracking-tight">
                    {item.label}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Create / Edit Invoice or Quotation Modal */}
      {editor.open && (
        <DocumentEditorModal
          mode={editor.mode}
          docType={editor.docType}
          initialDoc={editor.doc}
          presetCustomer={editor.presetCustomer}
          business={data.business}
          customers={data.customers}
          allDocuments={data.documents}
          onClose={() => setEditor((prev) => ({ ...prev, open: false }))}
          onSave={handleSaveDoc}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="no-print pointer-events-none fixed top-16 right-0 left-0 z-50 flex justify-center px-4">
          <div className="rounded-full border border-white/15 bg-[#1B1B22]/95 px-4 py-2 text-[13px] font-medium text-white shadow-2xl backdrop-blur-xl">
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}
