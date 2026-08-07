const API_BASE = import.meta.env.VITE_API_URL || ''

function getToken(): string | null {
  return localStorage.getItem('xhub_token')
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {})
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    let detail = 'حدث خطأ غير متوقع'
    try {
      const data = await res.json()
      if (typeof data.detail === 'string') {
        detail = data.detail
      } else if (Array.isArray(data.detail)) {
        detail = data.detail.map((e: any) => e.msg || JSON.stringify(e)).join(', ')
      } else if (data.detail) {
        detail = JSON.stringify(data.detail)
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('xhub_token', token)
  else localStorage.removeItem('xhub_token')
}

export function mediaUrl(url?: string | null): string {
  if (!url) return 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&q=80'
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (API_BASE && url.startsWith('/')) return `${API_BASE}${url}`
  return url
}
