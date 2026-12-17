import React, { useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import {
  SUPPORT_PHONE,
  SUPPORT_TELEGRAM,
  activateLicenseCode,
  getDeviceLabel,
  getOrCreateDeviceId,
  getShortDeviceId,
  type CachedLicense,
} from '../lib/licenseService'

interface LicenseGateScreenProps {
  initialNotice?: string | null
  onActivated: (license: CachedLicense) => void
  onOpenAdmin: () => void
  onToast?: (message: string) => void
}

export const LicenseGateScreen: React.FC<LicenseGateScreenProps> = ({
  initialNotice,
  onActivated,
  onOpenAdmin,
  onToast,
}) => {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialNotice || null)
  const [copiedDevice, setCopiedDevice] = useState(false)

  // Secret 5-tap on logo within 2.5s opens Admin Panel discreetly
  const tapCountRef = useRef(0)
  const tapTimerRef = useRef<number | null>(null)

  const deviceId = useMemo(() => getOrCreateDeviceId(), [])
  const shortDeviceId = useMemo(() => getShortDeviceId(deviceId), [deviceId])
  const deviceLabel = useMemo(() => getDeviceLabel(), [])

  const handleLogoTap = () => {
    tapCountRef.current += 1
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current)
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0
      onOpenAdmin()
      return
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0
    }, 2500)
  }

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(shortDeviceId)
      setCopiedDevice(true)
      onToast?.('បានចម្លងលេខសម្គាល់ឧបករណ៍រួចរាល់')
      window.setTimeout(() => setCopiedDevice(false), 1800)
    } catch {
      onToast?.(`លេខឧបករណ៍៖ ${shortDeviceId}`)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setErrorMsg(null)
    setLoading(true)

    const res = await activateLicenseCode(code)
    setLoading(false)

    if (!res.ok) {
      setErrorMsg(res.message)
      return
    }

    onActivated(res.license)
  }

  const telegramHref = SUPPORT_TELEGRAM
    ? SUPPORT_TELEGRAM.startsWith('http')
      ? SUPPORT_TELEGRAM
      : `https://t.me/${SUPPORT_TELEGRAM.replace(/^@/, '')}`
    : ''

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--app-bg)] px-4 py-8 text-slate-900">
      <div className="w-full max-w-md space-y-4">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            onClick={handleLogoTap}
            aria-label="Invoice KH Logo"
            className="group relative rounded-3xl p-1 transition active:scale-95"
          >
            <img
              src="/logo-192.png"
              alt="Invoice KH"
              className="h-20 w-20 rounded-2xl object-cover shadow-lg shadow-blue-900/20 ring-4 ring-white"
            />
          </button>
          <h1 className="mt-3 text-[24px] font-extrabold tracking-tight text-slate-900">
            Invoice KH
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-blue-700">
            ប្រព័ន្ធចេញវិក្កយបត្រ និងគ្រប់គ្រងស្តុកទំនិញ
          </p>
        </div>

        {/* Activation Card */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-blue-900/5">
          <div className="bg-gradient-to-r from-blue-600 to-blue-800 px-5 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[15.5px] font-bold">បញ្ចូលលេខកូដអាជ្ញាប័ណ្ណ</h2>
                <p className="text-[11.5px] text-blue-100">
                  បញ្ចូលកូដតែម្តង ដើម្បីបើកប្រើកម្មវិធីលើទូរស័ព្ទនេះ
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {/* 1-Device Lock Notice */}
            <div className="flex items-start gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/80 px-3.5 py-2.5 text-[12px] text-blue-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <span className="font-bold">១ កូដ = ១ ឧបករណ៍៖</span>{' '}
                ពេលបញ្ចូលកូដរួច ប្រព័ន្ធនឹងចងជាប់ទូរស័ព្ទនេះ មិនអាចយកទៅប្រើលើឧបករណ៍ផ្សេងបានទេ។
              </div>
            </div>

            <div>
              <label
                htmlFor="license-code-input"
                className="mb-1.5 block text-[12.5px] font-semibold text-slate-700"
              >
                លេខកូដអាជ្ញាប័ណ្ណ (License Code)
              </label>
              <input
                id="license-code-input"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase())
                  if (errorMsg) setErrorMsg(null)
                }}
                placeholder="IKH-XXXX-XXXX"
                className="font-sku w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-[18px] font-bold tracking-widest text-slate-900 uppercase outline-none transition focus:border-blue-600 focus:bg-white"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || code.trim().length < 4}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-[15px] font-bold text-white shadow-md shadow-blue-900/20 transition hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>កំពុងផ្ទៀងផ្ទាត់លេខកូដ...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  <span>បើកដំណើរការកម្មវិធី (Activate)</span>
                </>
              )}
            </button>

            {/* Device Identification Box */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Smartphone className="h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-medium text-slate-500">
                    លេខសម្គាល់ឧបករណ៍នេះ ({deviceLabel})
                  </div>
                  <div className="font-sku truncate text-[12.5px] font-bold text-slate-800">
                    {shortDeviceId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyDeviceId}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                {copiedDevice ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">បានចម្លង</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>ចម្លង</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Contact / Support Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3.5 text-center shadow-2xs">
          <p className="text-[12.5px] font-semibold text-slate-700">
            មិនទាន់មានលេខកូដ ឬចង់ប្តូរទូរស័ព្ទថ្មី?
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            សូមទាក់ទងម្ចាស់កម្មវិធី Invoice KH ដើម្បីទិញលេខកូដ ឬសុំ Reset ឧបករណ៍។
          </p>
          {(SUPPORT_PHONE || telegramHref) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {SUPPORT_PHONE && (
                <a
                  href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-[12.5px] font-bold text-blue-700 ring-1 ring-blue-200 transition hover:bg-blue-100"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{SUPPORT_PHONE}</span>
                </a>
              )}
              {telegramHref && (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-[12.5px] font-bold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Telegram</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
