import './style.css'
import {
  api,
  getApiOrigin,
  getAuthToken,
  openEventStream,
  setAuthToken,
  type AiActivityEntry,
  type Business,
  type ConversationSummary,
  type LabAuthUser,
  type SafeConfig,
  type StoredEvent,
} from './api'
import {
  bindInbox,
  emptyInboxState,
  loadInbox,
  renderInbox,
  type InboxState,
} from './inboxPanel'

type Section =
  | 'overview'
  | 'businesses'
  | 'inbox'
  | 'users'
  | 'playground'
  | 'ai'
  | 'chat'
  | 'events'
  | 'aiActivity'

type AuthMode = 'login' | 'register' | 'bootstrap'

type Toast = { id: number; kind: 'ok' | 'err' | 'info'; text: string }

declare global {
  interface Window {
    FB?: {
      init: (opts: Record<string, unknown>) => void
      login: (
        cb: (response: { authResponse?: { code?: string } | null; status?: string }) => void,
        opts: Record<string, unknown>,
      ) => void
    }
    fbAsyncInit?: () => void
  }
}

const state = {
  section: 'overview' as Section,
  config: null as SafeConfig | null,
  businesses: [] as Business[],
  selectedBusinessId: '' as string,
  events: [] as StoredEvent[],
  conversations: [] as ConversationSummary[],
  selectedPhone: '' as string,
  memory: [] as Array<{ role: string; content: string }>,
  activities: [] as AiActivityEntry[],
  healthOk: false as boolean | null,
  busy: false,
  toasts: [] as Toast[],
  navOpen: false,
  oauthPending: null as {
    businessId: string
    code: string | null
    wabaId: string | null
    phoneNumberId: string | null
  } | null,
  fbReady: false,
  sendText: '',
  sendTo: '',
  chatComposer: '',
  inbox: emptyInboxState() as InboxState,
  user: null as LabAuthUser | null,
  authMode: 'login' as AuthMode,
  users: [] as LabAuthUser[],
}

let toastSeq = 1
let fbScriptLoading = false

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function toast(kind: Toast['kind'], text: string) {
  const id = toastSeq++
  state.toasts = [...state.toasts.slice(-4), { id, kind, text }]
  render()
  window.setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id)
    renderToastsOnly()
  }, 4200)
}

function renderToastsOnly() {
  const el = document.getElementById('toasts')
  if (el) el.innerHTML = toastHtml()
}

function toastHtml() {
  return `<div id="toasts" class="toast-host">${state.toasts
    .map(
      (t) =>
        `<div class="toast${t.kind === 'err' ? ' err' : ''}" role="status">${escapeHtml(t.text)}</div>`,
    )
    .join('')}</div>`
}

function normalizePhone(value: string) {
  return String(value || '').replace(/\D/g, '')
}

function selectedBusiness(): Business | null {
  const id = state.selectedBusinessId
  return state.businesses.find((b) => b.id === id) || state.businesses[0] || null
}

function ensureSelectedBusiness() {
  if (!state.businesses.length) {
    state.selectedBusinessId = ''
    return
  }
  if (!state.businesses.some((b) => b.id === state.selectedBusinessId)) {
    state.selectedBusinessId = state.businesses[0].id
  }
}

function statusPill(status: string) {
  const s = String(status || 'disconnected')
  const cls =
    s === 'connected' || s === 'ok'
      ? ''
      : s === 'needs_reauth' || s === 'pending' || s === 'error'
        ? ' red'
        : ' gray'
  return `<span class="pill${cls}">${escapeHtml(s)}</span>`
}

function navButton(id: Section, label: string) {
  return `<button class="nav-btn${state.section === id ? ' active' : ''}" type="button" data-nav="${id}">${label}</button>`
}

function renderAuthScreen() {
  if (state.authMode === 'register') {
    return `
    <div class="auth-screen">
      <form id="auth-register" class="card auth-card">
        <h1>Register business</h1>
        <p class="muted">Creates a BUSINESS_OWNER account + main branch.</p>
        <label>Your name <input name="name" required /></label>
        <label>Email <input name="email" type="email" required /></label>
        <label>Password (min 8) <input name="password" type="password" minlength="8" required /></label>
        <label>Business name <input name="businessName" required placeholder="Arohi Salon" /></label>
        <label>Main branch <input name="mainBranchName" value="Main" /></label>
        <button class="btn primary" type="submit">Create account</button>
        <button class="btn ghost" type="button" data-auth-mode="login">Back to login</button>
      </form>
    </div>`
  }
  if (state.authMode === 'bootstrap') {
    return `
    <div class="auth-screen">
      <form id="auth-bootstrap" class="card auth-card">
        <h1>Create first Superadmin</h1>
        <p class="muted">Only works when no SUPERADMIN exists yet.</p>
        <label>Name <input name="name" value="Super Admin" /></label>
        <label>Email <input name="email" type="email" required /></label>
        <label>Password (min 8) <input name="password" type="password" minlength="8" required /></label>
        <button class="btn primary" type="submit">Create superadmin</button>
        <button class="btn ghost" type="button" data-auth-mode="login">Back to login</button>
      </form>
    </div>`
  }
  return `
  <div class="auth-screen">
    <form id="auth-login" class="card auth-card">
      <h1>WhatsApp Lab login</h1>
      <p class="muted">Superadmin sees all businesses. Business owners see only theirs.</p>
      <label>Email <input name="email" type="email" required autocomplete="username" /></label>
      <label>Password <input name="password" type="password" required autocomplete="current-password" /></label>
      <button class="btn primary" type="submit">Login</button>
      <div class="row gap" style="margin-top:0.75rem">
        <button class="btn ghost" type="button" data-auth-mode="register">Register business</button>
        <button class="btn ghost" type="button" data-auth-mode="bootstrap">First superadmin</button>
      </div>
    </form>
  </div>
  ${toastHtml()}
  `
}

