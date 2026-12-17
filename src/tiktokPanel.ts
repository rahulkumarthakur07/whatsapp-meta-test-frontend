/**
 * Separate TikTok lab menu: app settings, Login Kit connect, webhooks, profile, videos.
 */

export type TikTokTab = 'overview' | 'settings' | 'connect' | 'webhooks' | 'profile' | 'messaging'

export type TikTokIntegration = {
  id: string
  businessId: string
  openId: string
  unionId?: string | null
  displayName?: string | null
  username?: string | null
  avatarUrl?: string | null
  apiKind?: string
  scopes?: string
  status: string
  lastError?: string | null
  tokenExpiresAt?: string | null
  hasAccessToken?: boolean
  accessTokenMasked?: string | null
}

export type TikTokWebhookEvent = {
  id: string
  eventType: string
  clientKey?: string | null
  userOpenId?: string | null
  processingStatus: string
  errorInfo?: string | null
  receivedAt: string
  integration?: { id: string; businessId: string; openId: string; displayName?: string | null } | null
  payload?: Record<string, unknown> | null
}

export type TikTokPanelState = {
  tab: TikTokTab
  businessId: string
  config: {
    configured: boolean
    settings: {
      clientKey: string
      hasClientSecret: boolean
      clientSecretMasked: string | null
      redirectUri: string
      frontendOrigin: string
      scopes: string
      messagingScopes: string
      messagingAuthUrl: string
      sandboxMode: boolean
      notes: string
    } | null
    redirectUri: string
    webhookCallbackUrl: string
    businessMessagingWebhookUrl?: string
    docs?: Record<string, string>
  } | null
  integrations: TikTokIntegration[]
  events: TikTokWebhookEvent[]
  profile: Record<string, unknown> | null
  videos: Array<Record<string, unknown>>
  conversations: Array<Record<string, unknown>>
  messages: Array<Record<string, unknown>>
  selectedIntegrationId: string
  selectedConversationId: string
  conversationType: 'SINGLE' | 'STRANGER'
  draft: {
    clientKey: string
    clientSecret: string
    redirectUri: string
    frontendOrigin: string
    scopes: string
    messagingScopes: string
    messagingAuthUrl: string
    sandboxMode: boolean
    notes: string
    manualOpenId: string
    manualAccessToken: string
    manualRefreshToken: string
    simulateEvent: string
    simulateOpenId: string
    videoIds: string
    messageText: string
  }
  busy: boolean
  lastError: string | null
}

