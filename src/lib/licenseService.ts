import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type LicensePlanType = '30d' | '1y' | 'lifetime'
export type LicenseStatus = 'active' | 'revoked'

export interface CachedLicense {
  code: string
  customerName: string
  planType: LicensePlanType
  expiresAt: string | null
  activatedAt: string | null
  deviceId: string
  verifiedAt: string
}

export interface AdminLicenseRecord {
  id: string
  code: string
  customer_name: string
  customer_phone: string
  plan_type: LicensePlanType
  expires_at: string | null
  bound_device_id: string | null
  device_label: string
  status: LicenseStatus
  notes: string
  activated_at: string | null
  last_verified_at: string | null
  created_at: string
}

const DEVICE_ID_STORAGE_KEY = 'invoice_kh_device_id_v1'
const LICENSE_CACHE_STORAGE_KEY = 'invoice_kh_license_v1'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim()

export const SUPPORT_PHONE = (import.meta.env.VITE_SUPPORT_PHONE || '').trim()
export const SUPPORT_TELEGRAM = (import.meta.env.VITE_SUPPORT_TELEGRAM || '').trim()
export const isLicenseBackendConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)

let supabaseClient: SupabaseClient | null = null

function getSupabase(): SupabaseClient | null {
  if (!isLicenseBackendConfigured) return null
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }
  return supabaseClient
}

function randomHex(bytesLength: number): string {
  const bytes = new Uint8Array(bytesLength)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytesLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Generates or retrieves a persistent unique ID for this phone/browser installation.
 */
export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY)
    if (existing && existing.trim().length >= 8) {
      return existing.trim()
    }
  } catch {
    // Ignore storage read errors
  }

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `dev-${randomHex(16)}`

  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated)
  } catch {
    // Ignore storage write errors
  }
  return generated
}

export function getShortDeviceId(deviceId?: string | null): string {
  if (!deviceId) return '—'
  const clean = deviceId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  return `DEV-${clean.slice(0, 8)}`
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Unknown Device'
  const ua = navigator.userAgent || ''

  let os = 'Device'
  if (/iPhone/i.test(ua)) os = 'iPhone'
  else if (/iPad/i.test(ua)) os = 'iPad'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  let browser = 'Browser'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome'
  else if (/FxiOS|Firefox/i.test(ua)) browser = 'Firefox'
  else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browser = 'Safari'

  return `${os} • ${browser}`
}

export function normalizeLicenseCode(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '')
}

export function generateLicenseCode(prefix = 'IKH'): string {
  // Exclude ambiguous characters: 0, O, 1, I, L
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length])
  const part1 = chars.slice(0, 4).join('')
  const part2 = chars.slice(4, 8).join('')
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'IKH'
  return `${cleanPrefix}-${part1}-${part2}`
}

export function isExpiredIso(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false
  const ms = Date.parse(expiresAt)
  if (Number.isNaN(ms)) return false
  return ms < Date.now()
}