function shell(content: string) {
  const biz = selectedBusiness()
  const user = state.user
  return `
  <div class="shell">
    <aside class="sidebar${state.navOpen ? ' open' : ''}">
      <div class="brand">
        <strong>WhatsApp Cloud Lab</strong>
        <span>${escapeHtml(user?.role || '…')} · Inworld + Whisper</span>
      </div>
      <nav class="nav">
        ${navButton('overview', 'Overview')}
        ${navButton('inbox', 'Inbox + tenants')}
        ${user?.role === 'SUPERADMIN' || user?.role === 'BUSINESS_OWNER' ? navButton('users', 'Users') : ''}
        ${navButton('playground', 'Playground')}
        ${navButton('ai', 'AI (Inworld)')}
        ${navButton('businesses', 'Legacy JSON')}
        ${navButton('chat', 'Legacy chat')}
        ${navButton('events', 'Events')}
        ${navButton('aiActivity', 'AI activity')}
      </nav>
      <div class="sidebar-foot">
        <div class="muted small">${escapeHtml(user?.email || '')}</div>
        <div class="muted small">${user?.business ? escapeHtml(user.business.name) : user?.role === 'SUPERADMIN' ? 'All businesses' : ''}</div>
        <button class="btn ghost" type="button" data-action="logout" style="margin-top:0.5rem;width:100%">Logout</button>
        <div class="muted small">API ${escapeHtml(getApiOrigin() || 'same-origin proxy')}</div>
        <div class="muted small">${state.healthOk ? 'Backend online' : state.healthOk === false ? 'Backend offline' : '…'}</div>
        ${biz ? `<div class="muted small">Legacy: ${escapeHtml(biz.name)}</div>` : ''}
      </div>
    </aside>
    <main class="main">
      <header class="topbar">
        <div>
          <button class="mobile-nav-toggle" type="button" data-action="open-nav">Menu</button>
          <h1>${escapeHtml(sectionTitle(state.section))}</h1>
          <p>${escapeHtml(sectionSubtitle(state.section))}</p>
        </div>
        <div class="row">
          <button class="btn ghost" type="button" data-action="refresh" ${state.busy ? 'disabled' : ''}>Refresh</button>
        </div>
      </header>
      <div class="content">${content}</div>
    </main>
    <div class="scrim${state.navOpen ? ' show' : ''}" data-action="close-nav"></div>
  </div>
  ${toastHtml()}
  `
}

function sectionTitle(section: Section) {
  switch (section) {
    case 'overview':
      return 'Overview'
    case 'businesses':
      return 'Businesses (legacy JSON)'
    case 'inbox':
      return 'Shared inbox'
    case 'users':
      return 'Users'
    case 'playground':
      return 'Playground settings'
    case 'ai':
      return 'AI reply'
    case 'chat':
      return 'Chat'
    case 'events':
      return 'Webhook events'
    case 'aiActivity':
      return 'AI activity'
    default:
      return 'Lab'
  }
}

function sectionSubtitle(section: Section) {
  switch (section) {
    case 'overview':
      return 'Shared webhook + one connection per shop'
    case 'businesses':
      return 'Legacy JSON store (still works for lab_local AI)'
    case 'inbox':
      return 'Prisma multi-tenant inbox · branch phones · encrypted tokens'
    case 'users':
      return state.user?.role === 'SUPERADMIN'
        ? 'All lab users'
        : 'Users in your business'
    case 'playground':
      return 'Meta App ID, Embedded Signup config, public callback URL'
    case 'ai':
      return 'Chat + TTS = Inworld · Voice notes STT = Groq Whisper'
    case 'chat':
      return 'Per-business conversations (lab_local when Meta is not connected)'
    case 'events':
      return 'Live webhook + send log'
    case 'aiActivity':
      return 'Pipeline steps for each AI reply'
    default:
      return ''
  }
}

function renderUsers() {
  const rows = state.users
    .map(
      (u) => `
    <tr>
      <td>${escapeHtml(u.name)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td><span class="pill">${escapeHtml(u.role)}</span></td>
      <td>${escapeHtml(u.business?.name || (u.role === 'SUPERADMIN' ? '-' : '-'))}</td>
    </tr>`,
    )
    .join('')
  return `
  <div class="card">
    <h2>Lab users</h2>
    <p class="muted small">SUPERADMIN sees everyone. BUSINESS_OWNER sees only their shop.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Business</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="muted">No users</td></tr>'}</tbody>
      </table>
    </div>
  </div>`
}

function render() {
  const root = document.getElementById('app')
  if (!root) return
  if (!state.user) {
    root.innerHTML = renderAuthScreen()
    bindAuth()
    return
  }
  let body = '<div class="card"><p class="muted">Loading…</p></div>'
  switch (state.section) {
    case 'overview':
      body = renderOverview()
      break
    case 'businesses':
      body = renderBusinesses()
      break
    case 'inbox':
      body = renderInbox(state.inbox)
      break
    case 'users':
      body = renderUsers()
      break
    case 'playground':
      body = renderPlayground()
      break
    case 'ai':
      body = renderAi()
      break
    case 'chat':
      body = renderChat()
      break
    case 'events':
      body = renderEvents()
      break
    case 'aiActivity':
      body = renderAiActivity()
      break
  }
  root.innerHTML = shell(body)
  bindGlobal()
  bindSection()
}

function bindAuth() {
  document.querySelectorAll<HTMLButtonElement>('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.authMode = (btn.dataset.authMode as AuthMode) || 'login'
      render()
    })
  })
  document.getElementById('auth-login')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      const result = await api.login(String(fd.get('email') || ''), String(fd.get('password') || ''))
      setAuthToken(result.token)
      state.user = result.user
      if (result.user.businessId) state.inbox.labBusinessId = result.user.businessId
      toast('ok', `Logged in as ${result.user.role}`)
      await refreshAll()
    } catch (err) {
      toast('err', err instanceof Error ? err.message : 'Login failed')
      render()
    }
  })
  document.getElementById('auth-register')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      const result = await api.registerBusiness({
        email: String(fd.get('email') || ''),
        password: String(fd.get('password') || ''),
        name: String(fd.get('name') || ''),
        businessName: String(fd.get('businessName') || ''),
        mainBranchName: String(fd.get('mainBranchName') || 'Main'),
      })
      setAuthToken(result.token)
      state.user = result.user
      if (result.user.businessId) state.inbox.labBusinessId = result.user.businessId
      toast('ok', 'Business account created')
      state.section = 'inbox'
      await refreshAll()
    } catch (err) {
      toast('err', err instanceof Error ? err.message : 'Register failed')
      render()
    }
  })
  document.getElementById('auth-bootstrap')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      const result = await api.bootstrapSuperadmin({
        email: String(fd.get('email') || ''),
        password: String(fd.get('password') || ''),
        name: String(fd.get('name') || ''),
      })
      setAuthToken(result.token)
      state.user = result.user
      toast('ok', 'Superadmin created')
      await refreshAll()
    } catch (err) {
      toast('err', err instanceof Error ? err.message : 'Bootstrap failed')
      render()
    }
  })
}