export function emptyTikTokState(): TikTokPanelState {
  return {
    tab: 'overview',
    businessId: '',
    config: null,
    integrations: [],
    events: [],
    profile: null,
    videos: [],
    conversations: [],
    messages: [],
    selectedIntegrationId: '',
    selectedConversationId: '',
    conversationType: 'SINGLE',
    draft: {
      clientKey: '',
      clientSecret: '',
      redirectUri: '',
      frontendOrigin: '',
      scopes: 'user.info.basic,user.info.profile',
      messagingScopes:
        'user.info.basic,user.info.profile,user.account.type,message.list.read,message.list.send,message.list.manage',
      messagingAuthUrl: '',
      sandboxMode: true,
      notes: '',
      manualOpenId: '',
      manualAccessToken: '',
      manualRefreshToken: '',
      simulateEvent: 'authorization.removed',
      simulateOpenId: '',
      videoIds: '',
      messageText: '',
    },
    busy: false,
    lastError: null,
  }
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function statusPill(status: string) {
  const s = String(status || 'disconnected')
  const cls =
    s === 'CONNECTED' || s === 'DONE' || s === 'connected'
      ? ''
      : s === 'NEEDS_REAUTH' || s === 'ERROR' || s === 'FAILED'
        ? ' red'
        : ' gray'
  return `<span class="pill${cls}">${escapeHtml(s)}</span>`
}

function tabBtn(id: TikTokTab, label: string, active: TikTokTab) {
  return `<button class="tt-tab${active === id ? ' active' : ''}" type="button" data-tt-tab="${id}">${label}</button>`
}

function copyRow(label: string, value: string, emptyHint = 'Not set') {
  const filled = Boolean(String(value || '').trim())
  return `
    <div class="copy-row${filled ? '' : ' empty'}">
      <div>
        <strong>${escapeHtml(label)}</strong>
        <code>${escapeHtml(filled ? value : emptyHint)}</code>
      </div>
      <button class="btn ghost" type="button" data-copy="${escapeHtml(filled ? value : '')}" ${filled ? '' : 'disabled'}>Copy</button>
    </div>`
}

export function renderTikTokPanel(
  state: TikTokPanelState,
  opts: { isSuperAdmin: boolean; businessOptionsHtml: string },
) {
  const cfg = state.config
  const connected = state.integrations.filter((i) => i.status === 'CONNECTED')
  const selected =
    state.integrations.find((i) => i.id === state.selectedIntegrationId) ||
    connected[0] ||
    state.integrations[0] ||
    null

  let body = ''
  switch (state.tab) {
    case 'settings':
      body = opts.isSuperAdmin
        ? renderSettings(state)
        : `<div class="card"><p class="muted">Only Superadmin can edit TikTok app credentials.</p></div>`
      break
    case 'connect':
      body = renderConnect(state, opts.businessOptionsHtml, selected)
      break
    case 'webhooks':
      body = renderWebhooks(state, opts.isSuperAdmin)
      break
    case 'profile':
      body = renderProfile(state, selected)
      break
    case 'messaging':
      body = renderMessaging(state, selected, opts.isSuperAdmin)
      break
    default:
      body = renderOverview(state, opts.isSuperAdmin)
  }

  return `
  <div class="tt-panel">
    <section class="tt-hero od-card">
      <div>
        <p class="tt-kicker">TikTok for Developers</p>
        <h2>TikTok integration lab</h2>
        <p class="muted">Login Kit, Business Messaging, webhooks, profile, and videos - separate from WhatsApp.</p>
      </div>
      <div class="tt-hero-meta">
        <div>${cfg?.configured ? statusPill('CONNECTED') : statusPill('SETUP')}</div>
        <div class="muted small">${escapeHtml(cfg?.settings?.sandboxMode ? 'Sandbox mode flag on' : 'Production mode flag')}</div>
      </div>
    </section>

    <div class="tt-tabs">
      ${tabBtn('overview', 'Overview', state.tab)}
      ${opts.isSuperAdmin ? tabBtn('settings', 'App settings', state.tab) : ''}
      ${tabBtn('connect', 'Connect', state.tab)}
      ${tabBtn('messaging', 'Messaging', state.tab)}
      ${tabBtn('webhooks', 'Webhooks', state.tab)}
      ${tabBtn('profile', 'Profile & videos', state.tab)}
    </div>

    ${state.lastError ? `<div class="card tt-error"><p>${escapeHtml(state.lastError)}</p></div>` : ''}
    ${body}
  </div>`
}

function renderOverview(state: TikTokPanelState, isSuperAdmin: boolean) {
  const cfg = state.config
  const docs = cfg?.docs || {}
  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>Callback URLs</h3>
      <p class="muted small">Paste each URL into the matching TikTok Developer Portal field. Do not put the OAuth redirect into Webhook Callback - Test event will fail.</p>
      ${copyRow('Login Kit webhook (Callback URL / Test event)', cfg?.webhookCallbackUrl || '')}
      ${copyRow('Business Messaging webhook (DIRECT_MESSAGE)', cfg?.businessMessagingWebhookUrl || '')}
      ${copyRow('OAuth redirect URI (Login Kit only - browser)', cfg?.redirectUri || '')}
      ${copyRow(
        'Frontend return URL (lab UI after connect)',
        cfg?.settings?.frontendOrigin || '',
        'Not set - add in App settings (e.g. https://yetiwize.com)',
      )}
      ${
        !cfg?.settings?.frontendOrigin && isSuperAdmin
          ? `<button class="btn ghost" type="button" data-tt-tab="settings">Set frontend return URL</button>`
          : ''
      }
      <p class="muted small">Webhook Test event needs Client secret saved in App settings first. URLs must be HTTPS.</p>
    </section>
    <section class="od-card">
      <h3>Status</h3>
      <ul class="tt-list">
        <li>App configured: <strong>${cfg?.configured ? 'yes' : 'no'}</strong>${!cfg?.configured ? ' <span class="muted small">(need client key + secret)</span>' : ''}</li>
        <li>Client key: <code>${escapeHtml(cfg?.settings?.clientKey || '—')}</code></li>
        <li>Secret saved: <strong>${cfg?.settings?.hasClientSecret ? 'yes' : 'no'}</strong>${!cfg?.settings?.hasClientSecret ? ' <span class="muted small">(paste secret in App settings)</span>' : ''}</li>
        <li>Frontend return URL: <strong>${cfg?.settings?.frontendOrigin ? 'set' : 'missing'}</strong></li>
        <li>Connected accounts (this business): <strong>${state.integrations.filter((i) => i.status === 'CONNECTED').length}</strong></li>
        <li>Business Messaging connections: <strong>${state.integrations.filter((i) => i.apiKind === 'BUSINESS_MESSAGING' && i.status === 'CONNECTED').length}</strong></li>
        <li>Webhook events loaded: <strong>${state.events.length}</strong></li>
      </ul>
      ${
        isSuperAdmin
          ? `<div class="row"><button class="btn primary" type="button" data-tt-tab="settings">Open app settings</button></div>`
          : `<div class="row"><button class="btn primary" type="button" data-tt-tab="messaging">Open messaging</button></div>`
      }
    </section>
    <section class="od-card tt-span">
      <h3>Docs</h3>
      <div class="tt-doc-links">
        ${docLink('Overview', docs.overview)}
        ${docLink('Create an app', docs.createApp)}
        ${docLink('Login Kit (Web)', docs.loginKit)}
        ${docLink('Business Messaging get started', docs.getStarted)}
        ${docLink('BM authentication', docs.authentication)}
        ${docLink('BM webhooks', docs.bmWebhooks)}
        ${docLink('Send message', docs.sendMessage)}
        ${docLink('Sandbox', docs.sandbox)}
      </div>
    </section>
  </div>`
}

function docLink(label: string, href?: string) {
  if (!href) return ''
  return `<a class="tt-doc" href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(label)}</a>`
}

function renderSettings(state: TikTokPanelState) {
  const d = state.draft
  return `
  <form id="tt-settings-form" class="od-card form-grid">
    <h3>TikTok app credentials</h3>
    <p class="muted small">From developers.tiktok.com → Manage apps → Credentials. Prefer Sandbox while testing.</p>
    <label>Client key
      <input name="clientKey" value="${escapeHtml(d.clientKey)}" autocomplete="off" />
    </label>
    <label>Client secret ${state.config?.settings?.hasClientSecret ? `(saved ${escapeHtml(state.config.settings.clientSecretMasked || '')})` : ''}
      <input name="clientSecret" type="password" value="" placeholder="${state.config?.settings?.hasClientSecret ? 'Leave blank to keep current' : 'Paste client secret'}" autocomplete="off" />
    </label>
    <label>OAuth redirect URI override (optional)
      <input name="redirectUri" value="${escapeHtml(d.redirectUri)}" placeholder="Empty = lab default API callback" />
    </label>
    <label>Frontend return URL
      <input name="frontendOrigin" value="${escapeHtml(d.frontendOrigin)}" placeholder="https://yetiwize.com" />
    </label>
    <p class="muted small">After TikTok connect, users land on this UI URL (not the API host). Example: <code>https://yetiwize.com</code></p>
    <label>Login Kit scopes (comma-separated)
      <input name="scopes" value="${escapeHtml(d.scopes)}" />
    </label>
    <label>Business Messaging scopes
      <input name="messagingScopes" value="${escapeHtml(d.messagingScopes)}" />
    </label>
    <label>Business Messaging auth URL (optional paste from portal)
      <textarea name="messagingAuthUrl" rows="2" placeholder="TikTok account holder authorization URL from Business API portal">${escapeHtml(d.messagingAuthUrl)}</textarea>
    </label>
    <p class="muted small">Portal: My Apps → Basic Information → TikTok account holder authorization URL. Enable Business Messaging permission first.</p>
    <label class="check-row"><input type="checkbox" name="sandboxMode" ${d.sandboxMode ? 'checked' : ''} /> Sandbox mode (lab flag)</label>
    <label>Notes
      <textarea name="notes" rows="3">${escapeHtml(d.notes)}</textarea>
    </label>
    <div class="row">
      <button class="btn primary" type="submit" ${state.busy ? 'disabled' : ''}>Save TikTok settings</button>
    </div>
  </form>`
}

function renderConnect(
  state: TikTokPanelState,
  businessOptionsHtml: string,
  selected: TikTokIntegration | null,
) {
  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>Login Kit connect</h3>
      <label>Business
        <select id="tt-business">${businessOptionsHtml}</select>
      </label>
      <p class="muted small">Redirect URI must match the app: <code>${escapeHtml(state.config?.redirectUri || '')}</code></p>
      <div class="row">
        <button class="btn primary" type="button" data-action="tt-oauth-start" ${state.busy ? 'disabled' : ''}>Continue with TikTok (Login Kit)</button>
        <button class="btn ghost" type="button" data-action="tt-oauth-messaging" ${state.busy ? 'disabled' : ''}>Connect Business Messaging</button>
      </div>
    </section>
    <section class="od-card">
      <h3>Manual token (sandbox / lab)</h3>
      <p class="muted small">Paste open_id + access token when Embedded OAuth is not ready yet.</p>
      <label>open_id<input id="tt-manual-openid" value="${escapeHtml(state.draft.manualOpenId)}" /></label>
      <label>access_token<input id="tt-manual-access" value="${escapeHtml(state.draft.manualAccessToken)}" /></label>
      <label>refresh_token (optional)<input id="tt-manual-refresh" value="${escapeHtml(state.draft.manualRefreshToken)}" /></label>
      <label>API kind
        <select id="tt-manual-kind">
          <option value="LOGIN_KIT">Login Kit</option>
          <option value="BUSINESS_MESSAGING">Business Messaging</option>
        </select>
      </label>
      <button class="btn ghost" type="button" data-action="tt-manual-connect" ${state.busy ? 'disabled' : ''}>Save connection</button>
    </section>
    <section class="od-card tt-span">
      <h3>Connections ${selected ? `<span class="muted small">selected ${escapeHtml(selected.openId)}</span>` : ''}</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Account</th><th>Kind</th><th>Status</th><th>Scopes</th><th></th></tr></thead>
          <tbody>${
            state.integrations
              .map(
                (i) => `
    <tr>
      <td>
        <button class="linkish" type="button" data-tt-select="${escapeHtml(i.id)}">${escapeHtml(i.displayName || i.username || i.openId)}</button>
        <div class="muted small">${escapeHtml(i.openId)}</div>
      </td>
      <td><span class="pill gray">${escapeHtml(i.apiKind || 'LOGIN_KIT')}</span></td>
      <td>${statusPill(i.status)}</td>
      <td class="muted small">${escapeHtml(i.scopes || '—')}</td>
      <td class="row tight">
        <button class="btn ghost" type="button" data-tt-refresh="${escapeHtml(i.id)}">Refresh token</button>
        <button class="btn ghost" type="button" data-tt-disconnect="${escapeHtml(i.id)}">Disconnect</button>
      </td>
    </tr>`,
              )
              .join('') || '<tr><td colspan="5" class="muted">No TikTok accounts connected for this business</td></tr>'
          }</tbody>
        </table>
      </div>
    </section>
  </div>`
}

