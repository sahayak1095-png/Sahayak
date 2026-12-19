/** Shared client-side validation helpers. Server-side validation remains authoritative. */
export const digitsOnly = (value: string) => value.replace(/\D/g, '')

export function isValidIndianMobile(value: string): boolean {
  const digits = digitsOnly(value)
  return (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) ||
    (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2)))
}

export function isValidPinCode(value: string): boolean {
  return /^[1-9]\d{5}$/.test(value.trim())
}

export function isValidFutureOrTodayDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false
  return value >= getLocalDateString()
}

export function isValidDateRange(start: string, end: string): boolean {
  if (!isValidFutureOrTodayDate(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return false
  const [year, month, day] = end.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 &&
    parsed.getDate() === day && end > start
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidHttpUrl(value: string): boolean {
  if (!value.trim()) return true
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch { return false }
}

export function isPositiveNumber(value: string | number, allowZero = false): boolean {
  const number = Number(value)
  return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0)
}

export function isWithinLength(value: string, max: number): boolean {
  return value.trim().length <= max
}
