/**
 * Multi-tenant shared inbox UI (lab /api/v1). Not Slotani dashboard.
 * Owner mode = chat only. Admin mode keeps tenant tools.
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

export type InboxMode = 'owner' | 'admin'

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

function timeLabel(value: unknown) {
  if (!value) return ''
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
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

function selectedConversation(state: InboxState) {
  return state.conversations.find((c) => c.id === state.selectedConversationId) || null
}

function renderChatShell(state: InboxState, mode: InboxMode) {
  const biz = state.labBusinesses.find((b) => b.id === state.labBusinessId)
  const branches = biz?.branches || []
  const activeBranch = branches.find((b) => b.id === state.branchFilter)
  const selected = selectedConversation(state)
  const contact = ((selected?.contact || {}) as Record<string, unknown>) || {}

  const branchChips =
    mode === 'owner'
      ? `
    <div class="ix-chips">
      <button type="button" class="ix-chip${!state.branchFilter ? ' on' : ''}" data-inbox-branch="">All</button>
      ${branches
        .map(
          (br) =>
            `<button type="button" class="ix-chip${state.branchFilter === br.id ? ' on' : ''}" data-inbox-branch="${esc(br.id)}">${esc(br.name)}</button>`,
        )
        .join('')}
    </div>`
      : `
    <label class="ix-filter">Branch
      <select id="inbox-branch-filter">
        <option value="">All branches</option>
        ${branches
          .map(
            (br) =>
              `<option value="${esc(br.id)}" ${state.branchFilter === br.id ? 'selected' : ''}>${esc(br.name)}</option>`,
          )
          .join('')}
      </select>
    </label>`

  const convList = state.conversations
    .map((c) => {
      const ct = (c.contact || {}) as Record<string, unknown>
      const active = c.id === state.selectedConversationId
      const unread = Number(c.unreadCount || 0)
      return `
      <button class="ix-conv${active ? ' active' : ''}" type="button" data-inbox-conv="${esc(c.id)}">
        <div class="ix-avatar">${esc(String(ct.displayName || ct.waId || '?').slice(0, 1).toUpperCase())}</div>
        <div class="ix-conv-body">
          <div class="ix-conv-top">
            <strong>${esc(ct.displayName || ct.waId || 'Customer')}</strong>
            <span>${esc(timeLabel(c.lastMessageAt || c.updatedAt))}</span>
          </div>
          <div class="ix-conv-sub">
            <span>${esc(ct.waId || '')}</span>
            ${unread > 0 ? `<em>${unread}</em>` : `<span class="ix-status">${esc(c.status)}</span>`}
          </div>
        </div>
      </button>`
    })
    .join('')

  const messages = state.messages
    .map((m) => {
      const dir = String(m.direction || '')
      const cls = dir === 'OUTBOUND' ? 'out' : dir === 'INTERNAL_NOTE' ? 'note' : 'in'
      return `
      <div class="ix-bubble ${cls}">
        <div class="ix-bubble-text">${esc(m.textContent || (m.messageType === 'AUDIO' ? 'Voice note' : ''))}</div>
        <div class="ix-bubble-meta">${esc(timeLabel(m.createdAt))} · ${esc(m.deliveryStatus || '')}${m.isInternalNote ? ' · note' : ''}</div>
      </div>`
    })
    .join('')

  return `
  <div class="ix-shell">
    ${
      mode === 'owner'
        ? `<div class="ix-context">
      <div>
        <strong>${esc(biz?.name || 'Your business')}</strong>
        <span>${activeBranch ? `Viewing ${esc(activeBranch.name)}` : 'All branches'}</span>
      </div>
      <div class="ix-status-pills">
        <button type="button" class="ix-pill${!state.statusFilter ? ' on' : ''}" data-inbox-status="">All</button>
        <button type="button" class="ix-pill${state.statusFilter === 'OPEN' ? ' on' : ''}" data-inbox-status="OPEN">Open</button>
        <button type="button" class="ix-pill${state.statusFilter === 'CLOSED' ? ' on' : ''}" data-inbox-status="CLOSED">Closed</button>
      </div>
    </div>`
        : ''
    }
    ${branchChips}
    <div class="ix-layout">
      <aside class="ix-list">
        ${
          mode === 'admin'
            ? `<div class="ix-list-head">
          <label class="ix-filter">Status
            <select id="inbox-status-filter">
              <option value="" ${!state.statusFilter ? 'selected' : ''}>Any</option>
              <option value="OPEN" ${state.statusFilter === 'OPEN' ? 'selected' : ''}>Open</option>
              <option value="CLOSED" ${state.statusFilter === 'CLOSED' ? 'selected' : ''}>Closed</option>
            </select>
          </label>
        </div>`
            : `<div class="ix-list-head"><strong>Chats</strong><span>${state.conversations.length}</span></div>`
        }
        <div class="ix-conv-scroll">${convList || '<div class="ix-empty">No customer chats yet.<br/>When someone messages WhatsApp, they show up here.</div>'}</div>
      </aside>
      <section class="ix-thread">
        <div class="ix-thread-head">
          <div>
            <strong>${selected ? esc(contact.displayName || contact.waId || 'Customer') : 'Select a chat'}</strong>
            <div class="muted small">${selected ? esc(contact.waId || '') : 'Pick a conversation on the left'}</div>
          </div>
          <div class="row gap">
            <button class="btn ghost" type="button" data-inbox-action="close" ${selected ? '' : 'disabled'}>Close</button>
            <button class="btn ghost" type="button" data-inbox-action="reopen" ${selected ? '' : 'disabled'}>Reopen</button>
          </div>
        </div>
        <div class="ix-thread-body">${messages || '<div class="ix-empty">Messages will appear here.</div>'}</div>
        <form id="inbox-send" class="ix-composer">
          <label class="ix-note-toggle"><input type="checkbox" name="isInternalNote" /> Internal note</label>
          <textarea name="text" rows="2" placeholder="Type a reply…" required ${selected ? '' : 'disabled'}>${esc(state.composer)}</textarea>
          <button class="btn primary" type="submit" ${selected ? '' : 'disabled'}>Send</button>
        </form>
      </section>
    </div>
  </div>`
}

function renderAdminTenantTools(state: InboxState) {
  return `
  <details class="ix-admin-tools">
    <summary>Admin tenant tools</summary>
    <form id="inbox-create-biz" class="form-inline">
      <input name="name" placeholder="Business name" required />
      <input name="mainBranchName" placeholder="Main branch" value="Main" />
      <button class="btn primary" type="submit">Create business</button>
    </form>
    <label class="ix-filter" style="margin-top:0.75rem">Active business
      <select id="inbox-biz-select">${state.labBusinesses
        .map(
          (b) =>
            `<option value="${esc(b.id)}" ${b.id === state.labBusinessId ? 'selected' : ''}>${esc(b.name)}</option>`,
        )
        .join('') || '<option value="">(none)</option>'}</select>
    </label>
  </details>`
}

export function renderInbox(state: InboxState, mode: InboxMode = 'owner') {
  if (mode === 'admin') {
    return `${renderAdminTenantTools(state)}${renderChatShell(state, mode)}`
  }
  return renderChatShell(state, mode)
}

export function bindInbox(
  state: InboxState,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    render: () => void
  },
  mode: InboxMode = 'owner',
) {
  if (mode === 'admin') {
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
  }

  document.querySelectorAll<HTMLButtonElement>('[data-inbox-branch]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.branchFilter = btn.dataset.inboxBranch || ''
      state.selectedConversationId = ''
      await loadInbox(state)
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-inbox-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.statusFilter = btn.dataset.inboxStatus || ''
      await loadInbox(state)
      helpers.render()
    })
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
      helpers.toast('ok', 'Sent')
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