function renderMessaging(
  state: TikTokPanelState,
  selected: TikTokIntegration | null,
  isSuperAdmin: boolean,
) {
  const messagingAccounts = state.integrations.filter(
    (i) => i.apiKind === 'BUSINESS_MESSAGING' && i.status === 'CONNECTED',
  )
  const active =
    messagingAccounts.find((i) => i.id === state.selectedIntegrationId) ||
    messagingAccounts[0] ||
    null
  const options = messagingAccounts
    .map(
      (i) =>
        `<option value="${escapeHtml(i.id)}" ${active?.id === i.id ? 'selected' : ''}>${escapeHtml(i.displayName || i.username || i.openId)}</option>`,
    )
    .join('')
  const convRows = state.conversations
    .map((c) => {
      const id = String(c.conversation_id || '')
      const selectedCls = id === state.selectedConversationId ? ' selected' : ''
      return `<tr class="${selectedCls}">
      <td><button class="linkish" type="button" data-tt-conv="${escapeHtml(id)}"><code>${escapeHtml(id)}</code></button></td>
      <td class="muted small">${escapeHtml(c.update_time || '')}</td>
    </tr>`
    })
    .join('')
  const msgRows = state.messages
    .map((m) => {
      const body =
        (m.text as { body?: string } | undefined)?.body ||
        String(m.message_type || 'message')
      return `<tr>
      <td class="muted small">${escapeHtml(m.sender || '')}</td>
      <td>${escapeHtml(body)}</td>
      <td class="muted small">${escapeHtml(m.timestamp || '')}</td>
    </tr>`
    })
    .join('')

  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>Business Messaging</h3>
      <p class="muted small">Needs Business Messaging API access + Advanced Access / Verified Business account. <a class="tt-doc" href="https://business-api.tiktok.com/portal/docs/business-messaging-api-get-started/v1.3" target="_blank" rel="noreferrer">Get started</a></p>
      ${copyRow('DIRECT_MESSAGE callback', state.config?.businessMessagingWebhookUrl || '')}
      ${
        isSuperAdmin
          ? `<div class="row">
        <button class="btn primary" type="button" data-action="tt-msg-subscribe" ${state.busy ? 'disabled' : ''}>Subscribe DIRECT_MESSAGE webhook</button>
        <button class="btn ghost" type="button" data-action="tt-msg-webhook-get">Get webhook config</button>
      </div>`
          : ''
      }
      <label>Messaging connection
        <select id="tt-msg-integration">${options || '<option value="">Connect Business Messaging first</option>'}</select>
      </label>
      <label>Conversation type
        <select id="tt-msg-type">
          <option value="SINGLE" ${state.conversationType === 'SINGLE' ? 'selected' : ''}>SINGLE (accepted chats)</option>
          <option value="STRANGER" ${state.conversationType === 'STRANGER' ? 'selected' : ''}>STRANGER (message requests)</option>
        </select>
      </label>
      <button class="btn ghost" type="button" data-action="tt-msg-load-conv" ${!active || state.busy ? 'disabled' : ''}>Load conversations</button>
    </section>
    <section class="od-card">
      <h3>Send text</h3>
      <p class="muted small">Selected conversation: <code>${escapeHtml(state.selectedConversationId || '—')}</code></p>
      <label>Message
        <textarea id="tt-msg-text" rows="3">${escapeHtml(state.draft.messageText)}</textarea>
      </label>
      <button class="btn primary" type="button" data-action="tt-msg-send" ${!active || !state.selectedConversationId || state.busy ? 'disabled' : ''}>Send</button>
      <p class="muted small">Limit: up to 10 replies within 48h after the user messages you.</p>
    </section>
    <section class="od-card">
      <h3>Conversations</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>conversation_id</th><th>Updated</th></tr></thead>
          <tbody>${convRows || '<tr><td colspan="2" class="muted">No conversations loaded</td></tr>'}</tbody>
        </table>
      </div>
    </section>
    <section class="od-card">
      <h3>Messages ${selected ? '' : ''}</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>From</th><th>Body</th><th>Time</th></tr></thead>
          <tbody>${msgRows || '<tr><td colspan="3" class="muted">Pick a conversation</td></tr>'}</tbody>
        </table>
      </div>
    </section>
  </div>`
}

function renderWebhooks(state: TikTokPanelState, isSuperAdmin: boolean) {
  const rows = state.events
    .map(
      (e) => `
    <tr>
      <td><code>${escapeHtml(e.eventType)}</code></td>
      <td>${statusPill(e.processingStatus)}</td>
      <td class="muted small">${escapeHtml(e.userOpenId || '—')}</td>
      <td class="muted small">${escapeHtml(e.receivedAt)}</td>
      <td><pre class="tt-payload">${escapeHtml(JSON.stringify(e.payload, null, 0).slice(0, 280))}</pre></td>
    </tr>`,
    )
    .join('')

  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>Webhook endpoint</h3>
      ${copyRow('Login Kit Callback URL (use this for Test event)', state.config?.webhookCallbackUrl || '')}
      ${copyRow('Business Messaging webhook', state.config?.businessMessagingWebhookUrl || '')}
      <p class="muted small">In TikTok portal: paste the Login Kit Callback URL into the Webhooks field first - then <strong>Test URL</strong> unlocks. Do not use the OAuth redirect.</p>
      <p class="muted small">Events include <code>authorization.removed</code>, <code>post.publish.*</code>, legacy <code>video.*</code>, and <code>portability.download.ready</code>.</p>
      <div class="row">
        <button class="btn primary" type="button" data-action="tt-refresh-events" ${state.busy ? 'disabled' : ''}>Refresh events</button>
      </div>
    </section>
    ${
      isSuperAdmin
        ? `<section class="od-card">
      <h3>Simulate event</h3>
      <label>event
        <select id="tt-sim-event">
          ${['authorization.removed', 'post.publish.complete', 'post.publish.failed', 'post.publish.inbox_delivered', 'post.publish.publicly_available', 'video.publish.completed', 'portability.download.ready']
            .map(
              (ev) =>
                `<option value="${ev}" ${state.draft.simulateEvent === ev ? 'selected' : ''}>${ev}</option>`,
            )
            .join('')}
        </select>
      </label>
      <label>user_openid<input id="tt-sim-openid" value="${escapeHtml(state.draft.simulateOpenId)}" placeholder="Optional open_id" /></label>
      <button class="btn primary" type="button" data-action="tt-simulate" ${state.busy ? 'disabled' : ''}>Inject webhook</button>
    </section>`
        : ''
    }
    <section class="od-card tt-span">
      <h3>Recent webhook events</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Event</th><th>Status</th><th>User</th><th>Received</th><th>Payload</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="5" class="muted">No events yet</td></tr>'}</tbody>
        </table>
      </div>
    </section>
  </div>`
}