function copyRow(label: string, value: string, hint = '') {
  return `
    <div class="copy-row">
      <div>
        <div class="copy-label">${escapeHtml(label)}</div>
        <code class="copy-value">${escapeHtml(value || '-')}</code>
        ${hint ? `<div class="muted small">${escapeHtml(hint)}</div>` : ''}
      </div>
      <button class="btn ghost" type="button" data-copy="${escapeHtml(value || '')}">Copy</button>
    </div>
  `
}

function renderOverview() {
  const cfg = state.config
  if (!cfg) return `<div class="card"><p class="muted">No config yet</p></div>`
  return `
  <div class="grid-2">
    <div class="card">
      <h2>Webhook</h2>
      ${copyRow('Callback URL', cfg.callbackUrl, 'Same URL for every business')}
      ${copyRow('Verify token', cfg.verifyToken)}
      <p class="muted small">Verified: ${cfg.webhookVerifiedAt ? escapeHtml(cfg.webhookVerifiedAt) : 'not yet'}</p>
      <p class="muted small">Posts received: ${cfg.webhookPostsReceived} · In ${cfg.messagesReceived} · Out ${cfg.messagesSent}</p>
    </div>
    <div class="card">
      <h2>Businesses</h2>
      <p><strong>${cfg.connectedBusinessCount}</strong> connected / ${cfg.businessCount} total</p>
      <p class="muted small">AI: Inworld · STT: Groq Whisper · TTS: Inworld</p>
      <p class="muted small">Inworld key: ${cfg.hasInworldApiKey ? escapeHtml(cfg.inworldApiKeyMasked || 'set') : 'missing'}</p>
      <p class="muted small">Whisper key: ${cfg.hasGroqApiKey ? escapeHtml(cfg.groqApiKeyMasked || 'set') : 'missing'}</p>
      <div class="row gap">
        <button class="btn primary" type="button" data-nav="businesses">Manage businesses</button>
        <button class="btn" type="button" data-nav="playground">Playground</button>
      </div>
    </div>
  </div>
  <div class="card" style="margin-top:1rem">
    <h2>Quick lab test</h2>
    <p class="muted">Simulate an inbound WhatsApp text without Meta (uses selected business + lab_local replies).</p>
    <form id="simulate-form" class="form-grid">
      <label>Business
        <select name="businessId">${businessOptionsHtml(true)}</select>
      </label>
      <label>From phone
        <input name="from" value="9779800000001" />
      </label>
      <label class="span-2">Message
        <input name="text" value="Hello, I want to book a haircut" />
      </label>
      <div class="span-2 row gap">
        <button class="btn primary" type="submit">Simulate inbound</button>
        <button class="btn" type="button" data-nav="chat">Open chat</button>
      </div>
    </form>
  </div>
  `
}

function businessOptionsHtml(includeEmpty = false) {
  const opts = state.businesses
    .map(
      (b) =>
        `<option value="${escapeHtml(b.id)}" ${b.id === state.selectedBusinessId ? 'selected' : ''}>${escapeHtml(b.name)} (${escapeHtml(b.whatsapp.status)})</option>`,
    )
    .join('')
  return includeEmpty && !opts
    ? '<option value="">(create a business first)</option>'
    : opts || '<option value="">(none)</option>'
}

function renderBusinesses() {
  const list = state.businesses
    .map((b) => {
      const wa = b.whatsapp
      const selected = b.id === state.selectedBusinessId
      return `
      <article class="card business-card${selected ? ' selected' : ''}" data-business-id="${escapeHtml(b.id)}">
        <div class="row between">
          <div>
            <h3>${escapeHtml(b.name)}</h3>
            <div class="muted small">${escapeHtml(b.id)}</div>
          </div>
          ${statusPill(wa.status)}
        </div>
        <dl class="kv">
          <div><dt>Phone</dt><dd>${escapeHtml(wa.displayPhoneNumber || '-')}</dd></div>
          <div><dt>Phone number ID</dt><dd><code>${escapeHtml(wa.phoneNumberId || '-')}</code></dd></div>
          <div><dt>WABA</dt><dd><code>${escapeHtml(wa.wabaId || '-')}</code></dd></div>
          <div><dt>Token</dt><dd>${wa.hasAccessToken ? escapeHtml(wa.accessTokenMasked || 'set') : '-'}</dd></div>
          <div><dt>WABA subscribed</dt><dd>${wa.wabaSubscribed ? 'yes' : 'no'}</dd></div>
          <div><dt>Auto-reply</dt><dd>${b.autoReplyEnabled ? 'on' : 'off'}</dd></div>
        </dl>
        <div class="row gap wrap">
          <button class="btn ghost" type="button" data-action="select-business" data-id="${escapeHtml(b.id)}">Select</button>
          <button class="btn primary" type="button" data-action="oauth-connect" data-id="${escapeHtml(b.id)}" ${state.config?.metaAppId && state.config?.embeddedSignupConfigId ? '' : 'disabled'}>Connect with Meta</button>
          <button class="btn" type="button" data-action="toggle-manual" data-id="${escapeHtml(b.id)}">Paste token</button>
          ${
            wa.status === 'connected' && wa.wabaId && !wa.wabaSubscribed
              ? `<button class="btn" type="button" data-action="subscribe-waba" data-id="${escapeHtml(b.id)}">Subscribe WABA</button>`
              : ''
          }
          ${
            wa.status !== 'disconnected'
              ? `<button class="btn danger" type="button" data-action="disconnect-wa" data-id="${escapeHtml(b.id)}">Disconnect</button>`
              : ''
          }
          <button class="btn ghost" type="button" data-action="toggle-autoreply" data-id="${escapeHtml(b.id)}">${b.autoReplyEnabled ? 'Disable auto-reply' : 'Enable auto-reply'}</button>
          <button class="btn danger ghost" type="button" data-action="delete-business" data-id="${escapeHtml(b.id)}">Delete</button>
        </div>
        <form class="manual-connect form-grid hidden" data-manual-for="${escapeHtml(b.id)}">
          <label class="span-2">Access token
            <input name="accessToken" autocomplete="off" placeholder="EAA…" required />
          </label>
          <label>Phone number ID
            <input name="phoneNumberId" required />
          </label>
          <label>WABA ID (optional)
            <input name="wabaId" />
          </label>
          <div class="span-2">
            <button class="btn primary" type="submit">Save manual connection</button>
          </div>
        </form>
      </article>
      `
    })
    .join('')

  return `
  <div class="card">
    <h2>Add business</h2>
    <form id="create-business" class="form-inline">
      <input name="name" placeholder="Shop name (e.g. Himalayan Salon)" required />
      <label class="check"><input type="checkbox" name="autoReplyEnabled" checked /> Auto-reply on</label>
      <button class="btn primary" type="submit">Create</button>
    </form>
    <p class="muted small">Each business gets its own WhatsApp token. One shared webhook routes by phone_number_id.</p>
  </div>
  <div class="stack" style="margin-top:1rem">
    ${list || '<div class="card"><p class="muted">No businesses yet. Create one above.</p></div>'}
  </div>
  `
}

