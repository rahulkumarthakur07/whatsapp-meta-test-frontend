const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || ''
const AUTH_TOKEN_KEY = 'wa_lab_token'

export function getApiOrigin() {
  if (API_BASE) {
    try {
      return new URL(API_BASE).origin.replace(/\/$/, '')
    } catch {
      return API_BASE.replace(/\/$/, '')
    }
  }
  return ''
}

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token)
    else localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // ignore
  }
}

export type LabAuthUser = {
  id: string
  email: string
  name: string
  role: 'SUPERADMIN' | 'BUSINESS_OWNER' | 'STAFF' | string
  businessId: string | null
  business?: { id: string; name: string; slug: string } | null
  staffId?: string | null
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Lab-Public-Origin': window.location.origin,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) {
      const err = new Error((data as { error?: string })?.error || 'Login required') as Error & {
        status?: number
      }
      err.status = 401
      throw err
    }
    const errMsg = (data as { error?: string; hint?: string })?.error || `HTTP ${response.status}`
    const hint = (data as { hint?: string })?.hint
    throw new Error(hint ? `${errMsg}. ${hint}` : errMsg)
  }
  return data as T
}

export type BusinessWhatsApp = {
  status: 'disconnected' | 'connected' | 'needs_reauth'
  phoneNumberId: string | null
  wabaId: string | null
  displayPhoneNumber: string | null
  verifiedName: string | null
  connectedAt: string | null
  wabaSubscribed: boolean
  hasAccessToken: boolean
  accessTokenMasked: string | null
}

export type Business = {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  autoReplyEnabled: boolean
  whatsapp: BusinessWhatsApp
}

export type SafeConfig = {
  apiVersion: string
  verifyToken: string
  publicBaseUrl: string
  callbackUrl: string
  webhookVerifiedAt: string | null
  messagesSent: number
  messagesReceived: number
  webhookPostsReceived: number
  businessCount: number
  connectedBusinessCount: number
  businesses: Business[]
  aiProvider: 'inworld'
  sttProvider: 'groq'
  ttsProvider: 'inworld'
  hasInworldApiKey: boolean
  inworldApiKeyMasked: string | null
  inworldModel: string
  inworldVoiceId: string
  inworldTtsModel: string
  inworldTtsVoices: string[]
  hasGroqApiKey: boolean
  groqApiKeyMasked: string | null
  groqWhisperModel: string
  voiceTranscriptionReady: boolean
  voiceReplyReady: boolean
  responseMode: 'text' | 'voice' | 'both'
  knowledgeDocument: string
  knowledgeDocumentChars: number
  autoReplyReady: boolean
  conversationCount: number
  memoryMessagesTotal: number
  embeddedSignupConfigId: string
  metaAppId: string
  hasMetaAppSecret: boolean
  facebookSdkAppId: string
  playground?: {
    metaAppId: string
    embeddedSignupConfigId: string
    publicBaseUrl: string
    hasMetaAppSecret: boolean
    notes: string
  }
}

export type StoredEvent = {
  id: string
  type: string
  timestamp: string
  sender?: string | null
  recipient?: string | null
  messageId?: string | null
  status?: string | null
  messageText?: string | null
  messageType?: string | null
  direction?: string | null
  transcriptionStatus?: string | null
  audioClipId?: string | null
  businessId?: string | null
  payload?: Record<string, unknown> | null
}

export type ConversationSummary = {
  phone: string
  lastText: string | null
  lastAt: string | null
  count: number
  memoryCount?: number
  businessId?: string | null
}

export type AiActivityEntry = {
  id: string
  timestamp: string
  phone?: string
  businessId?: string
  source?: string
  provider?: string
  question?: string | null
  reply?: string | null
  ok?: boolean
  error?: string | null
  pending?: boolean
  streaming?: boolean
  progressPercent?: number
  currentStepLabel?: string | null
  steps?: Array<{ id: string; label: string; status: string; detail?: string | null }>
}