function renderProfile(state: TikTokPanelState, selected: TikTokIntegration | null) {
  const options = state.integrations
    .map(
      (i) =>
        `<option value="${escapeHtml(i.id)}" ${selected?.id === i.id ? 'selected' : ''}>${escapeHtml(i.displayName || i.username || i.openId)}</option>`,
    )
    .join('')
  const profileJson = state.profile
    ? `<pre class="tt-json">${escapeHtml(JSON.stringify(state.profile, null, 2))}</pre>`
    : `<p class="muted">Load profile after connecting an account.</p>`
  const videoRows = state.videos
    .map(
      (v) => `
    <tr>
      <td><code>${escapeHtml(v.id)}</code></td>
      <td>${escapeHtml(v.title || '—')}</td>
      <td class="muted small">${escapeHtml(v.create_time || '')}</td>
      <td>${v.share_url ? `<a href="${escapeHtml(v.share_url)}" target="_blank" rel="noreferrer">Open</a>` : '—'}</td>
    </tr>`,
    )
    .join('')

  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>User info</h3>
      <label>Connection
        <select id="tt-profile-integration">${options || '<option value="">No connections</option>'}</select>
      </label>
      <div class="row">
        <button class="btn primary" type="button" data-action="tt-load-profile" ${!selected || state.busy ? 'disabled' : ''}>Fetch /v2/user/info/</button>
        <button class="btn ghost" type="button" data-action="tt-load-videos" ${!selected || state.busy ? 'disabled' : ''}>List videos</button>
      </div>
      ${profileJson}
    </section>
    <section class="od-card">
      <h3>Query videos by id</h3>
      <label>video ids (comma-separated)
        <input id="tt-video-ids" value="${escapeHtml(state.draft.videoIds)}" />
      </label>
      <button class="btn ghost" type="button" data-action="tt-query-videos" ${!selected || state.busy ? 'disabled' : ''}>Query</button>
    </section>
    <section class="od-card tt-span">
      <h3>Videos</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Id</th><th>Title</th><th>Created</th><th></th></tr></thead>
          <tbody>${videoRows || '<tr><td colspan="4" class="muted">No videos loaded</td></tr>'}</tbody>
        </table>
      </div>
    </section>
  </div>`
}

export function bindTikTokPanel(
  state: TikTokPanelState,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    render: () => void
    isSuperAdmin: () => boolean
    api: {
      tiktokConfig: () => Promise<Record<string, unknown>>
      tiktokSaveSettings: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
      tiktokStatus: (businessId: string) => Promise<{ integrations: TikTokIntegration[] }>
      tiktokOAuthStart: (
        businessId: string,
        apiKind?: 'LOGIN_KIT' | 'BUSINESS_MESSAGING',
      ) => Promise<{ authorizeUrl?: string; error?: string }>
      tiktokConnectManual: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
      tiktokRefresh: (id: string) => Promise<Record<string, unknown>>
      tiktokDisconnect: (id: string) => Promise<Record<string, unknown>>
      tiktokProfile: (id: string) => Promise<{ profile?: Record<string, unknown> }>
      tiktokVideos: (id: string) => Promise<{ videos?: Array<Record<string, unknown>> }>
      tiktokQueryVideos: (
        id: string,
        videoIds: string[],
      ) => Promise<{ videos?: Array<Record<string, unknown>> }>
      tiktokEvents: (businessId?: string) => Promise<{ events: TikTokWebhookEvent[] }>
      tiktokSimulate: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
      tiktokMessagingSubscribeWebhook: () => Promise<{ callbackUrl?: string; data?: unknown }>
      tiktokMessagingWebhook: () => Promise<{ callbackUrl?: string; data?: unknown }>
      tiktokMessagingConversations: (
        id: string,
        type?: 'SINGLE' | 'STRANGER',
      ) => Promise<{ conversations?: Array<Record<string, unknown>> }>
      tiktokMessagingMessages: (
        id: string,
        conversationId: string,
      ) => Promise<{ messages?: Array<Record<string, unknown>> }>
      tiktokMessagingSend: (
        id: string,
        conversationId: string,
        text: string,
      ) => Promise<Record<string, unknown>>
    }
  },
) {
  document.querySelectorAll<HTMLButtonElement>('[data-tt-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = (btn.dataset.ttTab as TikTokTab) || 'overview'
      helpers.render()
    })
  })

  document.getElementById('tt-business')?.addEventListener('change', (ev) => {
    const el = ev.target as HTMLSelectElement
    state.businessId = el.value
    void reloadStatus(state, helpers)
  })

  document.getElementById('tt-settings-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const form = ev.target as HTMLFormElement
    const fd = new FormData(form)
    state.busy = true
    helpers.render()
    try {
      await helpers.api.tiktokSaveSettings({
        clientKey: String(fd.get('clientKey') || ''),
        clientSecret: String(fd.get('clientSecret') || ''),
        redirectUri: String(fd.get('redirectUri') || ''),
        frontendOrigin: String(fd.get('frontendOrigin') || ''),
        scopes: String(fd.get('scopes') || ''),
        messagingScopes: String(fd.get('messagingScopes') || ''),
        messagingAuthUrl: String(fd.get('messagingAuthUrl') || ''),
        sandboxMode: fd.get('sandboxMode') === 'on',
        notes: String(fd.get('notes') || ''),
      })
      helpers.toast('ok', 'TikTok settings saved')
      await reloadAll(state, helpers)
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Save failed')
    } finally {
      state.busy = false
      helpers.render()
    }
  })

  async function startOAuth(apiKind: 'LOGIN_KIT' | 'BUSINESS_MESSAGING') {
    if (!state.businessId) {
      helpers.toast('err', 'Pick a business first')
      return
    }
    state.busy = true
    helpers.render()
    try {
      const result = await helpers.api.tiktokOAuthStart(state.businessId, apiKind)
      if (!result.authorizeUrl) throw new Error(result.error || 'No authorize URL')
      window.location.href = result.authorizeUrl
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'OAuth start failed')
      state.busy = false
      helpers.render()
    }
  }

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-oauth-start"]').forEach((btn) => {
    btn.addEventListener('click', () => void startOAuth('LOGIN_KIT'))
  })
  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-oauth-messaging"]').forEach((btn) => {
    btn.addEventListener('click', () => void startOAuth('BUSINESS_MESSAGING'))
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-manual-connect"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const openId = (document.getElementById('tt-manual-openid') as HTMLInputElement)?.value || ''
      const accessToken =
        (document.getElementById('tt-manual-access') as HTMLInputElement)?.value || ''
      const refreshToken =
        (document.getElementById('tt-manual-refresh') as HTMLInputElement)?.value || ''
      const apiKind =
        (document.getElementById('tt-manual-kind') as HTMLSelectElement)?.value || 'LOGIN_KIT'
      state.draft.manualOpenId = openId
      state.draft.manualAccessToken = accessToken
      state.draft.manualRefreshToken = refreshToken
      state.busy = true
      helpers.render()
      try {
        await helpers.api.tiktokConnectManual({
          businessId: state.businessId,
          openId,
          accessToken,
          refreshToken,
          apiKind,
        })
        helpers.toast('ok', 'TikTok connected')
        await reloadStatus(state, helpers)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Connect failed')
      } finally {
        state.busy = false
        helpers.render()
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-tt-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedIntegrationId = btn.dataset.ttSelect || ''
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-tt-refresh]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await helpers.api.tiktokRefresh(btn.dataset.ttRefresh || '')
        helpers.toast('ok', 'Token refreshed')
        await reloadStatus(state, helpers)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Refresh failed')
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-tt-disconnect]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await helpers.api.tiktokDisconnect(btn.dataset.ttDisconnect || '')
        helpers.toast('ok', 'Disconnected')
        await reloadStatus(state, helpers)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Disconnect failed')
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-refresh-events"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.busy = true
      helpers.render()
      try {
        await reloadEvents(state, helpers)
        helpers.toast(
          'ok',
          state.events.length
            ? `Loaded ${state.events.length} webhook event(s)`
            : 'No webhook events yet - run Test URL in TikTok portal, or Inject webhook here',
        )
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Refresh events failed')
      } finally {
        state.busy = false
        helpers.render()
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-simulate"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const event =
        (document.getElementById('tt-sim-event') as HTMLSelectElement)?.value ||
        'authorization.removed'
      const openId = (document.getElementById('tt-sim-openid') as HTMLInputElement)?.value || ''
      state.draft.simulateEvent = event
      state.draft.simulateOpenId = openId
      try {
        await helpers.api.tiktokSimulate({
          event,
          user_openid: openId,
          content: event === 'authorization.removed' ? { reason: 1 } : { publish_id: 'lab_sim' },
        })
        helpers.toast('ok', 'Webhook injected')
        await reloadEvents(state, helpers)
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Simulate failed')
      }
    })
  })

  document.getElementById('tt-profile-integration')?.addEventListener('change', (ev) => {
    state.selectedIntegrationId = (ev.target as HTMLSelectElement).value
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-load-profile"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id =
        (document.getElementById('tt-profile-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      if (!id) return
      try {
        const result = await helpers.api.tiktokProfile(id)
        state.profile = result.profile || null
        state.selectedIntegrationId = id
        helpers.toast('ok', 'Profile loaded')
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Profile failed')
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-load-videos"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id =
        (document.getElementById('tt-profile-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      if (!id) return
      try {
        const result = await helpers.api.tiktokVideos(id)
        state.videos = result.videos || []
        helpers.toast('ok', `Loaded ${state.videos.length} videos`)
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Video list failed')
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-query-videos"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id =
        (document.getElementById('tt-profile-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      const raw = (document.getElementById('tt-video-ids') as HTMLInputElement)?.value || ''
      state.draft.videoIds = raw
      const videoIds = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (!id || !videoIds.length) {
        helpers.toast('err', 'Pick a connection and enter video ids')
        return
      }
      try {
        const result = await helpers.api.tiktokQueryVideos(id, videoIds)
        state.videos = result.videos || []
        helpers.toast('ok', `Queried ${state.videos.length} videos`)
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Query failed')
      }
    })
  })

  document.getElementById('tt-msg-integration')?.addEventListener('change', (ev) => {
    state.selectedIntegrationId = (ev.target as HTMLSelectElement).value
  })
  document.getElementById('tt-msg-type')?.addEventListener('change', (ev) => {
    state.conversationType = ((ev.target as HTMLSelectElement).value || 'SINGLE') as
      | 'SINGLE'
      | 'STRANGER'
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-msg-subscribe"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const result = await helpers.api.tiktokMessagingSubscribeWebhook()
        helpers.toast('ok', `Webhook subscribed → ${result.callbackUrl || 'ok'}`)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Subscribe failed')
      }
    })
  })
  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-msg-webhook-get"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const result = await helpers.api.tiktokMessagingWebhook()
        helpers.toast('ok', `Callback: ${result.callbackUrl || JSON.stringify(result.data)}`)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Get webhook failed')
      }
    })
  })
  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-msg-load-conv"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id =
        (document.getElementById('tt-msg-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      if (!id) return
      state.selectedIntegrationId = id
      state.busy = true
      helpers.render()
      try {
        const result = await helpers.api.tiktokMessagingConversations(id, state.conversationType)
        state.conversations = result.conversations || []
        helpers.toast('ok', `Loaded ${state.conversations.length} conversations`)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Load conversations failed')
      } finally {
        state.busy = false
        helpers.render()
      }
    })
  })
  document.querySelectorAll<HTMLButtonElement>('[data-tt-conv]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const conversationId = btn.dataset.ttConv || ''
      const id =
        (document.getElementById('tt-msg-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      if (!id || !conversationId) return
      state.selectedConversationId = conversationId
      try {
        const result = await helpers.api.tiktokMessagingMessages(id, conversationId)
        state.messages = result.messages || []
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Load messages failed')
      }
    })
  })
  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-msg-send"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id =
        (document.getElementById('tt-msg-integration') as HTMLSelectElement)?.value ||
        state.selectedIntegrationId
      const text = (document.getElementById('tt-msg-text') as HTMLTextAreaElement)?.value || ''
      state.draft.messageText = text
      if (!id || !state.selectedConversationId || !text.trim()) {
        helpers.toast('err', 'Pick conversation and enter text')
        return
      }
      try {
        await helpers.api.tiktokMessagingSend(id, state.selectedConversationId, text.trim())
        helpers.toast('ok', 'Message sent')
        state.draft.messageText = ''
        const result = await helpers.api.tiktokMessagingMessages(id, state.selectedConversationId)
        state.messages = result.messages || []
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Send failed')
      }
    })
  })
}

async function reloadStatus(
  state: TikTokPanelState,
  helpers: { api: { tiktokStatus: (id: string) => Promise<{ integrations: TikTokIntegration[] }> } },
) {
  if (!state.businessId) {
    state.integrations = []
    return
  }
  const status = await helpers.api.tiktokStatus(state.businessId)
  state.integrations = status.integrations || []
  if (
    state.selectedIntegrationId &&
    !state.integrations.some((i) => i.id === state.selectedIntegrationId)
  ) {
    state.selectedIntegrationId = state.integrations[0]?.id || ''
  }
}

async function reloadEvents(
  state: TikTokPanelState,
  helpers: {
    api: { tiktokEvents: (id?: string) => Promise<{ events: TikTokWebhookEvent[] }> }
    isSuperAdmin?: () => boolean
  },
) {
  const scopeId = helpers.isSuperAdmin?.() ? undefined : state.businessId || undefined
  const events = await helpers.api.tiktokEvents(scopeId)
  state.events = events.events || []
}

export async function reloadTikTokPanel(
  state: TikTokPanelState,
  helpers: {
    api: {
      tiktokConfig: () => Promise<Record<string, unknown>>
      tiktokStatus: (id: string) => Promise<{ integrations: TikTokIntegration[] }>
      tiktokEvents: (id?: string) => Promise<{ events: TikTokWebhookEvent[] }>
    }
    isSuperAdmin: () => boolean
  },
) {
  return reloadAll(state, helpers)
}

async function reloadAll(
  state: TikTokPanelState,
  helpers: {
    api: {
      tiktokConfig: () => Promise<Record<string, unknown>>
      tiktokStatus: (id: string) => Promise<{ integrations: TikTokIntegration[] }>
      tiktokEvents: (id?: string) => Promise<{ events: TikTokWebhookEvent[] }>
    }
    isSuperAdmin: () => boolean
  },
) {
  state.lastError = null
  try {
    const cfg = (await helpers.api.tiktokConfig()) as TikTokPanelState['config'] & {
      ok?: boolean
      settings?: TikTokPanelState['config'] extends null
        ? never
        : NonNullable<TikTokPanelState['config']>['settings']
    }
    state.config = {
      configured: Boolean(cfg?.configured),
      settings: (cfg?.settings as TikTokPanelState['config'] extends infer C
        ? C extends { settings: infer S }
          ? S
          : null
        : null) || null,
      redirectUri: String(cfg?.redirectUri || ''),
      webhookCallbackUrl: String(cfg?.webhookCallbackUrl || ''),
      businessMessagingWebhookUrl: String(
        (cfg as { businessMessagingWebhookUrl?: string })?.businessMessagingWebhookUrl || '',
      ),
      docs: (cfg as { docs?: Record<string, string> })?.docs,
    }
    if (state.config.settings) {
      state.draft.clientKey = state.config.settings.clientKey || ''
      state.draft.redirectUri = state.config.settings.redirectUri || ''
      state.draft.frontendOrigin = state.config.settings.frontendOrigin || ''
      state.draft.scopes = state.config.settings.scopes || state.draft.scopes
      state.draft.messagingScopes =
        state.config.settings.messagingScopes || state.draft.messagingScopes
      state.draft.messagingAuthUrl = state.config.settings.messagingAuthUrl || ''
      state.draft.sandboxMode = state.config.settings.sandboxMode !== false
      state.draft.notes = state.config.settings.notes || ''
    }
    if (state.businessId) await reloadStatus(state, helpers)
    await reloadEvents(state, helpers)
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : 'Failed to load TikTok lab'
  }
}
