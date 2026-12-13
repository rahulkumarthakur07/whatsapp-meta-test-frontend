/**
 * Business-owner focused dashboard: WhatsApp connect, prompt, reply modes.
 */

import { api } from './api'

export type OwnerSettings = {
  id: string
  name: string
  slug: string
  systemPrompt: string
  responseMode: string
  autoReplyEnabled: boolean
  branches: Array<{ id: string; name: string }>
  integrations: Array<Record<string, unknown>>
}

export type OwnerDashState = {
  businessId: string
  settings: OwnerSettings | null
  loading: boolean
  connectToken: string
  connectPhoneId: string
  connectWabaId: string
  connectBranchId: string
}

export function emptyOwnerDash(businessId = ''): OwnerDashState {
  return {
    businessId,
    settings: null,
    loading: false,
    connectToken: 'lab_local_token',
    connectPhoneId: '',
    connectWabaId: '',
    connectBranchId: '',
  }
}

function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function loadOwnerDash(state: OwnerDashState) {
  if (!state.businessId) {
    state.settings = null
    return
  }
  state.loading = true
  try {
    const data = await api.v1GetSettings(state.businessId)
    state.settings = data.settings
    if (!state.connectBranchId && data.settings.branches?.[0]) {
      state.connectBranchId = data.settings.branches[0].id
    }
  } finally {
    state.loading = false
  }
}

function phoneCards(settings: OwnerSettings) {
  const phones: Array<Record<string, unknown>> = []
  for (const integ of settings.integrations || []) {
    const list = (integ.phoneNumbers as Array<Record<string, unknown>>) || []
    for (const p of list) phones.push({ ...p, wabaId: integ.wabaId, status: integ.status })
  }
  if (!phones.length) {
    return `<div class="od-empty">No WhatsApp number connected yet.</div>`
  }
  return phones
    .map((p) => {
      const branch = settings.branches.find((b) => b.id === p.branchId)
      return `
      <article class="od-phone-card">
        <div class="od-phone-top">
          <strong>${esc(p.displayPhoneNumber || p.metaPhoneNumberId || 'Number')}</strong>
          <span class="pill">${esc(p.status || 'CONNECTED')}</span>
        </div>
        <div class="muted small">Branch: ${esc(branch?.name || 'Business-level')}</div>
        <div class="muted small mono">ID ${esc(p.metaPhoneNumberId)}</div>
      </article>`
    })
    .join('')
}