export const api = {
  health: () => request<{ ok: boolean; mode?: string }>('/api/whatsapp/health'),
  getConfig: () => request<SafeConfig>('/api/whatsapp/config'),
  getPlaygroundSettings: () =>
    request<{ ok: boolean; settings: SafeConfig['playground'] & Record<string, unknown> }>(
      '/api/playground/settings',
    ),
  verifyMetaCredentials: () =>
    request<{
      ok: boolean
      error?: string
      hint?: string
      appId?: string
      secretLength?: number
      secretTail?: string
      secretSource?: string
      hasDbSecret?: boolean
      hasEnvSecret?: boolean
      embeddedSignupConfigId?: string
    }>('/api/playground/verify-meta', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  savePlaygroundSettings: (body: Record<string, unknown>) =>
    request<{ ok: boolean; settings: unknown; config: SafeConfig }>('/api/playground/settings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  setPublicBase: (origin: string) =>
    request<{ ok: boolean; publicBaseUrl: string; config: SafeConfig }>('/api/lab/public-base', {
      method: 'POST',
      body: JSON.stringify({ origin }),
    }),
  listBusinesses: () => request<{ ok: boolean; businesses: Business[] }>('/api/businesses'),
  createBusiness: (body: { name?: string; autoReplyEnabled?: boolean }) =>
    request<{ ok: boolean; business: Business; config: SafeConfig }>('/api/businesses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateBusiness: (id: string, body: { name?: string; autoReplyEnabled?: boolean }) =>
    request<{ ok: boolean; business: Business; config: SafeConfig }>(`/api/businesses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteBusiness: (id: string) =>
    request<{ ok: boolean; config: SafeConfig }>(`/api/businesses/${id}`, { method: 'DELETE' }),
  oauthConnect: (
    id: string,
    body: { code: string; wabaId?: string; phoneNumberId?: string; pin?: string },
  ) =>
    request<{ ok: boolean; business: Business; config: SafeConfig; note?: string }>(
      `/api/businesses/${id}/whatsapp/oauth`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  manualConnect: (
    id: string,
    body: { accessToken: string; phoneNumberId: string; wabaId?: string },
  ) =>
    request<{ ok: boolean; business: Business; config: SafeConfig }>(
      `/api/businesses/${id}/whatsapp/connect-manual`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  disconnectWhatsApp: (id: string) =>
    request<{ ok: boolean; business: Business; config: SafeConfig }>(
      `/api/businesses/${id}/whatsapp/disconnect`,
      { method: 'POST', body: '{}' },
    ),
  subscribeWaba: (id: string) =>
    request<{ ok: boolean; business: Business; config: SafeConfig }>(
      `/api/businesses/${id}/whatsapp/subscribe`,
      { method: 'POST', body: '{}' },
    ),
  saveAutoReply: (body: Record<string, unknown>) =>
    request<{ ok: boolean; config: SafeConfig }>('/api/auto-reply', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  testAutoReply: (question: string, phone?: string, businessId?: string) =>
    request<{
      ok: boolean
      reply?: string
      error?: string
      activityId?: string
      provider?: string
    }>('/api/auto-reply/test', {
      method: 'POST',
      body: JSON.stringify({ question, phone, businessId }),
    }),
  testTts: (text?: string, voice?: string) =>
    request<{ ok: boolean; audioClipId?: string; error?: string; provider?: string }>(
      '/api/auto-reply/test-tts',
      { method: 'POST', body: JSON.stringify({ text, voice }) },
    ),
  simulateInbound: (body: { businessId?: string; from?: string; text?: string }) =>
    request<{ ok: boolean; note?: string; from?: string; messageId?: string; businessId?: string }>(
      '/api/whatsapp/simulate-inbound',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  send: (body: { businessId: string; to: string; text: string }) =>
    request<{ ok: boolean; messageId?: string; error?: string }>('/api/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  events: (limit = 100) =>
    request<{ events: StoredEvent[]; messagesSent: number; messagesReceived: number }>(
      `/api/whatsapp/events?limit=${limit}`,
    ),
  conversations: (businessId?: string) =>
    request<{ conversations: ConversationSummary[] }>(
      `/api/whatsapp/conversations${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`,
    ),
  getMemory: (phone: string, businessId?: string) =>
    request<{ ok: boolean; count: number; messages: Array<{ role: string; content: string }> }>(
      `/api/whatsapp/memory/${encodeURIComponent(phone)}${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`,
    ),
  clearMemory: (phone: string, businessId?: string) =>
    request<{ ok: boolean }>(
      `/api/whatsapp/memory/${encodeURIComponent(phone)}${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`,
      { method: 'DELETE' },
    ),
  aiActivity: (limit = 40) =>
    request<{ ok: boolean; activities: AiActivityEntry[] }>(`/api/ai-activity?limit=${limit}`),
  clearAiActivity: () =>
    request<{ ok: boolean }>('/api/ai-activity', { method: 'DELETE' }),

  // Auth
  login: (email: string, password: string) =>
    request<{ ok: boolean; token: string; user: LabAuthUser }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  registerBusiness: (body: {
    email: string
    password: string
    name?: string
    businessName: string
    mainBranchName?: string
    city?: string
  }) =>
    request<{ ok: boolean; token: string; user: LabAuthUser; business?: unknown }>(
      '/api/v1/auth/register-business',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  bootstrapSuperadmin: (body: { email: string; password: string; name?: string }) =>
    request<{ ok: boolean; token: string; user: LabAuthUser }>('/api/v1/auth/bootstrap-superadmin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  devLoginStatus: () =>
    request<{ ok: boolean; enabled: boolean }>('/api/v1/auth/dev-login-status'),
  devLogin: (role: 'admin' | 'business') =>
    request<{ ok: boolean; token: string; user: LabAuthUser; note?: string }>('/api/v1/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  me: () => request<{ ok: boolean; user: LabAuthUser }>('/api/v1/auth/me'),
  listUsers: () => request<{ ok: boolean; users: LabAuthUser[] }>('/api/v1/auth/users'),

  // Multi-tenant Prisma inbox (/api/v1) — does not touch Slotani apps
  v1Health: () => request<{ ok: boolean; mode?: string; queue?: string }>('/api/v1/health'),
  v1ListBusinesses: () =>
    request<{
      ok: boolean
      businesses: Array<{
        id: string
        name: string
        slug: string
        branches: Array<{ id: string; name: string; city?: string | null }>
        integrations?: unknown[]
      }>
    }>('/api/v1/lab/businesses'),
  v1CreateBusiness: (body: { name: string; mainBranchName?: string; city?: string }) =>
    request<{ ok: boolean; business: { id: string; name: string; branches: Array<{ id: string; name: string }> } }>(
      '/api/v1/lab/businesses',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  v1CreateBranch: (businessId: string, body: { name: string; city?: string }) =>
    request<{ ok: boolean; branch: { id: string; name: string } }>(
      `/api/v1/lab/businesses/${businessId}/branches`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  v1GetSettings: (businessId: string) =>
    request<{
      ok: boolean
      settings: {
        id: string
        name: string
        slug: string
        systemPrompt: string
        responseMode: string
        autoReplyEnabled: boolean
        branches: Array<{ id: string; name: string }>
        integrations: Array<Record<string, unknown>>
      }
    }>(`/api/v1/lab/businesses/${businessId}/settings`),
  v1SaveSettings: (
    businessId: string,
    body: {
      systemPrompt?: string
      responseMode?: string
      autoReplyEnabled?: boolean
      name?: string
    },
  ) =>
    request<{ ok: boolean; settings: Record<string, unknown> }>(
      `/api/v1/lab/businesses/${businessId}/settings`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),
  v1ConnectWhatsApp: (body: Record<string, unknown>) =>
    request<{ ok: boolean; integration?: unknown; error?: string }>(
      '/api/v1/integrations/whatsapp/connect',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  v1EmbeddedSignupConfig: () =>
    request<{
      ok: boolean
      configured: boolean
      metaAppId: string
      embeddedSignupConfigId: string
      graphApiVersion: string
      hasMetaAppSecret: boolean
    }>('/api/v1/integrations/whatsapp/embedded-signup-config'),
  v1IntegrationStatus: (businessId: string) =>
    request<{ ok: boolean; connectedCount: number; phoneCount: number; integrations: unknown[] }>(
      `/api/v1/integrations/whatsapp/status?businessId=${encodeURIComponent(businessId)}`,
    ),
  v1PhoneNumbers: (businessId: string) =>
    request<{ ok: boolean; phoneNumbers: Array<Record<string, unknown>> }>(
      `/api/v1/integrations/whatsapp/phone-numbers?businessId=${encodeURIComponent(businessId)}`,
    ),
  v1DisconnectPhone: (phoneId: string, businessId: string) =>
    request<{ ok: boolean }>(`/api/v1/integrations/whatsapp/phone-numbers/${phoneId}/disconnect`, {
      method: 'POST',
      body: JSON.stringify({ businessId }),
    }),
  v1AssignBranch: (phoneId: string, businessId: string, branchId: string | null) =>
    request<{ ok: boolean }>(`/api/v1/integrations/whatsapp/phone-numbers/${phoneId}/assign-branch`, {
      method: 'POST',
      body: JSON.stringify({ businessId, branchId }),
    }),
  v1Conversations: (businessId: string, query: Record<string, string> = {}) => {
    const qs = new URLSearchParams({ businessId, ...query })
    return request<{ ok: boolean; conversations: Array<Record<string, unknown>> }>(
      `/api/v1/whatsapp/conversations?${qs}`,
    )
  },
  v1Messages: (conversationId: string, businessId: string) =>
    request<{ ok: boolean; messages: Array<Record<string, unknown>> }>(
      `/api/v1/whatsapp/conversations/${conversationId}/messages?businessId=${encodeURIComponent(businessId)}&markRead=1`,
    ),
  v1SendMessage: (
    conversationId: string,
    body: {
      businessId: string
      text?: string
      isInternalNote?: boolean
      templateName?: string
    },
  ) =>
    request<{ ok: boolean; message?: unknown; error?: string }>(
      `/api/v1/whatsapp/conversations/${conversationId}/messages`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  v1AssignConversation: (
    conversationId: string,
    body: { businessId: string; assignedUserId: string | null },
  ) =>
    request<{ ok: boolean }>(`/api/v1/whatsapp/conversations/${conversationId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  v1SetConversationStatus: (
    conversationId: string,
    body: { businessId: string; status: string },
  ) =>
    request<{ ok: boolean }>(`/api/v1/whatsapp/conversations/${conversationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // TikTok lab (separate from WhatsApp)
  tiktokConfig: () =>
    request<{
      ok: boolean
      configured: boolean
      settings: Record<string, unknown>
      redirectUri: string
      webhookCallbackUrl: string
      docs?: Record<string, string>
    }>('/api/v1/integrations/tiktok/config'),
  tiktokSaveSettings: (body: Record<string, unknown>) =>
    request<{ ok: boolean; settings: Record<string, unknown> }>(
      '/api/v1/integrations/tiktok/settings',
      { method: 'PATCH', body: JSON.stringify(body) },
    ),
  tiktokStatus: (businessId: string) =>
    request<{
      ok: boolean
      connectedCount: number
      integrations: Array<Record<string, unknown>>
    }>(`/api/v1/integrations/tiktok/status?businessId=${encodeURIComponent(businessId)}`),
  tiktokOAuthStart: (businessId: string, apiKind: 'LOGIN_KIT' | 'BUSINESS_MESSAGING' = 'LOGIN_KIT') =>
    request<{ ok: boolean; authorizeUrl?: string; error?: string }>(
      '/api/v1/integrations/tiktok/oauth/start',
      {
        method: 'POST',
        body: JSON.stringify({
          businessId,
          apiKind,
          returnOrigin: window.location.origin,
        }),
      },
    ),
  tiktokMessagingSubscribeWebhook: () =>
    request<{ ok: boolean; callbackUrl?: string; data?: unknown }>(
      '/api/v1/integrations/tiktok/messaging/webhook/subscribe',
      { method: 'POST', body: '{}' },
    ),
  tiktokMessagingWebhook: () =>
    request<{ ok: boolean; callbackUrl?: string; data?: unknown }>(
      '/api/v1/integrations/tiktok/messaging/webhook',
    ),
  tiktokMessagingConversations: (
    integrationId: string,
    conversationType: 'SINGLE' | 'STRANGER' = 'SINGLE',
  ) =>
    request<{
      ok: boolean
      conversations?: Array<Record<string, unknown>>
      error?: string
    }>(
      `/api/v1/integrations/tiktok/${integrationId}/messaging/conversations?conversationType=${conversationType}`,
    ),
  tiktokMessagingMessages: (integrationId: string, conversationId: string) =>
    request<{
      ok: boolean
      messages?: Array<Record<string, unknown>>
      participants?: Array<Record<string, unknown>>
      error?: string
    }>(
      `/api/v1/integrations/tiktok/${integrationId}/messaging/conversations/${encodeURIComponent(conversationId)}/messages`,
    ),
  tiktokMessagingSend: (integrationId: string, conversationId: string, text: string) =>
    request<{ ok: boolean; messageId?: string; error?: string }>(
      `/api/v1/integrations/tiktok/${integrationId}/messaging/conversations/${encodeURIComponent(conversationId)}/send`,
      { method: 'POST', body: JSON.stringify({ text }) },
    ),
  tiktokConnectManual: (body: Record<string, unknown>) =>
    request<{ ok: boolean; integration?: unknown }>('/api/v1/integrations/tiktok/connect-manual', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  tiktokRefresh: (integrationId: string) =>
    request<{ ok: boolean }>(`/api/v1/integrations/tiktok/${integrationId}/refresh`, {
      method: 'POST',
      body: '{}',
    }),
  tiktokDisconnect: (integrationId: string) =>
    request<{ ok: boolean }>(`/api/v1/integrations/tiktok/${integrationId}/disconnect`, {
      method: 'POST',
      body: '{}',
    }),
  tiktokProfile: (integrationId: string) =>
    request<{ ok: boolean; profile?: Record<string, unknown> }>(
      `/api/v1/integrations/tiktok/${integrationId}/profile`,
    ),
  tiktokVideos: (integrationId: string) =>
    request<{ ok: boolean; videos?: Array<Record<string, unknown>> }>(
      `/api/v1/integrations/tiktok/${integrationId}/videos`,
    ),
  tiktokQueryVideos: (integrationId: string, videoIds: string[]) =>
    request<{ ok: boolean; videos?: Array<Record<string, unknown>> }>(
      `/api/v1/integrations/tiktok/${integrationId}/videos/query`,
      { method: 'POST', body: JSON.stringify({ videoIds }) },
    ),
  tiktokEvents: (businessId?: string) =>
    request<{ ok: boolean; events: Array<Record<string, unknown>> }>(
      `/api/v1/integrations/tiktok/events${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`,
    ),
  tiktokSimulate: (body: Record<string, unknown>) =>
    request<{ ok: boolean }>('/api/v1/integrations/tiktok/events/simulate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}

export function openEventStream(onMessage: (data: unknown) => void): () => void {
  const url = `${API_BASE}/api/whatsapp/events/stream`
  const source = new EventSource(url)
  source.onmessage = (event) => {
    try {
      onMessage(JSON.parse(event.data))
    } catch {
      // ignore
    }
  }
  return () => source.close()
}
