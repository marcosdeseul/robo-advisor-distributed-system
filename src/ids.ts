export function createId(kind: 'user' | 'plan') {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const suffix = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${kind}-${suffix}`
}