export function renderOwnerHome(state: OwnerDashState) {
  const s = state.settings
  if (state.loading && !s) {
    return `<div class="od-wrap"><div class="card"><p class="muted">Loading your shop…</p></div></div>`
  }
  if (!s) {
    return `<div class="od-wrap"><div class="card"><p class="muted">No business linked to this account.</p></div></div>`
  }

  const mode = s.responseMode || 'text'
  const connected = (s.integrations || []).some((i) => i.status === 'CONNECTED')

  return `
  <div class="od-wrap">
    <section class="od-hero">
      <div>
        <p class="od-kicker">Business dashboard</p>
        <h2>${esc(s.name)}</h2>
        <p class="od-sub">Connect WhatsApp, set your AI voice, and reply to customers.</p>
      </div>
      <div class="od-hero-stats">
        <div class="od-stat">
          <span>WhatsApp</span>
          <strong>${connected ? 'Connected' : 'Not connected'}</strong>
        </div>
        <div class="od-stat">
          <span>Auto-reply</span>
          <strong>${s.autoReplyEnabled ? 'On' : 'Off'}</strong>
        </div>
        <div class="od-stat">
          <span>Reply mode</span>
          <strong>${esc(mode)}</strong>
        </div>
      </div>
    </section>

    <div class="od-grid">
      <section class="od-card">
        <div class="od-card-head">
          <h3>Connect WhatsApp</h3>
          <p class="muted small">Paste a Cloud API token for the lab, or use Meta Embedded Signup later.</p>
        </div>
        <div class="od-phone-list">${phoneCards(s)}</div>
        <form id="owner-connect" class="form-grid od-form">
          <label>Branch
            <select name="branchId">
              <option value="">Business-level (central)</option>
              ${(s.branches || [])
                .map(
                  (b) =>
                    `<option value="${esc(b.id)}" ${b.id === state.connectBranchId ? 'selected' : ''}>${esc(b.name)}</option>`,
                )
                .join('')}
            </select>
          </label>
          <label>WABA id
            <input name="wabaId" value="${esc(state.connectWabaId)}" placeholder="WABA_…" required />
          </label>
          <label>Phone number id
            <input name="phoneNumberId" value="${esc(state.connectPhoneId)}" placeholder="Meta phone_number_id" required />
          </label>
          <label>Access token
            <input name="accessToken" value="${esc(state.connectToken)}" required />
          </label>
          <div class="span-2">
            <button class="btn primary" type="submit">Save connection</button>
          </div>
        </form>
      </section>

      <section class="od-card">
        <div class="od-card-head">
          <h3>AI reply settings</h3>
          <p class="muted small">Your custom system prompt and how customers get answers.</p>
        </div>
        <form id="owner-ai-settings" class="od-form">
          <label class="od-toggle">
            <input type="checkbox" name="autoReplyEnabled" ${s.autoReplyEnabled ? 'checked' : ''} />
            <span>Auto-reply on inbound messages</span>
          </label>
          <fieldset class="od-modes">
            <legend>Reply mode</legend>
            <label class="od-mode${mode === 'text' ? ' on' : ''}"><input type="radio" name="responseMode" value="text" ${mode === 'text' ? 'checked' : ''} /> Text</label>
            <label class="od-mode${mode === 'voice' ? ' on' : ''}"><input type="radio" name="responseMode" value="voice" ${mode === 'voice' ? 'checked' : ''} /> Voice</label>
            <label class="od-mode${mode === 'both' ? ' on' : ''}"><input type="radio" name="responseMode" value="both" ${mode === 'both' ? 'checked' : ''} /> Text + voice</label>
          </fieldset>
          <label>Custom system prompt
            <textarea name="systemPrompt" rows="10" placeholder="You are the WhatsApp assistant for this salon. Tone, services, hours, booking rules…">${esc(s.systemPrompt)}</textarea>
          </label>
          <button class="btn primary" type="submit">Save AI settings</button>
        </form>
      </section>
    </div>

    <section class="od-shortcuts">
      <button class="od-shortcut" type="button" data-nav="inbox">
        <strong>Inbox</strong>
        <span>Customer chats by branch</span>
      </button>
      <button class="od-shortcut" type="button" data-nav="chat">
        <strong>Live chat</strong>
        <span>Send and review threads</span>
      </button>
      <button class="od-shortcut" type="button" data-nav="aiActivity">
        <strong>AI activity</strong>
        <span>See what the assistant did</span>
      </button>
    </section>
  </div>`
}

export function bindOwnerHome(
  state: OwnerDashState,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    render: () => void
    goNav: (section: string) => void
  },
) {
  document.getElementById('owner-connect')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.businessId) return
    const fd = new FormData(ev.target as HTMLFormElement)
    state.connectBranchId = String(fd.get('branchId') || '')
    state.connectWabaId = String(fd.get('wabaId') || '')
    state.connectPhoneId = String(fd.get('phoneNumberId') || '')
    state.connectToken = String(fd.get('accessToken') || '')
    try {
      await api.v1ConnectWhatsApp({
        businessId: state.businessId,
        accessToken: state.connectToken,
        phoneNumberId: state.connectPhoneId,
        wabaId: state.connectWabaId,
        branchId: state.connectBranchId || null,
      })
      helpers.toast('ok', 'WhatsApp connected')
      await loadOwnerDash(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Connect failed')
    }
  })

  document.getElementById('owner-ai-settings')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.businessId) return
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      await api.v1SaveSettings(state.businessId, {
        systemPrompt: String(fd.get('systemPrompt') || ''),
        responseMode: String(fd.get('responseMode') || 'text'),
        autoReplyEnabled: Boolean(fd.get('autoReplyEnabled')),
      })
      helpers.toast('ok', 'AI settings saved')
      await loadOwnerDash(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Save failed')
    }
  })

  document.querySelectorAll<HTMLButtonElement>('.od-shortcut[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => helpers.goNav(btn.dataset.nav || 'inbox'))
  })

  document.querySelectorAll<HTMLInputElement>('input[name="responseMode"]').forEach((input) => {
    input.addEventListener('change', () => {
      document.querySelectorAll('.od-mode').forEach((el) => el.classList.remove('on'))
      input.closest('.od-mode')?.classList.add('on')
    })
  })
}

