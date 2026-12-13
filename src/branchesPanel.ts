/**
 * Owner Branches screen: list, one-click enter, add branch, Connect WhatsApp button.
 */

import { api } from './api'
import type { InboxState, LabBusiness } from './inboxPanel'

export type BranchPhone = {
  id: string
  branchId?: string | null
  metaPhoneNumberId?: string
  displayPhoneNumber?: string | null
  status?: string
}

export type BranchesState = {
  businessId: string
  businessName: string
  branches: LabBusiness['branches']
  phones: BranchPhone[]
  newBranchName: string
  newBranchCity: string
  loading: boolean
  connectingBranchId: string
}

export function emptyBranchesState(): BranchesState {
  return {
    businessId: '',
    businessName: '',
    branches: [],
    phones: [],
    newBranchName: '',
    newBranchCity: '',
    loading: false,
    connectingBranchId: '',
  }
}

function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function loadBranches(state: BranchesState, inbox: InboxState) {
  state.loading = true
  try {
    const list = await api.v1ListBusinesses()
    inbox.labBusinesses = list.businesses || []
    if (!state.businessId) {
      state.businessId = inbox.labBusinessId || list.businesses?.[0]?.id || ''
    }
    const biz = list.businesses?.find((b) => b.id === state.businessId) || list.businesses?.[0]
    if (!biz) {
      state.branches = []
      state.phones = []
      state.businessName = ''
      return
    }
    state.businessId = biz.id
    state.businessName = biz.name
    state.branches = biz.branches || []
    inbox.labBusinessId = biz.id
    const phones = await api.v1PhoneNumbers(biz.id).catch(() => ({ phoneNumbers: [] as BranchPhone[] }))
    state.phones = (phones.phoneNumbers || []) as BranchPhone[]
  } finally {
    state.loading = false
  }
}

function phoneForBranch(state: BranchesState, branchId: string) {
  return state.phones.find((p) => p.branchId === branchId)
}

function businessLevelPhones(state: BranchesState) {
  return state.phones.filter((p) => !p.branchId)
}

export function renderBranches(
  state: BranchesState,
  opts: { activeBranchId: string; metaReady: boolean },
) {
  if (state.loading && !state.branches.length) {
    return `<div class="br-wrap"><div class="card"><p class="muted">Loading branches…</p></div></div>`
  }
  if (!state.businessId) {
    return `<div class="br-wrap"><div class="card"><p class="muted">No business linked to this account.</p></div></div>`
  }

  const central = businessLevelPhones(state)
  const cards = state.branches
    .map((br) => {
      const phone = phoneForBranch(state, br.id)
      const connected = Boolean(phone && String(phone.status || '').toUpperCase() === 'CONNECTED')
      const active = opts.activeBranchId === br.id
      return `
      <article class="br-card${active ? ' active' : ''}${connected ? ' connected' : ''}">
        <div class="br-card-top">
          <div>
            <h3>${esc(br.name)}</h3>
            <p class="muted small">${br.city ? esc(br.city) : 'Branch location'}</p>
          </div>
          <span class="br-badge ${connected ? 'ok' : 'wait'}">${connected ? 'WhatsApp on' : 'Not connected'}</span>
        </div>
        ${
          connected
            ? `<p class="br-phone">${esc(phone?.displayPhoneNumber || phone?.metaPhoneNumberId || '')}</p>`
            : `<p class="br-phone muted">Connect WhatsApp to start receiving chats here.</p>`
        }
        <div class="br-actions">
          <button class="btn primary" type="button" data-br-enter="${esc(br.id)}">Open inbox</button>
          ${
            connected
              ? `<button class="btn ghost danger" type="button" data-br-disconnect="${esc(phone?.id || '')}" ${state.connectingBranchId === br.id ? 'disabled' : ''}>
                  ${state.connectingBranchId === br.id ? 'Working…' : 'Disconnect'}
                </button>`
              : `<button class="btn wa" type="button" data-br-connect="${esc(br.id)}" ${state.connectingBranchId === br.id ? 'disabled' : ''}>
                  ${
                    state.connectingBranchId === br.id
                      ? 'Connecting…'
                      : opts.metaReady
                        ? 'Connect WhatsApp'
                        : 'Connect (lab demo)'
                  }
                </button>`
          }
        </div>
      </article>`
    })
    .join('')

  return `
  <div class="br-wrap">
    <section class="br-hero">
      <div>
        <p class="od-kicker">Branches</p>
        <h2>${esc(state.businessName)}</h2>
        <p class="od-sub">${
          opts.metaReady
            ? 'One click opens Meta signup. No pasting of WABA id, phone id, or token.'
            : 'Meta Embedded Signup is not configured yet. Lab demo connect works without Meta.'
        }</p>
      </div>
      <div class="od-hero-stats">
        <div class="od-stat"><span>Branches</span><strong>${state.branches.length}</strong></div>
        <div class="od-stat"><span>Connected</span><strong>${state.phones.filter((p) => String(p.status).toUpperCase() === 'CONNECTED').length}</strong></div>
      </div>
    </section>

    ${
      central.length
        ? `<div class="br-central">Business-level number: <strong>${esc(central[0].displayPhoneNumber || central[0].metaPhoneNumberId)}</strong></div>`
        : ''
    }

    <div class="br-grid">
      ${cards || '<div class="ix-empty">No branches yet. Add your first location below.</div>'}
    </div>

    <section class="br-add od-card">
      <div class="od-card-head">
        <h3>Add a branch</h3>
        <p class="muted small">Example: Baneshwor, Pokhara, or Online.</p>
      </div>
      <form id="br-create" class="br-add-form">
        <input name="name" placeholder="Branch name" value="${esc(state.newBranchName)}" required />
        <input name="city" placeholder="City (optional)" value="${esc(state.newBranchCity)}" />
        <button class="btn primary" type="submit">Add branch</button>
      </form>
    </section>
  </div>`
}

