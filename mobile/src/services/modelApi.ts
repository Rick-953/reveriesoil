import { Capacitor, CapacitorHttp } from '@capacitor/core'

export function modelApiUrl(endpoint: string, route: string): string {
  const url = new URL(endpoint.trim())
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('API Base URL 必须是 HTTP 或 HTTPS 地址，且不能包含用户名或密码')
  }
  let path = url.pathname.replace(/\/+$/, '')
  if (path.endsWith(route)) path = path.slice(0, -route.length)
  url.pathname = path + route
  url.hash = ''
  return url.href
}

export async function postModel<T>(url: string, key: string, body: object, timeout: number): Promise<T> {
  const apiKey = key.trim()
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }
  let status: number
  let data: unknown
  try {
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.post({
        url, headers, data: body, connectTimeout: 15_000, readTimeout: timeout, responseType: 'text',
      })
      status = response.status
      data = response.data
    } else {
      const response = await fetch(url, {
        method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
      })
      status = response.status
      data = await response.text()
    }
  } catch {
    throw new Error('无法连接 API 或请求超时，请检查网络和 API Base URL')
  }

  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { /* 网关也可能返回普通文本 */ }
  }
  if (status < 200 || status >= 300) {
    const payload = data as { error?: { message?: string }; message?: string } | null
    const detail = payload?.error?.message ?? payload?.message ?? data
    const message = typeof detail === 'string' && apiKey ? detail.split(apiKey).join('[已隐藏]').slice(0, 240) : ''
    throw new Error(`HTTP ${status}${message ? `：${message}` : ''}`)
  }
  if (!data || typeof data !== 'object') throw new Error('API 未返回 JSON，请检查 API Base URL')
  return data as T
}