export function renderAdminOverview(opts: {
  businessCount: number
  connectedCount: number
  userEmail: string
  callbackUrl?: string
  messagesIn?: number
  messagesOut?: number
  businessOptionsHtml?: string
}) {
  return `
  <div class="od-wrap">
    <section class="od-hero admin">
      <div>
        <p class="od-kicker">Superadmin</p>
        <h2>Platform control</h2>
        <p class="od-sub">Full access: every business, Meta playground, users, webhooks, and lab tools.</p>
      </div>
      <div class="od-hero-stats">
        <div class="od-stat"><span>Signed in</span><strong>${esc(opts.userEmail)}</strong></div>
        <div class="od-stat"><span>Businesses</span><strong>${opts.businessCount}</strong></div>
        <div class="od-stat"><span>WA connected</span><strong>${opts.connectedCount}</strong></div>
      </div>
    </section>

    <div class="od-grid">
      <section class="od-card">
        <div class="od-card-head">
          <h3>Shared webhook</h3>
          <p class="muted small">One callback for every business phone.</p>
        </div>
        <div class="od-kv">
          <span>Callback</span>
          <code>${esc(opts.callbackUrl || 'not set')}</code>
        </div>
        <div class="od-kv">
          <span>Traffic</span>
          <strong>In ${opts.messagesIn ?? 0} · Out ${opts.messagesOut ?? 0}</strong>
        </div>
      </section>
      <section class="od-card">
        <div class="od-card-head">
          <h3>Quick lab test</h3>
          <p class="muted small">Simulate inbound WhatsApp without Meta.</p>
        </div>
        <form id="simulate-form" class="form-grid od-form">
          <label>Business
            <select name="businessId">${opts.businessOptionsHtml || '<option value="">(none)</option>'}</select>
          </label>
          <label>From phone
            <input name="from" value="9779800000001" />
          </label>
          <label class="span-2">Message
            <input name="text" value="Hello, I want to book a haircut" />
          </label>
          <div class="span-2">
            <button class="btn primary" type="submit">Simulate inbound</button>
          </div>
        </form>
      </section>
    </div>

    <section class="od-shortcuts">
      <button class="od-shortcut" type="button" data-nav="inbox"><strong>All inboxes</strong><span>Tenants + conversations</span></button>
      <button class="od-shortcut" type="button" data-nav="users"><strong>Users</strong><span>Owners and staff</span></button>
      <button class="od-shortcut" type="button" data-nav="playground"><strong>Playground</strong><span>Meta app + webhook URL</span></button>
      <button class="od-shortcut" type="button" data-nav="events"><strong>Events</strong><span>Raw webhook log</span></button>
      <button class="od-shortcut" type="button" data-nav="ai"><strong>Global AI keys</strong><span>Inworld / Whisper lab keys</span></button>
      <button class="od-shortcut" type="button" data-nav="aiActivity"><strong>AI activity</strong><span>Across the lab</span></button>
      <button class="od-shortcut" type="button" data-nav="businesses"><strong>Legacy JSON</strong><span>Old lab store</span></button>
      <button class="od-shortcut" type="button" data-nav="chat"><strong>Chat</strong><span>Legacy threads</span></button>
    </section>
  </div>`
}