export function loadCachedLicense(): CachedLicense | null {
  try {
    const raw = localStorage.getItem(LICENSE_CACHE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedLicense>
    if (!parsed || typeof parsed.code !== 'string' || !parsed.code.trim()) return null
    const currentDeviceId = getOrCreateDeviceId()
    if (parsed.deviceId && parsed.deviceId !== currentDeviceId) {
      return null
    }
    if (isExpiredIso(parsed.expiresAt)) {
      clearCachedLicense()
      return null
    }
    return {
      code: parsed.code,
      customerName: typeof parsed.customerName === 'string' ? parsed.customerName : '',
      planType:
        parsed.planType === '30d' || parsed.planType === '1y' || parsed.planType === 'lifetime'
          ? parsed.planType
          : 'lifetime',
      expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null,
      activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : null,
      deviceId: currentDeviceId,
      verifiedAt: typeof parsed.verifiedAt === 'string' ? parsed.verifiedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function saveCachedLicense(license: CachedLicense): void {
  try {
    localStorage.setItem(LICENSE_CACHE_STORAGE_KEY, JSON.stringify(license))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedLicense(): void {
  try {
    localStorage.removeItem(LICENSE_CACHE_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function getPlanLabelKm(planType: LicensePlanType): string {
  switch (planType) {
    case '30d':
      return '៣០ ថ្ងៃ (1 ខែ)'
    case '1y':
      return '១ ឆ្នាំ (1 Year)'
    case 'lifetime':
    default:
      return 'អចិន្ត្រៃយ៍ (Lifetime)'
  }
}

export function formatLicenseDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function mapLicenseErrorKm(reason?: string): string {
  switch (reason) {
    case 'invalid_input':
      return 'សូមបញ្ចូលលេខកូដអាជ្ញាប័ណ្ណឲ្យបានត្រឹមត្រូវ (យ៉ាងតិច ៤ តួអក្សរ)។'
    case 'invalid_code':
      return 'លេខកូដនេះមិនត្រឹមត្រូវ ឬមិនមានក្នុងប្រព័ន្ធទេ សូមពិនិត្យម្តងទៀត។'
    case 'revoked':
      return 'លេខកូដនេះត្រូវបានបិទផ្អាកដោយម្ចាស់កម្មវិធី (Admin) ហើយ។'
    case 'expired':
      return 'លេខកូដអាជ្ញាប័ណ្ណនេះបានផុតកំណត់ហើយ សូមទាក់ទងបន្តសុពលភាព។'
    case 'device_mismatch':
      return 'លេខកូដនេះត្រូវបានភ្ជាប់លើទូរស័ព្ទផ្សេងរួចហើយ! ១ កូដប្រើបានតែ ១ ឧបករណ៍ប៉ុណ្ណោះ។'
    case 'unauthorized':
      return 'ពាក្យសម្ងាត់ Admin មិនត្រឹមត្រូវទេ សូមសាកល្បងម្តងទៀត។'
    case 'duplicate_code':
      return 'លេខកូដនេះមានក្នុងប្រព័ន្ធរួចហើយ សូមបង្កើតកូដថ្មី។'
    case 'pin_too_short':
      return 'ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៦ តួអក្សរ។'
    case 'not_configured':
      return 'ប្រព័ន្ធ License មិនទាន់បានភ្ជាប់ Supabase Environment Variables ទេ។'
    case 'network':
      return 'មិនអាចភ្ជាប់ទៅប្រព័ន្ធបានទេ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកល្បងម្តងទៀត។'
    default:
      return 'មានបញ្ហាក្នុងការផ្ទៀងផ្ទាត់លេខកូដ សូមសាកល្បងម្តងទៀត។'
  }
}

interface LicenseRpcResponse {
  ok?: boolean
  reason?: string
  code?: string
  customer_name?: string
  plan_type?: LicensePlanType
  expires_at?: string | null
  activated_at?: string | null
  licenses?: AdminLicenseRecord[]
  license?: AdminLicenseRecord
}

export async function activateLicenseCode(rawCode: string): Promise<
  | { ok: true; license: CachedLicense }
  | { ok: false; reason: string; message: string }
> {
  const client = getSupabase()
  if (!client) {
    return {
      ok: false,
      reason: 'not_configured',
      message: mapLicenseErrorKm('not_configured'),
    }
  }

  const cleanCode = normalizeLicenseCode(rawCode)
  if (cleanCode.length < 4) {
    return {
      ok: false,
      reason: 'invalid_input',
      message: mapLicenseErrorKm('invalid_input'),
    }
  }

  const deviceId = getOrCreateDeviceId()
  const deviceLabel = getDeviceLabel()

  try {
    const { data, error } = await client.rpc('activate_license', {
      p_code: cleanCode,
      p_device_id: deviceId,
      p_device_label: deviceLabel,
    })

    if (error) {
      return {
        ok: false,
        reason: 'network',
        message: error.message?.includes('activate_license')
          ? 'មិនទាន់បានដំណើរការ SQL License Schema ក្នុង Supabase ទេ (រកមិនឃើញ function activate_license)។'
          : mapLicenseErrorKm('network'),
      }
    }

    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'invalid_code'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }

    const license: CachedLicense = {
      code: res.code || cleanCode,
      customerName: res.customer_name || '',
      planType: res.plan_type || 'lifetime',
      expiresAt: res.expires_at ?? null,
      activatedAt: res.activated_at ?? new Date().toISOString(),
      deviceId,
      verifiedAt: new Date().toISOString(),
    }
    saveCachedLicense(license)
    return { ok: true, license }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

/**
 * Re-verifies the locally cached license with Supabase in the background.
 * - If offline/network fails: keeps the merchant unlocked (offline-first).
 * - If Supabase explicitly returns ok=false (revoked, expired, device reset/mismatch): clears local cache and re-locks the app.
 */
export async function verifyCachedLicense(): Promise<
  | { ok: true; license: CachedLicense; offline?: boolean }
  | { ok: false; reason: string; message: string }
> {
  const cached = loadCachedLicense()
  if (!cached) {
    return { ok: false, reason: 'missing', message: mapLicenseErrorKm('invalid_code') }
  }

  if (isExpiredIso(cached.expiresAt)) {
    clearCachedLicense()
    return { ok: false, reason: 'expired', message: mapLicenseErrorKm('expired') }
  }

  const client = getSupabase()
  if (!client) {
    return { ok: true, license: cached, offline: true }
  }

  try {
    const { data, error } = await client.rpc('verify_license', {
      p_code: cached.code,
      p_device_id: cached.deviceId,
    })

    if (error) {
      // Network or transient server issue -> keep offline access intact
      return { ok: true, license: cached, offline: true }
    }

    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'revoked'
      clearCachedLicense()
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }

    const refreshed: CachedLicense = {
      code: res.code || cached.code,
      customerName: res.customer_name ?? cached.customerName,
      planType: res.plan_type || cached.planType,
      expiresAt: res.expires_at ?? null,
      activatedAt: res.activated_at ?? cached.activatedAt,
      deviceId: cached.deviceId,
      verifiedAt: new Date().toISOString(),
    }
    saveCachedLicense(refreshed)
    return { ok: true, license: refreshed }
  } catch {
    return { ok: true, license: cached, offline: true }
  }
}

// ============================================================================
// ADMIN RPC WRAPPERS
// ============================================================================

export async function adminListLicenses(pin: string): Promise<
  | { ok: true; licenses: AdminLicenseRecord[] }
  | { ok: false; reason: string; message: string }
> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_list_licenses', { p_admin_pin: pin })
    if (error) {
      return {
        ok: false,
        reason: 'network',
        message: error.message?.includes('admin_list_licenses')
          ? 'មិនទាន់បាន Run ឯកសារ supabase/license_schema.sql ក្នុង Supabase SQL Editor ទេ។'
          : mapLicenseErrorKm('network'),
      }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'unauthorized'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true, licenses: Array.isArray(res.licenses) ? res.licenses : [] }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

export async function adminCreateLicense(
  pin: string,
  payload: {
    code: string
    customerName?: string
    customerPhone?: string
    planType: LicensePlanType
    notes?: string
  }
): Promise<
  | { ok: true; license: AdminLicenseRecord }
  | { ok: false; reason: string; message: string }
> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_create_license', {
      p_admin_pin: pin,
      p_code: normalizeLicenseCode(payload.code),
      p_customer_name: (payload.customerName || '').trim(),
      p_customer_phone: (payload.customerPhone || '').trim(),
      p_plan_type: payload.planType,
      p_notes: (payload.notes || '').trim(),
    })
    if (error) {
      return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok || !res.license) {
      const reason = res.reason || 'invalid_code'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true, license: res.license }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

export async function adminResetDevice(
  pin: string,
  id: string
): Promise<{ ok: true } | { ok: false; reason: string; message: string }> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_reset_device', {
      p_admin_pin: pin,
      p_id: id,
    })
    if (error) {
      return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'unauthorized'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

export async function adminToggleLicenseStatus(
  pin: string,
  id: string,
  status: LicenseStatus
): Promise<{ ok: true } | { ok: false; reason: string; message: string }> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_toggle_license_status', {
      p_admin_pin: pin,
      p_id: id,
      p_status: status,
    })
    if (error) {
      return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'unauthorized'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

export async function adminDeleteLicense(
  pin: string,
  id: string
): Promise<{ ok: true } | { ok: false; reason: string; message: string }> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_delete_license', {
      p_admin_pin: pin,
      p_id: id,
    })
    if (error) {
      return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'unauthorized'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}

export async function adminChangePin(
  currentPin: string,
  newPin: string
): Promise<{ ok: true } | { ok: false; reason: string; message: string }> {
  const client = getSupabase()
  if (!client) {
    return { ok: false, reason: 'not_configured', message: mapLicenseErrorKm('not_configured') }
  }
  try {
    const { data, error } = await client.rpc('admin_change_pin', {
      p_current_pin: currentPin,
      p_new_pin: newPin,
    })
    if (error) {
      return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
    }
    const res = (data || {}) as LicenseRpcResponse
    if (!res.ok) {
      const reason = res.reason || 'unauthorized'
      return { ok: false, reason, message: mapLicenseErrorKm(reason) }
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'network', message: mapLicenseErrorKm('network') }
  }
}