function renderPlayground() {
  const cfg = state.config
  const pg = cfg?.playground
  return `
  <div class="card">
    <h2>Meta Embedded Signup</h2>
    <p class="muted">Set these once. Every business uses the same Meta app + config id, then FB.login returns a code for that shop.</p>
    <form id="playground-form" class="form-grid">
      <label>Meta App ID
        <input name="metaAppId" value="${escapeHtml(pg?.metaAppId || cfg?.metaAppId || '')}" placeholder="From Meta Developer → App settings" />
      </label>
      <label>Embedded Signup config ID
        <input name="embeddedSignupConfigId" value="${escapeHtml(pg?.embeddedSignupConfigId || cfg?.embeddedSignupConfigId || '')}" placeholder="WhatsApp → Embedded Signup → Configuration ID" />
      </label>
      <label class="span-2">Meta App Secret ${cfg?.hasMetaAppSecret ? '<span class="pill">saved</span>' : ''}
        <input name="metaAppSecret" type="password" autocomplete="off" placeholder="${cfg?.hasMetaAppSecret ? '•••• (leave blank to keep)' : 'App secret'}" />
      </label>
      <label class="span-2">Public base URL (tunnel / Render)
        <input name="publicBaseUrl" value="${escapeHtml(pg?.publicBaseUrl || cfg?.publicBaseUrl || '')}" placeholder="https://….trycloudflare.com" />
      </label>
      <label class="span-2">Notes
        <textarea name="notes" rows="3">${escapeHtml(pg?.notes || '')}</textarea>
      </label>
      <div class="span-2 row gap">
        <button class="btn primary" type="submit">Save playground</button>
        <button class="btn" type="button" data-action="use-window-origin">Use this browser origin</button>
      </div>
    </form>
  </div>
  <div class="card" style="margin-top:1rem">
    <h2>Webhook (Meta dashboard)</h2>
    ${copyRow('Callback URL', cfg?.callbackUrl || '', 'WhatsApp → Configuration → Callback URL')}
    ${copyRow('Verify token', cfg?.verifyToken || '')}
    <p class="muted small">Subscribe fields: messages, message_status (or message echoes). One callback serves every connected business.</p>
  </div>
  `
}

function renderAi() {
  const cfg = state.config
  if (!cfg) return `<div class="card"><p class="muted">No config</p></div>`
  const voices = (cfg.inworldTtsVoices || [])
    .map(
      (v) =>
        `<option value="${escapeHtml(v)}" ${v === cfg.inworldVoiceId ? 'selected' : ''}>${escapeHtml(v)}</option>`,
    )
    .join('')
  return `
  <div class="grid-2">
    <div class="card">
      <h2>Providers (locked)</h2>
      <ul class="plain-list">
        <li><strong>Chat LLM</strong> - Inworld only</li>
        <li><strong>TTS</strong> - Inworld only</li>
        <li><strong>STT (voice notes)</strong> - Groq Whisper only</li>
      </ul>
      <p class="muted small">Gemini / Ollama / Groq chat / Piper were removed from this lab.</p>
    </div>
    <div class="card">
      <h2>Readiness</h2>
      <p>Auto-reply ready: ${cfg.autoReplyReady ? statusPill('connected') : statusPill('disconnected')}</p>
      <p>Voice STT: ${cfg.voiceTranscriptionReady ? 'ready' : 'needs GROQ_API_KEY'}</p>
      <p>Voice TTS: ${cfg.voiceReplyReady ? 'ready' : 'needs INWORLD_API_KEY'}</p>
      <p class="muted small">Model: ${escapeHtml(cfg.inworldModel)} · Whisper: ${escapeHtml(cfg.groqWhisperModel)}</p>
    </div>
  </div>
  <div class="card" style="margin-top:1rem">
    <h2>Settings</h2>
    <form id="ai-form" class="form-grid">
      <label>Inworld API key ${cfg.hasInworldApiKey ? `<span class="pill">${escapeHtml(cfg.inworldApiKeyMasked || 'set')}</span>` : ''}
        <input name="inworldApiKey" autocomplete="off" placeholder="${cfg.hasInworldApiKey ? '•••• (leave blank to keep)' : 'Base64 Portal key'}" />
      </label>
      <label>Groq API key (Whisper) ${cfg.hasGroqApiKey ? `<span class="pill">${escapeHtml(cfg.groqApiKeyMasked || 'set')}</span>` : ''}
        <input name="groqApiKey" autocomplete="off" placeholder="${cfg.hasGroqApiKey ? '•••• (leave blank to keep)' : 'gsk_…'}" />
      </label>
      <label>Inworld chat model
        <input name="inworldModel" value="${escapeHtml(cfg.inworldModel)}" />
      </label>
      <label>Response mode
        <select name="responseMode">
          <option value="text" ${cfg.responseMode === 'text' ? 'selected' : ''}>Text only</option>
          <option value="voice" ${cfg.responseMode === 'voice' ? 'selected' : ''}>Voice only</option>
          <option value="both" ${cfg.responseMode === 'both' ? 'selected' : ''}>Text + voice</option>
        </select>
      </label>
      <label>Inworld TTS voice
        <select name="inworldVoiceId">${voices}</select>
      </label>
      <label>Inworld TTS model
        <input name="inworldTtsModel" value="${escapeHtml(cfg.inworldTtsModel)}" />
      </label>
      <label class="span-2">Knowledge document
        <textarea name="knowledgeDocument" rows="10">${escapeHtml(cfg.knowledgeDocument || '')}</textarea>
      </label>
      <div class="span-2 row gap">
        <button class="btn primary" type="submit">Save AI settings</button>
        <button class="btn" type="button" data-action="test-tts">Test TTS</button>
      </div>
    </form>
  </div>
  <div class="card" style="margin-top:1rem">
    <h2>Local Inworld test</h2>
    <form id="ai-test-form" class="form-grid">
      <label>Business
        <select name="businessId">${businessOptionsHtml()}</select>
      </label>
      <label>Phone (memory key)
        <input name="phone" value="9779800000001" />
      </label>
      <label class="span-2">Question
        <input name="question" value="What services do you offer?" required />
      </label>
      <div class="span-2">
        <button class="btn primary" type="submit">Run test (no WhatsApp send)</button>
      </div>
    </form>
    <pre id="ai-test-out" class="code-block muted">Reply will show here</pre>
  </div>
  `
}

