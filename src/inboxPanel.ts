/**
 * Multi-tenant shared inbox UI (lab /api/v1). Not Slotani dashboard.
 */

import { api } from './api'

export type LabBusiness = {
  id: string
  name: string
  slug: string
  branches: Array<{ id: string; name: string; city?: string | null }>
}

export type InboxState = {
  labBusinesses: LabBusiness[]
  labBusinessId: string
  branchFilter: string
  statusFilter: string
  conversations: Array<Record<string, unknown>>
  selectedConversationId: string
  messages: Array<Record<string, unknown>>
  composer: string
}

export function emptyInboxState(): InboxState {
  return {
    labBusinesses: [],
    labBusinessId: '',
    branchFilter: '',
    statusFilter: '',
    conversations: [],
    selectedConversationId: '',
    messages: [],
    composer: '',
  }
}

function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function loadInbox(state: InboxState) {
  const list = await api.v1ListBusinesses()
  state.labBusinesses = list.businesses || []
  if (!state.labBusinessId && state.labBusinesses[0]) {
    state.labBusinessId = state.labBusinesses[0].id
  }
  if (!state.labBusinessId) {
    state.conversations = []
    state.messages = []
    return
  }
  const query: Record<string, string> = {}
  if (state.branchFilter) query.branchId = state.branchFilter
  if (state.statusFilter) query.status = state.statusFilter
  const conv = await api.v1Conversations(state.labBusinessId, query)
  state.conversations = conv.conversations || []
  if (
    state.selectedConversationId &&
    !state.conversations.some((c) => c.id === state.selectedConversationId)
  ) {
    state.selectedConversationId = ''
    state.messages = []
  }
  if (state.selectedConversationId) {
    const msgs = await api.v1Messages(state.selectedConversationId, state.labBusinessId)
    state.messages = msgs.messages || []
  }
}

export function renderInbox(state: InboxState) {
  const biz = state.labBusinesses.find((b) => b.id === state.labBusinessId)
  const branches = biz?.branches || []
  const convList = state.conversations
    .map((c) => {
      const contact = (c.contact || {}) as Record<string, unknown>
      const active = c.id === state.selectedConversationId
      return `
      <button class="conv-item${active ? ' active' : ''}" type="button" data-inbox-conv="${esc(c.id)}">
        <strong>${esc(contact.displayName || contact.waId || 'Customer')}</strong>
        <span class="muted small">${esc(contact.waId || '')} · unread ${esc(c.unreadCount || 0)} · ${esc(c.status)}</span>
      </button>`
    })
    .join('')

  const messages = state.messages
    .map((m) => {
      const dir = String(m.direction || '')
      const cls =
        dir === 'OUTBOUND' ? 'out' : dir === 'INTERNAL_NOTE' ? 'in' : 'in'
      return `
      <div class="bubble ${cls}">
        <div class="bubble-meta">${esc(dir)} · ${esc(m.deliveryStatus)} · ${esc(m.messageType)}${m.isInternalNote ? ' · note' : ''}</div>
        <div class="bubble-text">${esc(m.textContent || '')}</div>
      </div>`
    })
    .join('')

  return `
  <div class="card">
    <h2>Tenants (lab Prisma)</h2>
    <p class="muted small">Mirrors Slotani Business + Branch. Does not write to Slotani Postgres.</p>
    <form id="inbox-create-biz" class="form-inline">
      <input name="name" placeholder="Business name (e.g. Arohi Salon)" required />
      <input name="mainBranchName" placeholder="Main branch" value="Main" />
      <button class="btn primary" type="submit">Create business</button>
    </form>
    <form id="inbox-create-branch" class="form-inline" style="margin-top:0.65rem">
      <select name="businessId">${state.labBusinesses
        .map(
          (b) =>
            `<option value="${esc(b.id)}" ${b.id === state.labBusinessId ? 'selected' : ''}>${esc(b.name)}</option>`,
        )
        .join('') || '<option value="">(create business first)</option>'}</select>
      <input name="name" placeholder="Branch (e.g. Baneshwor)" required />
      <button class="btn" type="submit">Add branch</button>
    </form>
    <form id="inbox-lab-connect" class="form-grid" style="margin-top:0.85rem">
      <label>Business
        <select name="businessId" id="inbox-biz-select">${state.labBusinesses
          .map(
            (b) =>
              `<option value="${esc(b.id)}" ${b.id === state.labBusinessId ? 'selected' : ''}>${esc(b.name)}</option>`,
          )
          .join('')}</select>
      </label>
      <label>Branch for this number
        <select name="branchId">
          <option value="">(business-level / centralized)</option>
          ${branches
            .map((br) => `<option value="${esc(br.id)}">${esc(br.name)}</option>`)
            .join('')}
        </select>
      </label>
      <label>Lab access token
        <input name="accessToken" value="lab_local_token" />
      </label>
      <label>Meta phone_number_id
        <input name="phoneNumberId" placeholder="PHONE_DURBAR_1" required />
      </label>
      <label>WABA id
        <input name="wabaId" placeholder="WABA_AROHI" required />
      </label>
      <div class="span-2">
        <button class="btn primary" type="submit">Connect lab number (encrypted)</button>
      </div>
    </form>
  </div>

  <div class="chat-layout" style="margin-top:1rem; min-height:420px">
    <aside class="chat-sidebar card">
      <label class="block">Filter branch
        <select id="inbox-branch-filter">
          <option value="">All branches</option>
          ${branches
            .map(
              (br) =>
                `<option value="${esc(br.id)}" ${state.branchFilter === br.id ? 'selected' : ''}>${esc(br.name)}</option>`,
            )
            .join('')}
        </select>
      </label>
      <label class="block" style="padding-top:0">Status
        <select id="inbox-status-filter">
          <option value="" ${!state.statusFilter ? 'selected' : ''}>Any</option>
          <option value="OPEN" ${state.statusFilter === 'OPEN' ? 'selected' : ''}>Open</option>
          <option value="ASSIGNED" ${state.statusFilter === 'ASSIGNED' ? 'selected' : ''}>Assigned</option>
          <option value="CLOSED" ${state.statusFilter === 'CLOSED' ? 'selected' : ''}>Closed</option>
        </select>
      </label>
      <div class="conv-list">${convList || '<p class="muted small pad">No conversations</p>'}</div>
    </aside>
    <section class="chat-main card">
      <div class="chat-header">
        <div>
          <strong>${state.selectedConversationId ? 'Conversation' : 'Select a chat'}</strong>
          <div class="muted small">${esc(state.selectedConversationId || '')}</div>
        </div>
        <div class="row gap">
          <button class="btn ghost" type="button" data-inbox-action="close" ${state.selectedConversationId ? '' : 'disabled'}>Close</button>
          <button class="btn ghost" type="button" data-inbox-action="reopen" ${state.selectedConversationId ? '' : 'disabled'}>Reopen</button>
        </div>
      </div>
      <div class="chat-thread">${messages || '<div class="muted pad">No messages</div>'}</div>
      <form id="inbox-send" class="form-grid" style="padding:0.75rem;border-top:1px solid var(--border)">
        <label class="span-2 check"><input type="checkbox" name="isInternalNote" /> Internal note (never sent to WhatsApp)</label>
        <label class="span-2">Message
          <textarea name="text" rows="2" placeholder="Reply…" required>${esc(state.composer)}</textarea>
        </label>
        <div class="span-2">
          <button class="btn primary" type="submit" ${state.selectedConversationId ? '' : 'disabled'}>Send</button>
        </div>
      </form>
    </section>
  </div>
  `
}

