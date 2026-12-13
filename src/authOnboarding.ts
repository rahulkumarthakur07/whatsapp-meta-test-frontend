/**
 * Interactive login / signup / onboarding for the WhatsApp lab.
 */

export type AuthMode = 'login' | 'register' | 'bootstrap'
export type RegisterStep = 1 | 2 | 3

export type AuthDraft = {
  name: string
  email: string
  password: string
  businessName: string
  mainBranchName: string
  city: string
  showPassword: boolean
  registerStep: RegisterStep
  intent: 'business' | 'admin' | null
}

export function emptyAuthDraft(): AuthDraft {
  return {
    name: '',
    email: '',
    password: '',
    businessName: '',
    mainBranchName: 'Main',
    city: '',
    showPassword: false,
    registerStep: 1,
    intent: null,
  }
}

function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function stepDots(current: RegisterStep) {
  return [1, 2, 3]
    .map(
      (n) =>
        `<span class="ob-step-dot${n === current ? ' active' : n < current ? ' done' : ''}" aria-hidden="true">${n < current ? '✓' : n}</span>`,
    )
    .join('<span class="ob-step-line" aria-hidden="true"></span>')
}

function previewPane(mode: AuthMode, draft: AuthDraft) {
  const shop = draft.businessName.trim() || 'Your salon'
  const branch = draft.mainBranchName.trim() || 'Main branch'
  const owner = draft.name.trim() || 'Owner'

  const bubbles =
    mode === 'register'
      ? `
      <div class="ob-bubble in ob-delay-1">Hi! I want to book a haircut at ${esc(shop)}.</div>
      <div class="ob-bubble out ob-delay-2">Welcome to ${esc(shop)} · ${esc(branch)}. Which time works?</div>
      <div class="ob-bubble in ob-delay-3">Tomorrow 4 PM please.</div>
      <div class="ob-bubble out ob-delay-4">Done - we will confirm on WhatsApp. (${esc(owner)})</div>
    `
      : mode === 'bootstrap'
        ? `
      <div class="ob-bubble out ob-delay-1">Superadmin can see every connected shop.</div>
      <div class="ob-bubble in ob-delay-2">Arohi Salon · Durbar Marg connected.</div>
      <div class="ob-bubble in ob-delay-3">Cafe Thamel · Lakeside needs re-auth.</div>
      <div class="ob-bubble out ob-delay-4">Open Inbox to assign staff and reply.</div>
    `
        : `
      <div class="ob-bubble in ob-delay-1">Customer messages land in your shared inbox.</div>
      <div class="ob-bubble out ob-delay-2">Staff reply from one place - per branch number.</div>
      <div class="ob-bubble in ob-delay-3">Superadmin oversees all tenants. Owners see only theirs.</div>
      <div class="ob-bubble out ob-delay-4">Connect WhatsApp once Meta Embedded Signup is ready.</div>
    `

  return `
  <aside class="ob-preview" aria-hidden="true">
    <div class="ob-preview-glow"></div>
    <div class="ob-phone">
      <div class="ob-phone-notch"></div>
      <div class="ob-phone-bar">
        <strong>WhatsApp</strong>
        <span>${esc(shop)}</span>
      </div>
      <div class="ob-phone-thread">${bubbles}</div>
      <div class="ob-phone-composer">Type a message…</div>
    </div>
    <div class="ob-preview-copy">
      <p class="ob-kicker">Slotani WhatsApp Lab</p>
      <h2>One Meta app. Many shops. Clear ownership.</h2>
      <ul class="ob-points">
        <li>Business owners onboard their own WABA</li>
        <li>Branches map to phone numbers</li>
        <li>Superadmin watches the whole network</li>
      </ul>
    </div>
  </aside>`
}

function passwordField(draft: AuthDraft, required = true) {
  return `
  <label class="ob-field">
    <span>Password ${required ? '' : ''}</span>
    <div class="ob-password-wrap">
      <input name="password" type="${draft.showPassword ? 'text' : 'password'}" minlength="8" ${required ? 'required' : ''} autocomplete="${draft.registerStep ? 'new-password' : 'current-password'}" value="${esc(draft.password)}" placeholder="At least 8 characters" />
      <button class="ob-eye" type="button" data-toggle-password aria-label="${draft.showPassword ? 'Hide password' : 'Show password'}">${draft.showPassword ? 'Hide' : 'Show'}</button>
    </div>
  </label>`
}

function intentPicker(draft: AuthDraft) {
  return `
  <div class="ob-intents" role="group" aria-label="How do you want to start">
    <button type="button" class="ob-intent${draft.intent === 'business' ? ' selected' : ''}" data-intent="business">
      <strong>I run a business</strong>
      <span>Create owner login + first branch</span>
    </button>
    <button type="button" class="ob-intent${draft.intent === 'admin' ? ' selected' : ''}" data-intent="admin">
      <strong>I am the platform admin</strong>
      <span>First-time Superadmin setup</span>
    </button>
  </div>`
}

