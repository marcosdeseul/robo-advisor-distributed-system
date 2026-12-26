import { allocate, dinero, toDecimal, toSnapshot } from 'dinero.js/bigint'
import { SGD, USD } from 'dinero.js/bigint/currencies'

export type Currency = 'USD' | 'SGD'
export const FX_SCALE = 10_000n
export const SHARE_SCALE = 1_000n

const groups = new Intl.NumberFormat('en-US')

export function parseFixed(value: string, places: number): bigint | null {
  const [whole, fraction = '', extra] = value.trim().split('.')
  const significant = fraction.replace(/0+$/, '')
  if (extra !== undefined || whole === undefined || !/^\d{0,10}$/.test(whole)
    || (!whole && !fraction) || !/^\d*$/.test(fraction) || significant.length > places) return null
  return BigInt(whole + significant.padEnd(places, '0'))
}

export function fixed(value: bigint, places: number) {
  const digits = value.toString().padStart(places + 1, '0')
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`
}

export function money(cents: bigint, currency: Currency = 'USD') {
  const amount = cents < 0n ? -cents : cents
  const [whole, fraction] = toDecimal(dinero({ amount, currency: currency === 'USD' ? USD : SGD })).split('.')
  return `${currency} ${cents < 0n ? '-' : ''}${groups.format(BigInt(whole!))}.${fraction}`
}

export function splitUsd(cents: bigint, weights: bigint[]) {
  return allocate(dinero({ amount: cents, currency: USD }), weights).map(part => toSnapshot(part).amount)
}

export function round(amount: bigint, divisor: bigint) {
  return (amount * 2n + divisor) / (2n * divisor)
}

export function usdFromSgd(cents: bigint, rate: bigint) {
  return round(cents * FX_SCALE, rate)
}

export function sgdFromUsd(cents: bigint, rate: bigint) {
  return round(cents * rate, FX_SCALE)
}

export function lesser(a: bigint, b: bigint) {
  return a < b ? a : b
}