function chatMessagesHtml(phone: string, businessId: string) {
  const events = state.events
    .filter((e) => {
      if (e.businessId && businessId && e.businessId !== businessId) return false
      const a = normalizePhone(String(e.sender || ''))
      const b = normalizePhone(String(e.recipient || ''))
      const p = normalizePhone(phone)
      return Boolean(p) && (a === p || b === p) && (e.messageText || e.audioClipId)
    })
    .slice()
    .reverse()

  if (!events.length && state.memory.length) {
    return state.memory
      .map(
        (m) => `
      <div class="bubble ${m.role === 'assistant' ? 'out' : 'in'}">
        <div class="bubble-meta">${escapeHtml(m.role)}</div>
        <div class="bubble-text">${escapeHtml(m.content)}</div>
      </div>`,
      )
      .join('')
  }

  if (!events.length) {
    return `<div class="muted pad">No messages yet for this chat.</div>`
  }

  return events
    .map((e) => {
      const outgoing = e.direction === 'outgoing' || normalizePhone(String(e.sender || '')) !== normalizePhone(phone)
      return `
      <div class="bubble ${outgoing ? 'out' : 'in'}">
        <div class="bubble-meta">${escapeHtml(e.messageType || 'text')} · ${escapeHtml(e.status || e.type)} · ${escapeHtml(e.timestamp || '')}</div>
        <div class="bubble-text">${escapeHtml(e.messageText || (e.audioClipId ? '[voice]' : ''))}</div>
        ${
          e.audioClipId
            ? `<audio controls src="${escapeHtml(getApiOrigin() || '')}/api/whatsapp/audio/${escapeHtml(e.audioClipId)}"></audio>`
            : ''
        }
      </div>`
    })
    .join('')
}

function renderChat() {
  const biz = selectedBusiness()
  const phone = state.selectedPhone
  const convList = state.conversations
    .filter((c) => !biz || !c.businessId || c.businessId === biz.id)
    .map(
      (c) => `
      <button class="conv-item${c.phone === phone ? ' active' : ''}" type="button" data-action="select-phone" data-phone="${escapeHtml(c.phone)}">
        <strong>${escapeHtml(c.phone)}</strong>
        <span class="muted small">${escapeHtml(c.lastText || '')}</span>
      </button>`,
    )
    .join('')

  return `
  <div class="chat-layout">
    <aside class="chat-sidebar card">
      <label class="block">Business
        <select id="chat-business">${businessOptionsHtml()}</select>
      </label>
      <div class="conv-list">${convList || '<p class="muted small pad">No conversations yet</p>'}</div>
      <form id="new-chat-form" class="form-inline tight">
        <input name="phone" placeholder="Phone e.g. 97798…" required />
        <button class="btn" type="submit">Open</button>
      </form>
    </aside>
    <section class="chat-main card">
      <div class="chat-header">
        <div>
          <strong>${escapeHtml(phone || 'Select a chat')}</strong>
          <div class="muted small">${biz ? escapeHtml(biz.name) : 'No business'} · ${biz ? statusPill(biz.whatsapp.status) : ''}</div>
        </div>
        <div class="row gap">
          <button class="btn ghost" type="button" data-action="reload-memory" ${phone ? '' : 'disabled'}>Reload</button>
          <button class="btn danger ghost" type="button" data-action="clear-memory" ${phone ? '' : 'disabled'}>Clear memory</button>
        </div>
      </div>
      <div class="chat-thread" id="chat-thread">${phone ? chatMessagesHtml(phone, biz?.id || '') : '<div class="muted pad">Pick a conversation</div>'}</div>
      <form id="chat-send-form" class="chat-composer">
        <input name="to" value="${escapeHtml(phone || state.sendTo)}" placeholder="Recipient phone" required />
        <textarea name="text" rows="2" placeholder="Type a reply…" required>${escapeHtml(state.chatComposer)}</textarea>
        <button class="btn primary" type="submit" ${biz ? '' : 'disabled'}>Send</button>
      </form>
    </section>
  </div>
  `
}

function renderEvents() {
  const rows = state.events
    .slice(0, 80)
    .map(
      (e) => `
    <tr>
      <td class="mono small">${escapeHtml(e.timestamp || '')}</td>
      <td>${escapeHtml(e.type)}</td>
      <td>${escapeHtml(e.businessId || '-')}</td>
      <td>${escapeHtml(e.direction || '-')}</td>
      <td>${escapeHtml(e.sender || '-')}</td>
      <td>${escapeHtml(e.recipient || '-')}</td>
      <td>${escapeHtml((e.messageText || '').slice(0, 120))}</td>
      <td>${statusPill(e.status || '')}</td>
    </tr>`,
    )
    .join('')
  return `
  <div class="card">
    <div class="row between">
      <h2>Recent events</h2>
      <button class="btn ghost" type="button" data-action="refresh">Refresh</button>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Time</th><th>Type</th><th>Business</th><th>Dir</th><th>From</th><th>To</th><th>Text</th><th>Status</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="8" class="muted">No events yet</td></tr>'}</tbody>
      </table>
    </div>
  </div>
  `
}

