/**
 * Business-owner focused dashboard: prompt, reply modes, shortcuts.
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

function collectPhones(settings: OwnerSettings) {
  const phones: Array<Record<string, unknown>> = []
  for (const integ of settings.integrations || []) {
    const list = (integ.phoneNumbers as Array<Record<string, unknown>>) || []
    for (const p of list) phones.push({ ...p, wabaId: integ.wabaId, status: integ.status })
  }
  return phones
}

function modeLabel(mode: string) {
  if (mode === 'voice') return 'Voice'
  if (mode === 'both') return 'Text + voice'
  return 'Text'
}

function phoneCards(settings: OwnerSettings) {
  const phones = collectPhones(settings)
  if (!phones.length) {
    return `
    <div class="od-empty-rich">
      <div class="od-empty-icon" aria-hidden="true">WA</div>
      <strong>No WhatsApp yet</strong>
      <p>Connect a number for each branch in one tap.</p>
    </div>`
  }
  return phones
    .map((p) => {
      const branch = settings.branches.find((b) => b.id === p.branchId)
      const ok = String(p.status || '').toUpperCase() === 'CONNECTED'
      return `
      <article class="od-phone-card">
        <div class="od-phone-icon" aria-hidden="true">●</div>
        <div class="od-phone-body">
          <div class="od-phone-top">
            <strong>${esc(p.displayPhoneNumber || p.metaPhoneNumberId || 'Number')}</strong>
            <span class="od-pill ${ok ? 'ok' : ''}">${esc(p.status || 'CONNECTED')}</span>
          </div>
          <div class="muted small">${esc(branch?.name || 'Business-level')}</div>
        </div>
      </article>`
    })
    .join('')
}

export function renderOwnerHome(state: OwnerDashState) {
  const s = state.settings
  if (state.loading && !s) {
    return `
    <div class="od-wrap">
      <div class="od-skeleton-hero"></div>
      <div class="od-grid">
        <div class="od-skeleton-card"></div>
        <div class="od-skeleton-card tall"></div>
      </div>
    </div>`
  }
  if (!s) {
    return `<div class="od-wrap"><div class="od-card"><p class="muted">No business linked to this account.</p></div></div>`
  }

  const mode = s.responseMode || 'text'
  const phones = collectPhones(s)
  const connected = phones.some((p) => String(p.status || '').toUpperCase() === 'CONNECTED')
  const branchCount = s.branches?.length || 0
  const promptReady = Boolean((s.systemPrompt || '').trim())
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return `
  <div class="od-wrap od-home">
    <section class="od-hero">
      <div class="od-hero-copy">
        <p class="od-kicker">${esc(hello)}</p>
        <h2>${esc(s.name)}</h2>
        <p class="od-sub">Set how your assistant talks, then jump to branches or inbox.</p>
        <div class="od-hero-actions">
          <button class="btn wa" type="button" data-nav="branches">Connect WhatsApp</button>
          <button class="btn ghost light" type="button" data-nav="inbox">Open inbox</button>
        </div>
      </div>
      <div class="od-hero-stats">
        <div class="od-stat">
          <span>WhatsApp</span>
          <strong class="${connected ? 'ok' : 'warn'}">${connected ? 'Connected' : 'Setup needed'}</strong>
        </div>
        <div class="od-stat">
          <span>Branches</span>
          <strong>${branchCount}</strong>
        </div>
        <div class="od-stat">
          <span>Auto-reply</span>
          <strong>${s.autoReplyEnabled ? 'On' : 'Off'}</strong>
        </div>
        <div class="od-stat">
          <span>Reply mode</span>
          <strong>${esc(modeLabel(mode))}</strong>
        </div>
      </div>
    </section>

    <section class="od-checklist">
      <button class="od-check${branchCount ? ' done' : ''}" type="button" data-nav="branches">
        <span class="od-check-mark">${branchCount ? '✓' : '1'}</span>
        <span><strong>Add branches</strong><em>${branchCount ? `${branchCount} ready` : 'Create your locations'}</em></span>
      </button>
      <button class="od-check${connected ? ' done' : ''}" type="button" data-nav="branches">
        <span class="od-check-mark">${connected ? '✓' : '2'}</span>
        <span><strong>Connect WhatsApp</strong><em>${connected ? `${phones.length} number(s)` : 'One button per branch'}</em></span>
      </button>
      <button class="od-check${promptReady ? ' done' : ''}" type="button" data-scroll-ai>
        <span class="od-check-mark">${promptReady ? '✓' : '3'}</span>
        <span><strong>Write AI prompt</strong><em>${promptReady ? 'Saved' : 'Tell the assistant who you are'}</em></span>
      </button>
    </section>

    <div class="od-grid od-grid-home">
      <section class="od-card od-card-wa">
        <div class="od-card-head rowish">
          <div>
            <p class="od-card-label">Channels</p>
            <h3>WhatsApp status</h3>
          </div>
          <span class="od-pill ${connected ? 'ok' : 'warn'}">${connected ? 'Live' : 'Pending'}</span>
        </div>
        <div class="od-phone-list">${phoneCards(s)}</div>
        <button class="btn wa block" type="button" data-nav="branches">
          ${connected ? 'Manage branches' : 'Connect WhatsApp'}
        </button>
      </section>

      <section class="od-card od-card-ai" id="owner-ai-card">
        <div class="od-card-head">
          <p class="od-card-label">Assistant</p>
          <h3>AI reply settings</h3>
          <p class="muted small">Customers feel your brand through this prompt and reply mode.</p>
        </div>
        <form id="owner-ai-settings" class="od-form">
          <label class="od-toggle">
            <input type="checkbox" name="autoReplyEnabled" ${s.autoReplyEnabled ? 'checked' : ''} />
            <span>
              <strong>Auto-reply</strong>
              <em>Answer inbound messages automatically</em>
            </span>
          </label>
          <fieldset class="od-modes">
            <legend>How should we reply?</legend>
            <label class="od-mode${mode === 'text' ? ' on' : ''}">
              <input type="radio" name="responseMode" value="text" ${mode === 'text' ? 'checked' : ''} />
              <strong>Text</strong>
              <em>Fast typed replies</em>
            </label>
            <label class="od-mode${mode === 'voice' ? ' on' : ''}">
              <input type="radio" name="responseMode" value="voice" ${mode === 'voice' ? 'checked' : ''} />
              <strong>Voice</strong>
              <em>Spoken notes</em>
            </label>
            <label class="od-mode${mode === 'both' ? ' on' : ''}">
              <input type="radio" name="responseMode" value="both" ${mode === 'both' ? 'checked' : ''} />
              <strong>Both</strong>
              <em>Text + voice</em>
            </label>
          </fieldset>
          <label class="od-prompt-label">
            <span>Custom system prompt</span>
            <textarea name="systemPrompt" rows="8" placeholder="You are the WhatsApp assistant for this salon. Be warm. Mention hours, services, and booking rules…">${esc(s.systemPrompt)}</textarea>
          </label>
          <div class="od-form-foot">
            <p class="muted small">Saved only for your business.</p>
            <button class="btn primary" type="submit">Save AI settings</button>
          </div>
        </form>
      </section>
    </div>

    <section class="od-shortcuts">
      <button class="od-shortcut" type="button" data-nav="branches">
        <span class="od-shortcut-icon br" aria-hidden="true"></span>
        <strong>Branches</strong>
        <span>Locations + WhatsApp</span>
      </button>
      <button class="od-shortcut" type="button" data-nav="inbox">
        <span class="od-shortcut-icon in" aria-hidden="true"></span>
        <strong>Inbox</strong>
        <span>Customer chats</span>
      </button>
      <button class="od-shortcut" type="button" data-nav="aiActivity">
        <span class="od-shortcut-icon ai" aria-hidden="true"></span>
        <strong>AI activity</strong>
        <span>What the assistant did</span>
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

  document.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    if (!btn.closest('.od-wrap')) return
    btn.addEventListener('click', () => helpers.goNav(btn.dataset.nav || 'inbox'))
  })

  document.querySelectorAll<HTMLButtonElement>('[data-scroll-ai]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('owner-ai-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      const ta = document.querySelector<HTMLTextAreaElement>('#owner-ai-settings textarea[name="systemPrompt"]')
      ta?.focus()
    })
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
  <div class="od-wrap od-admin">
    <section class="od-hero admin">
      <div class="od-hero-copy">
        <p class="od-kicker">Superadmin</p>
        <h2>Platform control</h2>
        <p class="od-sub">Manage every business, Meta playground, users, and webhooks from one place.</p>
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
          <p class="od-card-label">Infrastructure</p>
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
          <p class="od-card-label">Lab tools</p>
          <h3>Quick inbound test</h3>
          <p class="muted small">Simulate WhatsApp without Meta.</p>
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
      <button class="od-shortcut" type="button" data-nav="inbox"><span class="od-shortcut-icon in" aria-hidden="true"></span><strong>All inboxes</strong><span>Tenants + chats</span></button>
      <button class="od-shortcut" type="button" data-nav="users"><span class="od-shortcut-icon br" aria-hidden="true"></span><strong>Users</strong><span>Owners and staff</span></button>
      <button class="od-shortcut" type="button" data-nav="playground"><span class="od-shortcut-icon ai" aria-hidden="true"></span><strong>Playground</strong><span>Meta app + webhook</span></button>
      <button class="od-shortcut" type="button" data-nav="tiktok"><span class="od-shortcut-icon ai" aria-hidden="true"></span><strong>TikTok</strong><span>Login Kit + webhooks</span></button>
      <button class="od-shortcut" type="button" data-nav="events"><span class="od-shortcut-icon in" aria-hidden="true"></span><strong>Events</strong><span>Webhook log</span></button>
      <button class="od-shortcut" type="button" data-nav="ai"><span class="od-shortcut-icon ai" aria-hidden="true"></span><strong>Global AI keys</strong><span>Inworld / Whisper</span></button>
      <button class="od-shortcut" type="button" data-nav="aiActivity"><span class="od-shortcut-icon ai" aria-hidden="true"></span><strong>AI activity</strong><span>Across the lab</span></button>
    </section>
  </div>`
}
