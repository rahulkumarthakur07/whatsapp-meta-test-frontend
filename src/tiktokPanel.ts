/**
 * Separate TikTok lab menu: app settings, Login Kit connect, webhooks, profile, videos.
 */

export type TikTokTab = 'overview' | 'settings' | 'connect' | 'webhooks' | 'profile'

export type TikTokIntegration = {
  id: string
  businessId: string
  openId: string
  unionId?: string | null
  displayName?: string | null
  username?: string | null
  avatarUrl?: string | null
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
      sandboxMode: boolean
      notes: string
    } | null
    redirectUri: string
    webhookCallbackUrl: string
    docs?: Record<string, string>
  } | null
  integrations: TikTokIntegration[]
  events: TikTokWebhookEvent[]
  profile: Record<string, unknown> | null
  videos: Array<Record<string, unknown>>
  selectedIntegrationId: string
  draft: {
    clientKey: string
    clientSecret: string
    redirectUri: string
    frontendOrigin: string
    scopes: string
    sandboxMode: boolean
    notes: string
    manualOpenId: string
    manualAccessToken: string
    manualRefreshToken: string
    simulateEvent: string
    simulateOpenId: string
    videoIds: string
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
    selectedIntegrationId: '',
    draft: {
      clientKey: '',
      clientSecret: '',
      redirectUri: '',
      frontendOrigin: '',
      scopes: 'user.info.basic,user.info.profile',
      sandboxMode: true,
      notes: '',
      manualOpenId: '',
      manualAccessToken: '',
      manualRefreshToken: '',
      simulateEvent: 'authorization.removed',
      simulateOpenId: '',
      videoIds: '',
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

function copyRow(label: string, value: string) {
  return `
    <div class="copy-row">
      <div>
        <strong>${escapeHtml(label)}</strong>
        <code>${escapeHtml(value || '—')}</code>
      </div>
      <button class="btn ghost" type="button" data-copy="${escapeHtml(value || '')}" ${value ? '' : 'disabled'}>Copy</button>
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
    default:
      body = renderOverview(state, opts.isSuperAdmin)
  }

  return `
  <div class="tt-panel">
    <section class="tt-hero od-card">
      <div>
        <p class="tt-kicker">TikTok for Developers</p>
        <h2>TikTok integration lab</h2>
        <p class="muted">Login Kit, webhooks, user profile, and video query — separate from WhatsApp.</p>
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
      <p class="muted small">Paste these into your TikTok Developer Portal app (Sandbox or Production).</p>
      ${copyRow('Webhook callback', cfg?.webhookCallbackUrl || '')}
      ${copyRow('OAuth redirect URI', cfg?.redirectUri || '')}
      ${copyRow('Frontend return URL', cfg?.settings?.frontendOrigin || '')}
      <p class="muted small">Webhook must be HTTPS. Local: use a tunnel, or set TIKTOK_WEBHOOK_SKIP_SIGNATURE=1 for inject-only tests.</p>
    </section>
    <section class="od-card">
      <h3>Status</h3>
      <ul class="tt-list">
        <li>App configured: <strong>${cfg?.configured ? 'yes' : 'no'}</strong></li>
        <li>Client key: <code>${escapeHtml(cfg?.settings?.clientKey || '—')}</code></li>
        <li>Secret saved: <strong>${cfg?.settings?.hasClientSecret ? 'yes' : 'no'}</strong></li>
        <li>Connected accounts (this business): <strong>${state.integrations.filter((i) => i.status === 'CONNECTED').length}</strong></li>
        <li>Webhook events loaded: <strong>${state.events.length}</strong></li>
      </ul>
      ${
        isSuperAdmin
          ? `<button class="btn primary" type="button" data-tt-tab="settings">Open app settings</button>`
          : `<button class="btn primary" type="button" data-tt-tab="connect">Connect TikTok</button>`
      }
    </section>
    <section class="od-card tt-span">
      <h3>Docs</h3>
      <div class="tt-doc-links">
        ${docLink('Overview', docs.overview)}
        ${docLink('Create an app', docs.createApp)}
        ${docLink('Login Kit (Web)', docs.loginKit)}
        ${docLink('Webhooks', docs.webhooks)}
        ${docLink('Webhook events', docs.webhookEvents)}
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
    <label>Scopes (comma-separated)
      <input name="scopes" value="${escapeHtml(d.scopes)}" />
    </label>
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
  const rows = state.integrations
    .map(
      (i) => `
    <tr>
      <td>
        <button class="linkish" type="button" data-tt-select="${escapeHtml(i.id)}">${escapeHtml(i.displayName || i.username || i.openId)}</button>
        <div class="muted small">${escapeHtml(i.openId)}</div>
      </td>
      <td>${statusPill(i.status)}</td>
      <td class="muted small">${escapeHtml(i.scopes || '—')}</td>
      <td class="row tight">
        <button class="btn ghost" type="button" data-tt-refresh="${escapeHtml(i.id)}">Refresh token</button>
        <button class="btn ghost" type="button" data-tt-disconnect="${escapeHtml(i.id)}">Disconnect</button>
      </td>
    </tr>`,
    )
    .join('')

  return `
  <div class="tt-grid">
    <section class="od-card">
      <h3>Login Kit connect</h3>
      <label>Business
        <select id="tt-business">${businessOptionsHtml}</select>
      </label>
      <p class="muted small">Redirect URI must match the app: <code>${escapeHtml(state.config?.redirectUri || '')}</code></p>
      <div class="row">
        <button class="btn primary" type="button" data-action="tt-oauth-start" ${state.busy ? 'disabled' : ''}>Continue with TikTok</button>
      </div>
    </section>
    <section class="od-card">
      <h3>Manual token (sandbox / lab)</h3>
      <p class="muted small">Paste open_id + access token when Embedded OAuth is not ready yet.</p>
      <label>open_id<input id="tt-manual-openid" value="${escapeHtml(state.draft.manualOpenId)}" /></label>
      <label>access_token<input id="tt-manual-access" value="${escapeHtml(state.draft.manualAccessToken)}" /></label>
      <label>refresh_token (optional)<input id="tt-manual-refresh" value="${escapeHtml(state.draft.manualRefreshToken)}" /></label>
      <button class="btn ghost" type="button" data-action="tt-manual-connect" ${state.busy ? 'disabled' : ''}>Save connection</button>
    </section>
    <section class="od-card tt-span">
      <h3>Connections ${selected ? `<span class="muted small">selected ${escapeHtml(selected.openId)}</span>` : ''}</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Account</th><th>Status</th><th>Scopes</th><th></th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4" class="muted">No TikTok accounts connected for this business</td></tr>'}</tbody>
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
      ${copyRow('Callback URL', state.config?.webhookCallbackUrl || '')}
      <p class="muted small">TikTok POSTs JSON with <code>TikTok-Signature</code> (<code>t=…,s=…</code>). Lab verifies HMAC-SHA256 with your client secret.</p>
      <p class="muted small">Events include <code>authorization.removed</code>, <code>post.publish.*</code>, legacy <code>video.*</code>, and <code>portability.download.ready</code>.</p>
      <button class="btn ghost" type="button" data-action="tt-refresh-events">Refresh events</button>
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
      tiktokOAuthStart: (businessId: string) => Promise<{ authorizeUrl?: string; error?: string }>
      tiktokConnectManual: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
      tiktokRefresh: (id: string) => Promise<Record<string, unknown>>
      tiktokDisconnect: (id: string) => Promise<Record<string, unknown>>
      tiktokProfile: (id: string) => Promise<{ profile?: Record<string, unknown> }>
      tiktokVideos: (id: string) => Promise<{ videos?: Array<Record<string, unknown>> }>
      tiktokQueryVideos: (id: string, videoIds: string[]) => Promise<{ videos?: Array<Record<string, unknown>> }>
      tiktokEvents: (businessId?: string) => Promise<{ events: TikTokWebhookEvent[] }>
      tiktokSimulate: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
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

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-oauth-start"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.businessId) {
        helpers.toast('err', 'Pick a business first')
        return
      }
      state.busy = true
      helpers.render()
      try {
        const result = await helpers.api.tiktokOAuthStart(state.businessId)
        if (!result.authorizeUrl) throw new Error(result.error || 'No authorize URL')
        window.location.href = result.authorizeUrl
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'OAuth start failed')
        state.busy = false
        helpers.render()
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-action="tt-manual-connect"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const openId = (document.getElementById('tt-manual-openid') as HTMLInputElement)?.value || ''
      const accessToken =
        (document.getElementById('tt-manual-access') as HTMLInputElement)?.value || ''
      const refreshToken =
        (document.getElementById('tt-manual-refresh') as HTMLInputElement)?.value || ''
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
      await reloadEvents(state, helpers)
      helpers.render()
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
      docs: (cfg as { docs?: Record<string, string> })?.docs,
    }
    if (state.config.settings) {
      state.draft.clientKey = state.config.settings.clientKey || ''
      state.draft.redirectUri = state.config.settings.redirectUri || ''
      state.draft.frontendOrigin = state.config.settings.frontendOrigin || ''
      state.draft.scopes = state.config.settings.scopes || state.draft.scopes
      state.draft.sandboxMode = state.config.settings.sandboxMode !== false
      state.draft.notes = state.config.settings.notes || ''
    }
    if (state.businessId) await reloadStatus(state, helpers)
    await reloadEvents(state, helpers)
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : 'Failed to load TikTok lab'
  }
}