function renderAiActivity() {
  const cards = state.activities
    .map((a) => {
      const steps = (a.steps || [])
        .map(
          (s) =>
            `<li class="step step-${escapeHtml(s.status)}"><strong>${escapeHtml(s.label)}</strong> ${s.detail ? `<span class="muted">${escapeHtml(s.detail)}</span>` : ''}</li>`,
        )
        .join('')
      return `
      <article class="card">
        <div class="row between">
          <div>
            <strong>${escapeHtml(a.provider || 'inworld')}</strong>
            <span class="muted small"> · ${escapeHtml(a.phone || '')} · ${escapeHtml(a.businessId || '')}</span>
          </div>
          ${a.ok === false ? statusPill('error') : a.pending ? statusPill('pending') : statusPill('ok')}
        </div>
        <p class="small">${escapeHtml(a.question || '')}</p>
        <p>${escapeHtml(a.reply || a.error || a.currentStepLabel || '')}</p>
        <ul class="steps">${steps}</ul>
        <div class="muted small">${escapeHtml(a.timestamp || '')}</div>
      </article>`
    })
    .join('')
  return `
  <div class="row between" style="margin-bottom:0.75rem">
    <p class="muted">Latest Inworld pipelines</p>
    <button class="btn danger ghost" type="button" data-action="clear-ai-activity">Clear</button>
  </div>
  <div class="stack">${cards || '<div class="card"><p class="muted">No AI activity yet</p></div>'}</div>
  `
}

function bindGlobal() {
  document.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.section = btn.dataset.nav as Section
      state.navOpen = false
      render()
      void refreshSectionData()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-action="logout"]').forEach((el) => {
    el.addEventListener('click', () => {
      setAuthToken(null)
      state.user = null
      state.users = []
      state.authMode = 'login'
      toast('ok', 'Logged out')
      render()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-action="open-nav"]').forEach((el) => {
    el.addEventListener('click', () => {
      state.navOpen = true
      render()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-action="close-nav"]').forEach((el) => {
    el.addEventListener('click', () => {
      state.navOpen = false
      render()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-action="refresh"]').forEach((el) => {
    el.addEventListener('click', () => void refreshAll())
  })
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy || '')
        toast('ok', 'Copied')
      } catch {
        toast('err', 'Copy failed')
      }
    })
  })
}