export function renderAuthOnboarding(mode: AuthMode, draft: AuthDraft) {
  let panel = ''

  if (mode === 'login') {
    panel = `
    <form id="auth-login" class="ob-panel">
      <p class="ob-kicker">Welcome back</p>
      <h1>Sign in to the lab</h1>
      <p class="ob-lead">Use your Superadmin or business owner account.</p>
      ${intentPicker(draft)}
      <label class="ob-field">Email
        <input name="email" type="email" required autocomplete="username" value="${esc(draft.email)}" placeholder="you@salon.com" />
      </label>
      ${passwordField(draft)}
      <button class="btn primary ob-submit" type="submit">Sign in</button>
      <div class="ob-dev-box">
        <p class="ob-dev-label">Testing shortcuts</p>
        <div class="ob-dev-actions">
          <button class="btn ghost" type="button" data-dev-login="admin">Login as admin</button>
          <button class="btn wa" type="button" data-dev-login="business">Login as business</button>
        </div>
        <p class="muted small">No password. Uses / creates lab test accounts.</p>
      </div>
      <p class="ob-switch">New here?
        <button type="button" class="ob-link" data-auth-mode="register">Start business onboarding</button>
      </p>
      <p class="ob-switch muted small">Need the first Superadmin?
        <button type="button" class="ob-link" data-auth-mode="bootstrap">Bootstrap admin</button>
      </p>
    </form>`
  } else if (mode === 'bootstrap') {
    panel = `
    <form id="auth-bootstrap" class="ob-panel">
      <button type="button" class="ob-back" data-auth-mode="login">← Back</button>
      <p class="ob-kicker">Platform setup</p>
      <h1>Create Superadmin</h1>
      <p class="ob-lead">Only works once - when no Superadmin exists yet.</p>
      <label class="ob-field">Display name
        <input name="name" value="${esc(draft.name || 'Super Admin')}" />
      </label>
      <label class="ob-field">Email
        <input name="email" type="email" required value="${esc(draft.email)}" placeholder="admin@company.com" />
      </label>
      ${passwordField(draft)}
      <button class="btn primary ob-submit" type="submit">Create Superadmin</button>
    </form>`
  } else {
    // register multi-step
    const step = draft.registerStep
    let stepBody = ''
    if (step === 1) {
      stepBody = `
        <label class="ob-field">Your name
          <input name="name" required value="${esc(draft.name)}" placeholder="Sita Sharma" />
        </label>
        <label class="ob-field">Work email
          <input name="email" type="email" required value="${esc(draft.email)}" placeholder="owner@arohi.com" />
        </label>
        ${passwordField(draft)}
        <button class="btn primary ob-submit" type="button" data-reg-next>Continue</button>`
    } else if (step === 2) {
      stepBody = `
        <label class="ob-field">Business name
          <input name="businessName" required value="${esc(draft.businessName)}" placeholder="Arohi Salon" />
        </label>
        <label class="ob-field">Main branch
          <input name="mainBranchName" required value="${esc(draft.mainBranchName || 'Main')}" placeholder="Durbar Marg" />
        </label>
        <label class="ob-field">City (optional)
          <input name="city" value="${esc(draft.city)}" placeholder="Kathmandu" />
        </label>
        <div class="ob-actions">
          <button class="btn ghost" type="button" data-reg-back>Back</button>
          <button class="btn primary" type="button" data-reg-next>Continue</button>
        </div>`
    } else {
      stepBody = `
        <div class="ob-review">
          <div><span>Owner</span><strong>${esc(draft.name)}</strong></div>
          <div><span>Email</span><strong>${esc(draft.email)}</strong></div>
          <div><span>Business</span><strong>${esc(draft.businessName)}</strong></div>
          <div><span>Branch</span><strong>${esc(draft.mainBranchName)}${draft.city ? ` · ${esc(draft.city)}` : ''}</strong></div>
        </div>
        <p class="muted small">Next you will land in Inbox + tenants to connect WhatsApp.</p>
        <div class="ob-actions">
          <button class="btn ghost" type="button" data-reg-back>Back</button>
          <button class="btn primary ob-submit" type="submit">Create my shop</button>
        </div>`
    }

    const titles = {
      1: { k: 'Step 1 of 3', h: 'Your login', l: 'This becomes the BUSINESS_OWNER account.' },
      2: { k: 'Step 2 of 3', h: 'Your shop', l: 'Name the business and first branch.' },
      3: { k: 'Step 3 of 3', h: 'Confirm', l: 'Check details, then we create everything.' },
    }[step]

    panel = `
    <form id="auth-register" class="ob-panel">
      <button type="button" class="ob-back" data-auth-mode="login">← Back to sign in</button>
      <div class="ob-steps" aria-label="Onboarding progress">${stepDots(step)}</div>
      <p class="ob-kicker">${titles.k}</p>
      <h1>${titles.h}</h1>
      <p class="ob-lead">${titles.l}</p>
      ${stepBody}
    </form>`
  }

  return `
  <div class="ob-screen">
    ${previewPane(mode, draft)}
    <div class="ob-main">
      ${panel}
    </div>
  </div>`
}