export function bindInbox(
  state: InboxState,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    render: () => void
  },
) {
  document.getElementById('inbox-create-biz')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      const result = await api.v1CreateBusiness({
        name: String(fd.get('name') || ''),
        mainBranchName: String(fd.get('mainBranchName') || 'Main'),
      })
      state.labBusinessId = result.business.id
      helpers.toast('ok', `Created ${result.business.name}`)
      await loadInbox(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Create failed')
    }
  })

  document.getElementById('inbox-create-branch')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    const businessId = String(fd.get('businessId') || '')
    try {
      await api.v1CreateBranch(businessId, { name: String(fd.get('name') || '') })
      helpers.toast('ok', 'Branch added')
      await loadInbox(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Branch failed')
    }
  })

  document.getElementById('inbox-lab-connect')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fd = new FormData(ev.target as HTMLFormElement)
    try {
      await api.v1ConnectWhatsApp({
        businessId: String(fd.get('businessId') || ''),
        accessToken: String(fd.get('accessToken') || ''),
        phoneNumberId: String(fd.get('phoneNumberId') || ''),
        wabaId: String(fd.get('wabaId') || ''),
        branchId: String(fd.get('branchId') || '') || null,
      })
      helpers.toast('ok', 'WhatsApp number connected (token encrypted)')
      await loadInbox(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Connect failed')
    }
  })

  document.getElementById('inbox-biz-select')?.addEventListener('change', async (ev) => {
    state.labBusinessId = (ev.target as HTMLSelectElement).value
    state.selectedConversationId = ''
    state.branchFilter = ''
    await loadInbox(state)
    helpers.render()
  })

  document.getElementById('inbox-branch-filter')?.addEventListener('change', async (ev) => {
    state.branchFilter = (ev.target as HTMLSelectElement).value
    await loadInbox(state)
    helpers.render()
  })

  document.getElementById('inbox-status-filter')?.addEventListener('change', async (ev) => {
    state.statusFilter = (ev.target as HTMLSelectElement).value
    await loadInbox(state)
    helpers.render()
  })

  document.querySelectorAll<HTMLButtonElement>('[data-inbox-conv]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.selectedConversationId = btn.dataset.inboxConv || ''
      await loadInbox(state)
      helpers.render()
    })
  })

  document.getElementById('inbox-send')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.selectedConversationId || !state.labBusinessId) return
    const fd = new FormData(ev.target as HTMLFormElement)
    const text = String(fd.get('text') || '').trim()
    state.composer = text
    try {
      await api.v1SendMessage(state.selectedConversationId, {
        businessId: state.labBusinessId,
        text,
        isInternalNote: Boolean(fd.get('isInternalNote')),
      })
      state.composer = ''
      helpers.toast('ok', 'Queued / saved')
      await loadInbox(state)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Send failed')
    }
  })

  document.querySelectorAll<HTMLButtonElement>('[data-inbox-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.selectedConversationId || !state.labBusinessId) return
      const status = btn.dataset.inboxAction === 'close' ? 'CLOSED' : 'OPEN'
      try {
        await api.v1SetConversationStatus(state.selectedConversationId, {
          businessId: state.labBusinessId,
          status,
        })
        await loadInbox(state)
        helpers.render()
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Update failed')
      }
    })
  })
}