function bindSection() {
  if (state.section === 'overview') {
    document.getElementById('simulate-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      try {
        state.busy = true
        const result = await api.simulateInbound({
          businessId: String(fd.get('businessId') || ''),
          from: String(fd.get('from') || ''),
          text: String(fd.get('text') || ''),
        })
        toast('ok', result.note || 'Simulated inbound')
        if (result.businessId) state.selectedBusinessId = result.businessId
        if (result.from) state.selectedPhone = result.from
        await refreshAll()
        state.section = 'chat'
        render()
      } catch (err) {
        toast('err', err instanceof Error ? err.message : 'Simulate failed')
      } finally {
        state.busy = false
      }
    })
  }

  if (state.section === 'inbox') {
    bindInbox(state.inbox, { toast, render })
  }

  if (state.section === 'businesses') {
    document.getElementById('create-business')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      try {
        const result = await api.createBusiness({
          name: String(fd.get('name') || ''),
          autoReplyEnabled: Boolean(fd.get('autoReplyEnabled')),
        })
        applyConfig(result.config)
        state.selectedBusinessId = result.business.id
        toast('ok', `Created ${result.business.name}`)
        render()
      } catch (err) {
        toast('err', err instanceof Error ? err.message : 'Create failed')
      }
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="select-business"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedBusinessId = btn.dataset.id || ''
        render()
      })
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="toggle-manual"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const form = document.querySelector<HTMLFormElement>(
          `[data-manual-for="${btn.dataset.id}"]`,
        )
        form?.classList.toggle('hidden')
      })
    })

    document.querySelectorAll<HTMLFormElement>('[data-manual-for]').forEach((form) => {
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault()
        const id = form.getAttribute('data-manual-for') || ''
        const fd = new FormData(form)
        try {
          const result = await api.manualConnect(id, {
            accessToken: String(fd.get('accessToken') || ''),
            phoneNumberId: String(fd.get('phoneNumberId') || ''),
            wabaId: String(fd.get('wabaId') || '') || undefined,
          })
          applyConfig(result.config)
          toast('ok', 'WhatsApp connected (manual)')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Manual connect failed')
        }
      })
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="oauth-connect"]').forEach((btn) => {
      btn.addEventListener('click', () => void startEmbeddedSignup(btn.dataset.id || ''))
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="disconnect-wa"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Disconnect WhatsApp for this business?')) return
        try {
          const result = await api.disconnectWhatsApp(btn.dataset.id || '')
          applyConfig(result.config)
          toast('ok', 'Disconnected')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Disconnect failed')
        }
      })
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="subscribe-waba"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const result = await api.subscribeWaba(btn.dataset.id || '')
          applyConfig(result.config)
          toast('ok', 'WABA subscribed')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Subscribe failed')
        }
      })
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="toggle-autoreply"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id || ''
        const biz = state.businesses.find((b) => b.id === id)
        if (!biz) return
        try {
          const result = await api.updateBusiness(id, { autoReplyEnabled: !biz.autoReplyEnabled })
          applyConfig(result.config)
          toast('ok', result.business.autoReplyEnabled ? 'Auto-reply on' : 'Auto-reply off')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Update failed')
        }
      })
    })

    document.querySelectorAll<HTMLButtonElement>('[data-action="delete-business"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this business and its WhatsApp connection?')) return
        try {
          const result = await api.deleteBusiness(btn.dataset.id || '')
          applyConfig(result.config)
          toast('ok', 'Business deleted')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Delete failed')
        }
      })
    })
  }

  if (state.section === 'playground') {
    document.getElementById('playground-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      try {
        const result = await api.savePlaygroundSettings({
          metaAppId: String(fd.get('metaAppId') || ''),
          metaAppSecret: String(fd.get('metaAppSecret') || ''),
          embeddedSignupConfigId: String(fd.get('embeddedSignupConfigId') || ''),
          publicBaseUrl: String(fd.get('publicBaseUrl') || ''),
          notes: String(fd.get('notes') || ''),
        })
        applyConfig(result.config)
        toast('ok', 'Playground saved')
        ensureFacebookSdk()
        render()
      } catch (err) {
        toast('err', err instanceof Error ? err.message : 'Save failed')
      }
    })
    document.querySelectorAll<HTMLElement>('[data-action="use-window-origin"]').forEach((el) => {
      el.addEventListener('click', async () => {
        try {
          const result = await api.setPublicBase(window.location.origin)
          applyConfig(result.config)
          toast('ok', `Public base → ${result.publicBaseUrl}`)
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Failed')
        }
      })
    })
  }

  if (state.section === 'ai') {
    document.getElementById('ai-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      try {
        const result = await api.saveAutoReply({
          inworldApiKey: String(fd.get('inworldApiKey') || ''),
          groqApiKey: String(fd.get('groqApiKey') || ''),
          inworldModel: String(fd.get('inworldModel') || ''),
          inworldVoiceId: String(fd.get('inworldVoiceId') || ''),
          inworldTtsModel: String(fd.get('inworldTtsModel') || ''),
          responseMode: String(fd.get('responseMode') || 'text'),
          knowledgeDocument: String(fd.get('knowledgeDocument') || ''),
        })
        applyConfig(result.config)
        toast('ok', 'AI settings saved')
        render()
      } catch (err) {
        toast('err', err instanceof Error ? err.message : 'Save failed')
      }
    })
    document.querySelectorAll<HTMLElement>('[data-action="test-tts"]').forEach((el) => {
      el.addEventListener('click', async () => {
        try {
          const result = await api.testTts()
          if (result.audioClipId) {
            toast('ok', `TTS ok · clip ${result.audioClipId}`)
            window.open(
              `${getApiOrigin() || ''}/api/whatsapp/audio/${result.audioClipId}`,
              '_blank',
            )
          } else toast('err', result.error || 'TTS failed')
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'TTS failed')
        }
      })
    })
    document.getElementById('ai-test-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      const out = document.getElementById('ai-test-out')
      if (out) out.textContent = 'Running Inworld…'
      try {
        const result = await api.testAutoReply(
          String(fd.get('question') || ''),
          String(fd.get('phone') || ''),
          String(fd.get('businessId') || ''),
        )
        if (out) {
          out.textContent = result.ok
            ? String(result.reply || '')
            : `Error: ${result.error || 'failed'}`
        }
        toast(result.ok ? 'ok' : 'err', result.ok ? 'Inworld reply ready' : result.error || 'failed')
        await loadAiActivity()
      } catch (err) {
        if (out) out.textContent = err instanceof Error ? err.message : 'failed'
        toast('err', err instanceof Error ? err.message : 'Test failed')
      }
    })
  }

  if (state.section === 'chat') {
    document.getElementById('chat-business')?.addEventListener('change', async (ev) => {
      state.selectedBusinessId = (ev.target as HTMLSelectElement).value
      await loadConversations()
      render()
    })
    document.querySelectorAll<HTMLButtonElement>('[data-action="select-phone"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.selectedPhone = btn.dataset.phone || ''
        await loadMemory()
        render()
      })
    })
    document.getElementById('new-chat-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      state.selectedPhone = normalizePhone(String(fd.get('phone') || ''))
      void loadMemory().then(() => render())
    })
    document.getElementById('chat-send-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const fd = new FormData(ev.target as HTMLFormElement)
      const biz = selectedBusiness()
      if (!biz) {
        toast('err', 'Create/select a business first')
        return
      }
      const to = normalizePhone(String(fd.get('to') || ''))
      const text = String(fd.get('text') || '').trim()
      state.chatComposer = text
      try {
        const result = await api.send({ businessId: biz.id, to, text })
        if (!result.ok) throw new Error(result.error || 'Send failed')
        state.selectedPhone = to
        state.chatComposer = ''
        toast('ok', result.messageId ? `Sent ${result.messageId}` : 'Sent')
        await refreshAll()
        render()
      } catch (err) {
        toast('err', err instanceof Error ? err.message : 'Send failed')
      }
    })
    document.querySelectorAll<HTMLElement>('[data-action="reload-memory"]').forEach((el) => {
      el.addEventListener('click', () => void loadMemory().then(() => render()))
    })
    document.querySelectorAll<HTMLElement>('[data-action="clear-memory"]').forEach((el) => {
      el.addEventListener('click', async () => {
        if (!state.selectedPhone) return
        if (!confirm('Clear chat memory for this phone?')) return
        try {
          await api.clearMemory(state.selectedPhone, state.selectedBusinessId || undefined)
          state.memory = []
          toast('ok', 'Memory cleared')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Clear failed')
        }
      })
    })
  }

  if (state.section === 'aiActivity') {
    document.querySelectorAll<HTMLElement>('[data-action="clear-ai-activity"]').forEach((el) => {
      el.addEventListener('click', async () => {
        try {
          await api.clearAiActivity()
          state.activities = []
          toast('ok', 'Cleared')
          render()
        } catch (err) {
          toast('err', err instanceof Error ? err.message : 'Clear failed')
        }
      })
    })
  }
}

function applyConfig(config: SafeConfig) {
  state.config = config
  state.businesses = config.businesses || []
  ensureSelectedBusiness()
}

async function loadConversations() {
  try {
    const data = await api.conversations(state.selectedBusinessId || undefined)
    state.conversations = data.conversations || []
  } catch {
    state.conversations = []
  }
}

async function loadMemory() {
  if (!state.selectedPhone) {
    state.memory = []
    return
  }
  try {
    const data = await api.getMemory(state.selectedPhone, state.selectedBusinessId || undefined)
    state.memory = data.messages || []
  } catch {
    state.memory = []
  }
}

async function loadAiActivity() {
  try {
    const data = await api.aiActivity(40)
    state.activities = data.activities || []
  } catch {
    state.activities = []
  }
}

async function refreshSectionData() {
  if (state.section === 'chat') {
    await loadConversations()
    await loadMemory()
    render()
  }
  if (state.section === 'inbox') {
    try {
      await loadInbox(state.inbox)
    } catch (err) {
      toast('err', err instanceof Error ? err.message : 'Inbox load failed')
    }
    render()
  }
  if (state.section === 'users') {
    try {
      const data = await api.listUsers()
      state.users = data.users || []
    } catch (err) {
      toast('err', err instanceof Error ? err.message : 'Users load failed')
    }
    render()
  }
  if (state.section === 'aiActivity') {
    await loadAiActivity()
    render()
  }
}

