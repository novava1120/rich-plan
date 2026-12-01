// De-identify personal data before showing it on screen or writing it to logs.

/** someone@gmail.com → s******@gmail.com */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return ''
  const [name, domain] = email.split('@')
  if (!domain) return '***'
  return `${name.slice(0, 1)}${'*'.repeat(Math.max(2, name.length - 1))}@${domain}`
}