export function bindAuthOnboarding(
  _mode: AuthMode,
  draft: AuthDraft,
  helpers: {
    toast: (kind: 'ok' | 'err' | 'info', text: string) => void
    setMode: (mode: AuthMode) => void
    setDraft: (patch: Partial<AuthDraft>) => void
    render: () => void
    onLogin: (email: string, password: string) => Promise<void>
    onRegister: (payload: {
      name: string
      email: string
      password: string
      businessName: string
      mainBranchName: string
      city?: string
    }) => Promise<void>
    onBootstrap: (payload: { name: string; email: string; password: string }) => Promise<void>
    onDevLogin: (role: 'admin' | 'business') => Promise<void>
  },
) {
  const readFields = (form: HTMLFormElement) => {
    const fd = new FormData(form)
    return {
      name: String(fd.get('name') || draft.name),
      email: String(fd.get('email') || draft.email),
      password: String(fd.get('password') || draft.password),
      businessName: String(fd.get('businessName') || draft.businessName),
      mainBranchName: String(fd.get('mainBranchName') || draft.mainBranchName),
      city: String(fd.get('city') || draft.city),
    }
  }

  document.querySelectorAll<HTMLButtonElement>('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      helpers.setMode((btn.dataset.authMode as AuthMode) || 'login')
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-intent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const intent = btn.dataset.intent === 'admin' ? 'admin' : 'business'
      helpers.setDraft({ intent })
      if (intent === 'admin') helpers.setMode('bootstrap')
      else helpers.setMode('register')
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const form = btn.closest('form')
      if (form) {
        const fields = readFields(form as HTMLFormElement)
        helpers.setDraft({ ...fields, showPassword: !draft.showPassword })
      } else {
        helpers.setDraft({ showPassword: !draft.showPassword })
      }
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-reg-next]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const form = document.getElementById('auth-register') as HTMLFormElement | null
      if (!form) return
      const fields = readFields(form)
      if (draft.registerStep === 1) {
        if (!fields.name.trim() || !fields.email.trim() || fields.password.length < 8) {
          helpers.toast('err', 'Name, email, and password (min 8) required')
          return
        }
        helpers.setDraft({ ...fields, registerStep: 2 })
      } else if (draft.registerStep === 2) {
        if (!fields.businessName.trim() || !fields.mainBranchName.trim()) {
          helpers.toast('err', 'Business name and main branch required')
          return
        }
        helpers.setDraft({ ...fields, registerStep: 3 })
      }
      helpers.render()
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-reg-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const form = document.getElementById('auth-register') as HTMLFormElement | null
      const fields = form ? readFields(form) : {}
      const next = Math.max(1, draft.registerStep - 1) as RegisterStep
      helpers.setDraft({ ...fields, registerStep: next })
      helpers.render()
    })
  })

  document.getElementById('auth-login')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fields = readFields(ev.target as HTMLFormElement)
    helpers.setDraft(fields)
    const btn = (ev.target as HTMLFormElement).querySelector('.ob-submit') as HTMLButtonElement | null
    if (btn) {
      btn.disabled = true
      btn.textContent = 'Signing in…'
    }
    try {
      await helpers.onLogin(fields.email, fields.password)
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Login failed')
      helpers.render()
    }
  })

  document.querySelectorAll<HTMLButtonElement>('[data-dev-login]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const role = btn.dataset.devLogin === 'admin' ? 'admin' : 'business'
      const buttons = document.querySelectorAll<HTMLButtonElement>('[data-dev-login]')
      buttons.forEach((b) => {
        b.disabled = true
      })
      btn.textContent = role === 'admin' ? 'Signing in as admin…' : 'Signing in as business…'
      try {
        await helpers.onDevLogin(role)
      } catch (err) {
        helpers.toast('err', err instanceof Error ? err.message : 'Dev login failed')
        helpers.render()
      }
    })
  })

  document.getElementById('auth-register')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fields = readFields(ev.target as HTMLFormElement)
    helpers.setDraft({ ...fields, registerStep: 3 })
    const btn = (ev.target as HTMLFormElement).querySelector('.ob-submit') as HTMLButtonElement | null
    if (btn) {
      btn.disabled = true
      btn.textContent = 'Creating shop…'
    }
    try {
      await helpers.onRegister(fields)
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Register failed')
      helpers.render()
    }
  })

  document.getElementById('auth-bootstrap')?.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const fields = readFields(ev.target as HTMLFormElement)
    helpers.setDraft(fields)
    const btn = (ev.target as HTMLFormElement).querySelector('.ob-submit') as HTMLButtonElement | null
    if (btn) {
      btn.disabled = true
      btn.textContent = 'Creating…'
    }
    try {
      await helpers.onBootstrap(fields)
    } catch (err) {
      helpers.toast('err', err instanceof Error ? err.message : 'Bootstrap failed')
      helpers.render()
    }
  })
}