async function refreshAll() {
  state.busy = true
  try {
    if (getAuthToken() && !state.user) {
      try {
        const me = await api.me()
        state.user = me.user
        if (me.user.businessId) state.inbox.labBusinessId = me.user.businessId
      } catch {
        setAuthToken(null)
        state.user = null
      }
    }
    if (!state.user) {
      state.busy = false
      render()
      return
    }
    const [health, config, events] = await Promise.all([
      api.health().catch(() => ({ ok: false })),
      api.getConfig(),
      api.events(120),
    ])
    state.healthOk = Boolean(health.ok)
    applyConfig(config)
    state.events = events.events || []
    if (state.section === 'chat') {
      await loadConversations()
      await loadMemory()
    }
    if (state.section === 'inbox') {
      await loadInbox(state.inbox).catch(() => {})
    }
    if (state.section === 'users') {
      const data = await api.listUsers().catch(() => ({ users: [] as LabAuthUser[] }))
      state.users = data.users || []
    }
    if (state.section === 'aiActivity' || state.section === 'ai') {
      await loadAiActivity()
    }
    try {
      await api.setPublicBase(window.location.origin)
    } catch {
      // optional
    }
  } catch (err) {
    state.healthOk = false
    const status = (err as { status?: number })?.status
    if (status === 401) {
      setAuthToken(null)
      state.user = null
    }
    toast('err', err instanceof Error ? err.message : 'Refresh failed')
  } finally {
    state.busy = false
    render()
  }
}

function ensureFacebookSdk() {
  const appId = state.config?.metaAppId || state.config?.facebookSdkAppId
  if (!appId) return
  window.fbAsyncInit = () => {
    window.FB?.init({
      appId,
      autoLogAppEvents: true,
      xfbml: true,
      version: state.config?.apiVersion || 'v21.0',
    })
    state.fbReady = true
  }
  if (document.getElementById('facebook-jssdk')) {
    if (window.FB) {
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: state.config?.apiVersion || 'v21.0',
      })
      state.fbReady = true
    }
    return
  }
  if (fbScriptLoading) return
  fbScriptLoading = true
  const script = document.createElement('script')
  script.id = 'facebook-jssdk'
  script.async = true
  script.defer = true
  script.src = 'https://connect.facebook.net/en_US/sdk.js'
  document.body.appendChild(script)
}

function listenEmbeddedSignupMessages() {
  window.addEventListener('message', (event) => {
    if (typeof event.origin !== 'string' || !event.origin.includes('facebook.com')) return
    let data: unknown = event.data
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data)
      } catch {
        return
      }
    }
    const payload = data as {
      type?: string
      event?: string
      data?: { phone_number_id?: string; waba_id?: string }
    }
    if (payload?.type !== 'WA_EMBEDDED_SIGNUP') return
    if (!state.oauthPending) return
    if (payload.event === 'FINISH' || payload.event === 'FINISH_ONLY_WABA') {
      state.oauthPending.phoneNumberId = payload.data?.phone_number_id || null
      state.oauthPending.wabaId = payload.data?.waba_id || null
      void maybeCompleteOauth()
    }
  })
}

async function maybeCompleteOauth() {
  const pending = state.oauthPending
  if (!pending?.businessId || !pending.code || !pending.phoneNumberId) return
  try {
    const result = await api.oauthConnect(pending.businessId, {
      code: pending.code,
      phoneNumberId: pending.phoneNumberId,
      wabaId: pending.wabaId || undefined,
    })
    applyConfig(result.config)
    state.oauthPending = null
    toast('ok', result.note || 'WhatsApp connected')
    state.section = 'businesses'
    render()
  } catch (err) {
    toast('err', err instanceof Error ? err.message : 'OAuth connect failed')
  }
}

async function startEmbeddedSignup(businessId: string) {
  if (!businessId) return
  const cfg = state.config
  if (!cfg?.metaAppId || !cfg.embeddedSignupConfigId) {
    toast('err', 'Set Meta App ID + Embedded Signup config ID in Playground first')
    state.section = 'playground'
    render()
    return
  }
  if (!cfg.hasMetaAppSecret) {
    toast('err', 'Save Meta App Secret in Playground (needed to exchange the OAuth code)')
    state.section = 'playground'
    render()
    return
  }
  ensureFacebookSdk()
  if (!window.FB) {
    toast('info', 'Loading Facebook SDK… try again in a second')
    return
  }
  state.oauthPending = {
    businessId,
    code: null,
    wabaId: null,
    phoneNumberId: null,
  }
  window.FB.login(
    (response) => {
      const code = response?.authResponse?.code
      if (!code) {
        toast('err', 'Embedded Signup cancelled or no code returned')
        state.oauthPending = null
        return
      }
      if (state.oauthPending) state.oauthPending.code = code
      toast('info', 'Got OAuth code - waiting for phone_number_id from Meta…')
      window.setTimeout(() => {
        if (state.oauthPending?.code && !state.oauthPending.phoneNumberId) {
          toast(
            'err',
            'No phone_number_id from WA_EMBEDDED_SIGNUP yet. Finish the Meta popup, or use Paste token.',
          )
        }
      }, 12000)
      void maybeCompleteOauth()
    },
    {
      config_id: cfg.embeddedSignupConfigId,
      response_type: 'code',
      override_default_response_type: true,
      extras: {
        setup: {},
        featureType: '',
        sessionInfoVersion: '3',
      },
    },
  )
}

function onSse(data: unknown) {
  const msg = data as {
    kind?: string
    event?: StoredEvent
    activity?: AiActivityEntry
    businessId?: string
  }
  if (msg.kind === 'event' && msg.event) {
    state.events = [msg.event, ...state.events.filter((e) => e.id !== msg.event!.id)].slice(0, 200)
    if (state.section === 'events' || state.section === 'chat') render()
  }
  if (msg.kind === 'event_update' && msg.event) {
    state.events = state.events.map((e) => (e.id === msg.event!.id ? msg.event! : e))
    if (state.section === 'events' || state.section === 'chat') render()
  }
  if (msg.kind === 'ai_activity' && msg.activity) {
    const id = msg.activity.id
    const idx = state.activities.findIndex((a) => a.id === id)
    if (idx >= 0) state.activities[idx] = msg.activity
    else state.activities = [msg.activity, ...state.activities].slice(0, 40)
    if (state.section === 'aiActivity') render()
  }
  if (msg.kind === 'connection') {
    void refreshAll()
  }
}

async function boot() {
  listenEmbeddedSignupMessages()
  render()
  await refreshAll()
  ensureFacebookSdk()
  openEventStream(onSse)
}

void boot()