export function bindBranches(
  state: BranchesState,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    render: () => void
    enterBranch: (branchId: string) => void
    connectWhatsApp: (branchId: string) => Promise<void>
    disconnectWhatsApp: (phoneId: string) => Promise<void>
  },
) {
  document.getElementById('br-create')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.businessId) return
    const fd = new FormData(ev.target as HTMLFormElement)
    const name = String(fd.get('name') || '').trim()
    const city = String(fd.get('city') || '').trim()
    state.newBranchName = name
    state.newBranchCity = city
    try {
      await api.v1CreateBranch(state.businessId, { name, city: city || undefined })
      state.newBranchName = ''
      state.newBranchCity = ''
      helpers.toast('ok', `${name} added`)
      helpers.render()
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Could not add branch')
    }
  })

  document.querySelectorAll<HTMLButtonElement>('[data-br-enter]').forEach((btn) => {
    btn.addEventListener('click', () => helpers.enterBranch(btn.dataset.brEnter || ''))
  })

  document.querySelectorAll<HTMLButtonElement>('[data-br-connect]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const branchId = btn.dataset.brConnect || ''
      if (!branchId) return
      state.connectingBranchId = branchId
      helpers.render()
      try {
        await helpers.connectWhatsApp(branchId)
      } finally {
        state.connectingBranchId = ''
        helpers.render()
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-br-disconnect]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const phoneId = btn.dataset.brDisconnect || ''
      if (!phoneId) return
      if (!window.confirm('Disconnect WhatsApp for this branch?')) return
      state.connectingBranchId = phoneId
      helpers.render()
      try {
        await helpers.disconnectWhatsApp(phoneId)
      } finally {
        state.connectingBranchId = ''
        helpers.render()
      }
    })
  })
}

/** One-click lab connect when Meta Embedded Signup is not configured. */
export async function quickLabConnect(businessId: string, branchId: string, branchName: string) {
  const slug = branchName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24)
  const suffix = branchId.slice(-6)
  return api.v1ConnectWhatsApp({
    businessId,
    branchId,
    accessToken: 'lab_local_token',
    phoneNumberId: `PHONE_${slug || 'branch'}_${suffix}`.toUpperCase(),
    wabaId: `WABA_${slug || 'biz'}_${suffix}`.toUpperCase(),
    displayPhoneNumber: `+977-lab-${suffix}`,
    verifiedName: branchName,
  })
}
