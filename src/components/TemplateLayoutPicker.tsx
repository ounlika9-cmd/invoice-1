import React from 'react'
import { Check } from 'lucide-react'
import {
  INVOICE_LAYOUTS,
  TEMPLATE_THEMES,
  type InvoiceLayoutId,
  type TemplateThemeId,
} from '../types/invoice'

interface TemplateLayoutPickerProps {
  selectedLayout: InvoiceLayoutId
  themeId: TemplateThemeId
  onSelect: (layoutId: InvoiceLayoutId) => void
}

const LAYOUT_ORDER: InvoiceLayoutId[] = ['modern', 'corporate', 'minimal', 'classic', 'card']

/** Crisp mini visual wireframe so users instantly recognize each invoice format */
const LayoutMiniWireframe: React.FC<{ id: InvoiceLayoutId; primary: string; softBg: string }> = ({
  id,
  primary,
  softBg,
}) => {
  if (id === 'corporate') {
    return (
      <div className="flex h-20 w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex h-6 items-center justify-between px-1.5" style={{ backgroundColor: primary }}>
          <div className="h-2 w-10 rounded-xs bg-white/90" />
          <div className="h-2 w-6 rounded-xs bg-white/70" />
        </div>
        <div className="flex flex-1 flex-col gap-1 p-1.5">
          <div className="grid grid-cols-2 gap-1">
            <div className="h-3 rounded-xs bg-slate-100" />
            <div className="h-3 rounded-xs bg-slate-100" />
          </div>
          <div className="h-2 w-full rounded-xs" style={{ backgroundColor: softBg }} />
          <div className="h-1.5 w-full rounded-xs bg-slate-100" />
          <div className="mt-auto ml-auto h-2.5 w-10 rounded-xs" style={{ backgroundColor: primary }} />
        </div>
      </div>
    )
  }

  if (id === 'minimal') {
    return (
      <div className="flex h-20 w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5">
            <div className="h-1.5 w-6 rounded-xs" style={{ backgroundColor: primary }} />
            <div className="h-2 w-12 rounded-xs bg-slate-800" />
          </div>
          <div className="h-2 w-6 rounded-xs bg-slate-200" />
        </div>
        <div className="my-1.5 h-[1px] w-full bg-slate-200" />
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-xs bg-slate-100" />
          <div className="h-1.5 w-full rounded-xs bg-slate-100" />
          <div className="h-1.5 w-3/4 rounded-xs bg-slate-100" />
        </div>
        <div className="mt-auto ml-auto flex items-center gap-1 border-t border-slate-300 pt-1">
          <div className="h-1.5 w-5 rounded-xs bg-slate-300" />
          <div className="h-2 w-7 rounded-xs" style={{ backgroundColor: primary }} />
        </div>
      </div>
    )
  }

  if (id === 'classic') {
    return (
      <div className="flex h-20 w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5">
        <div className="mx-auto h-2 w-12 rounded-xs bg-slate-800" />
        <div className="mx-auto mt-0.5 h-1.5 w-8 rounded-xs" style={{ backgroundColor: primary }} />
        <div
          className="mt-1.5 flex-1 overflow-hidden rounded-xs border"
          style={{ borderColor: `${primary}80` }}
        >
          <div className="h-2.5 w-full" style={{ backgroundColor: softBg }} />
          <div className="grid h-full grid-cols-3 divide-x" style={{ borderColor: `${primary}40` }}>
            <div />
            <div />
            <div />
          </div>
        </div>
        <div
          className="mt-0.5 ml-auto h-2.5 w-10 border"
          style={{ borderColor: `${primary}80`, backgroundColor: softBg }}
        />
      </div>
    )
  }

  if (id === 'card') {
    return (
      <div className="flex h-20 w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1.5">
        <div
          className="flex h-4 items-center justify-between rounded-md px-1.5"
          style={{ backgroundColor: primary }}
        >
          <div className="h-1.5 w-7 rounded-xs bg-white" />
          <div className="h-1.5 w-5 rounded-xs bg-white/80" />
        </div>
        <div className="mt-1 space-y-1">
          <div className="flex items-center gap-1 rounded-md bg-white p-1 shadow-2xs">
            <div className="h-3.5 w-3.5 shrink-0 rounded-xs" style={{ backgroundColor: softBg }} />
            <div className="h-1.5 flex-1 rounded-xs bg-slate-200" />
            <div className="h-1.5 w-4 rounded-xs" style={{ backgroundColor: primary }} />
          </div>
          <div className="flex items-center gap-1 rounded-md bg-white p-1 shadow-2xs">
            <div className="h-3.5 w-3.5 shrink-0 rounded-xs" style={{ backgroundColor: softBg }} />
            <div className="h-1.5 flex-1 rounded-xs bg-slate-200" />
            <div className="h-1.5 w-4 rounded-xs" style={{ backgroundColor: primary }} />
          </div>
        </div>
      </div>
    )
  }

  // Default: Modern Studio
  return (
    <div className="flex h-20 w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="h-1.5 w-full" style={{ backgroundColor: primary }} />
      <div className="flex flex-1 flex-col gap-1 p-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <div className="h-3.5 w-3.5 rounded-xs" style={{ backgroundColor: primary }} />
            <div className="h-2 w-8 rounded-xs bg-slate-800" />
          </div>
          <div className="h-2.5 w-7 rounded-xs" style={{ backgroundColor: primary }} />
        </div>
        <div className="h-2.5 w-full rounded-xs" style={{ backgroundColor: softBg }} />
        <div className="h-2 w-full rounded-xs" style={{ backgroundColor: primary }} />
        <div className="mt-auto ml-auto h-2.5 w-10 rounded-xs" style={{ backgroundColor: primary }} />
      </div>
    </div>
  )
}

export const TemplateLayoutPicker: React.FC<TemplateLayoutPickerProps> = ({
  selectedLayout,
  themeId,
  onSelect,
}) => {
  const palette = TEMPLATE_THEMES[themeId] ?? TEMPLATE_THEMES.blue

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {LAYOUT_ORDER.map((id) => {
        const info = INVOICE_LAYOUTS[id]
        const active = selectedLayout === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            className={`group relative flex flex-col rounded-xl border p-2 text-left transition ${
              active
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
            }`}
          >
            {active && (
              <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs">
                <Check className="h-3 w-3" />
              </span>
            )}

            <LayoutMiniWireframe
              id={id}
              primary={palette.primary}
              softBg={palette.softBg}
            />

            <div className="mt-2">
              <div className="text-[12px] font-bold text-slate-900">{info.nameKm}</div>
              <div className="text-[10px] leading-snug text-slate-500">{info.descKm}</div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
