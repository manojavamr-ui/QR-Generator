/* =====================================================
   QRify – QR Code Generator (Vanilla JS)
   Library: qr-code-styling (loaded via CDN in index.html)
   ===================================================== */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Small helpers ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const digits = s => s.replace(/\D/g, '');
  const hasScheme = u => /^[a-z][a-z0-9+.-]*:\/\//i.test(u);
  const escWifi = s => s.replace(/([\\;,:"])/g, '\\$1');
  const escVcard = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const isHex = s => /^#[0-9a-f]{6}$/i.test(s);

  /** Field definition helper */
  const F = (id, label, o = {}) => ({ id, label, type: 'text', ph: '', ...o });

  /* ---------- QR type configuration ----------
     fields:   inputs rendered for the type
     validate: returns { fieldId: message } (empty object = valid)
     build:    returns the string encoded in the QR code            */
  const TYPES = {
    url: {
      name: 'URL', icon: '🌐',
      fields: [F('url', 'Website URL', { ph: 'https://example.com', full: 1 })],
      validate(v) {
        const u = v.url.trim(); if (!u) return { url: 'Enter a website URL.' };
        try { if (!new URL(hasScheme(u) ? u : 'https://' + u).hostname.includes('.')) throw 0; }
        catch { return { url: 'Enter a valid URL, like example.com.' }; }
        return {};
      },
      build: v => (hasScheme(v.url.trim()) ? v.url.trim() : 'https://' + v.url.trim())
    },
    text: {
      name: 'Text', icon: '📝',
      fields: [F('text', 'Your text', { type: 'textarea', ph: 'Type any text…', full: 1, rows: 4 })],
      validate: v => !v.text.trim() ? { text: 'Enter some text.' } : v.text.length > 1000 ? { text: 'Text is too long (max 1000 characters).' } : {},
      build: v => v.text
    },
    email: {
      name: 'Email', icon: '✉️',
      fields: [
        F('to', 'Email address', { type: 'email', ph: 'name@example.com', full: 1 }),
        F('subject', 'Subject (optional)', { full: 1 }),
        F('body', 'Message (optional)', { type: 'textarea', rows: 3, full: 1 })
      ],
      validate: v => !EMAIL_RE.test(v.to.trim()) ? { to: 'Enter a valid email address.' } : {},
      build: v => {
        const q = [];
        if (v.subject.trim()) q.push('subject=' + encodeURIComponent(v.subject.trim()));
        if (v.body.trim()) q.push('body=' + encodeURIComponent(v.body.trim()));
        return `mailto:${v.to.trim()}${q.length ? '?' + q.join('&') : ''}`;
      }
    },
    phone: {
      name: 'Phone', icon: '📞',
      fields: [F('tel', 'Phone number', { type: 'tel', ph: '+91 98765 43210', full: 1 })],
      validate(v) {
        const d = digits(v.tel);
        return !/^\+?[\d\s\-().]+$/.test(v.tel.trim()) || d.length < 7 || d.length > 15 ? { tel: 'Enter a valid phone number (7–15 digits).' } : {};
      },
      build: v => 'tel:' + (v.tel.trim().startsWith('+') ? '+' : '') + digits(v.tel)
    },
    whatsapp: {
      name: 'WhatsApp', icon: '💬',
      fields: [
        F('wa', 'WhatsApp number (with country code)', { type: 'tel', ph: '919876543210', full: 1 }),
        F('msg', 'Pre-filled message (optional)', { type: 'textarea', rows: 3, full: 1 })
      ],
      validate(v) {
        const d = digits(v.wa);
        return d.length < 8 || d.length > 15 ? { wa: 'Enter the full number with country code (8–15 digits).' } : {};
      },
      build: v => `https://wa.me/${digits(v.wa)}${v.msg.trim() ? '?text=' + encodeURIComponent(v.msg.trim()) : ''}`
    },
    wifi: {
      name: 'Wi-Fi', icon: '📶',
      fields: [
        F('ssid', 'Network name (SSID)'),
        F('enc', 'Security', { type: 'select', opts: [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'None']] }),
        F('pass', 'Password', { type: 'password', full: 1 }),
        F('hidden', 'Hidden network', { type: 'checkbox' })
      ],
      validate(v) {
        const e = {};
        if (!v.ssid.trim()) e.ssid = 'Enter the network name.';
        if (v.enc !== 'nopass' && v.pass.length < 8 && v.enc === 'WPA') e.pass = 'WPA passwords need at least 8 characters.';
        else if (v.enc !== 'nopass' && !v.pass) e.pass = 'Enter the password.';
        return e;
      },
      build: v => `WIFI:T:${v.enc};S:${escWifi(v.ssid)};P:${v.enc === 'nopass' ? '' : escWifi(v.pass)};${v.hidden === 'true' ? 'H:true;' : ''};`
    },
    sms: {
      name: 'SMS', icon: '📱',
      fields: [
        F('num', 'Phone number', { type: 'tel', ph: '+91 98765 43210', full: 1 }),
        F('msg', 'Message', { type: 'textarea', rows: 3, full: 1 })
      ],
      validate(v) {
        const d = digits(v.num), e = {};
        if (d.length < 7 || d.length > 15) e.num = 'Enter a valid phone number (7–15 digits).';
        if (v.msg.length > 300) e.msg = 'Message is too long (max 300 characters).';
        return e;
      },
      build: v => `SMSTO:${v.num.trim().startsWith('+') ? '+' : ''}${digits(v.num)}:${v.msg}`
    },
    vcard: {
      name: 'Contact', icon: '👤',
      fields: [
        F('first', 'First name'), F('last', 'Last name'),
        F('org', 'Company (optional)'), F('title', 'Job title (optional)'),
        F('tel', 'Phone', { type: 'tel' }), F('email', 'Email', { type: 'email' }),
        F('site', 'Website (optional)', { full: 1 })
      ],
      validate(v) {
        const e = {};
        if (!v.first.trim() && !v.last.trim()) e.first = 'Enter a first or last name.';
        if (!v.tel.trim() && !v.email.trim()) { e.tel = 'Enter a phone number or email.'; }
        if (v.tel.trim() && !(digits(v.tel).length >= 7 && digits(v.tel).length <= 15)) e.tel = 'Enter a valid phone number.';
        if (v.email.trim() && !EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid email address.';
        return e;
      },
      build: v => ['BEGIN:VCARD', 'VERSION:3.0',
        `N:${escVcard(v.last.trim())};${escVcard(v.first.trim())};;;`,
        `FN:${escVcard((v.first + ' ' + v.last).trim())}`,
        v.org.trim() && `ORG:${escVcard(v.org.trim())}`,
        v.title.trim() && `TITLE:${escVcard(v.title.trim())}`,
        v.tel.trim() && `TEL;TYPE=CELL:${v.tel.trim()}`,
        v.email.trim() && `EMAIL:${v.email.trim()}`,
        v.site.trim() && `URL:${v.site.trim()}`,
        'END:VCARD'].filter(Boolean).join('\n')
    }
  };

  /* ---------- State & elements ---------- */
  const state = { type: 'url', data: '', logo: null, qr: null };
  const el = {
    tabs: $('#tabs'), fields: $('#fields'), form: $('#qrForm'), box: $('#qrBox'), empty: $('#empty'),
    fg: $('#fgColor'), fgHex: $('#fgHex'), bg: $('#bgColor'), bgHex: $('#bgHex'),
    size: $('#size'), dot: $('#dotStyle'), eye: $('#eyeStyle'), logo: $('#logo'), logoClear: $('#logoClear'),
    warn: $('#warn'), formErr: $('#formErr'), toast: $('#toast'),
    dlPng: $('#dlPng'), dlSvg: $('#dlSvg'), copy: $('#copyBtn')
  };

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, kind = '') {
    el.toast.textContent = msg;
    el.toast.className = `toast show ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
  }

  /* ---------- Tabs & dynamic fields ---------- */
  function renderTabs() {
    el.tabs.innerHTML = Object.entries(TYPES).map(([k, t]) =>
      `<button type="button" class="tab" role="tab" data-type="${k}" aria-selected="${k === state.type}">${t.icon} ${t.name}</button>`).join('');
  }

  function renderFields() {
    el.fields.innerHTML = TYPES[state.type].fields.map(f => {
      const id = 'f_' + f.id;
      let ctl;
      if (f.type === 'textarea') ctl = `<textarea id="${id}" name="${f.id}" rows="${f.rows || 3}" placeholder="${f.ph}"></textarea>`;
      else if (f.type === 'select') ctl = `<select id="${id}" name="${f.id}">${f.opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>`;
      else if (f.type === 'checkbox') return `<div class="field check full"><input type="checkbox" id="${id}" name="${f.id}"><label for="${id}">${f.label}</label></div>`;
      else ctl = `<input type="${f.type}" id="${id}" name="${f.id}" placeholder="${f.ph}" autocomplete="off">`;
      return `<div class="field${f.full ? ' full' : ''}" data-field="${f.id}"><label for="${id}">${f.label}</label>${ctl}<small class="err" id="err_${f.id}"></small></div>`;
    }).join('');
    // Hide the Wi-Fi password field when security is "None"
    const enc = $('#f_enc');
    if (enc) enc.addEventListener('change', () => { $('[data-field="pass"]').hidden = enc.value === 'nopass'; });
  }

  /** Read all field values into an object */
  function getValues() {
    const v = {};
    TYPES[state.type].fields.forEach(f => {
      const c = $('#f_' + f.id);
      v[f.id] = f.type === 'checkbox' ? String(c.checked) : c.value;
    });
    return v;
  }

  /** Show/clear validation errors under fields */
  function showErrors(errs) {
    TYPES[state.type].fields.forEach(f => {
      const wrap = $(`[data-field="${f.id}"]`); if (!wrap) return;
      const msg = errs[f.id] || '';
      $('.err', wrap).textContent = msg;
      wrap.classList.toggle('invalid', !!msg);
    });
  }

  /* ---------- QR rendering ---------- */
  function qrOptions() {
    const size = +el.size.value;
    return {
      width: size, height: size, margin: 12, data: state.data || ' ', image: state.logo || undefined,
      qrOptions: { errorCorrectionLevel: 'H' },            // high correction so a logo doesn't break scanning
      dotsOptions: { color: el.fg.value, type: el.dot.value },
      cornersSquareOptions: { color: el.fg.value, type: el.eye.value },
      cornersDotOptions: { color: el.fg.value, type: el.eye.value === 'extra-rounded' ? 'dot' : el.eye.value },
      backgroundOptions: { color: el.bg.value },
      imageOptions: { crossOrigin: 'anonymous', margin: 6, imageSize: 0.28, hideBackgroundDots: true }
    };
  }

  function render() {
    if (!state.data) return;
    if (!window.QRCodeStyling) { toast('QR library failed to load. Check your connection.', 'error'); return; }
    if (!state.qr) { state.qr = new QRCodeStyling(qrOptions()); state.qr.append(el.box); }
    else state.qr.update(qrOptions());
    el.box.hidden = false; el.empty.hidden = true;
    [el.dlPng, el.dlSvg, el.copy].forEach(b => (b.disabled = false));
    checkContrast();
  }

  /** Warn if foreground/background are too similar to scan reliably */
  function lum(hex) {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4));
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function checkContrast() {
    const [a, b] = [lum(el.fg.value), lum(el.bg.value)];
    const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    el.warn.textContent = ratio < 3 ? '⚠ Low contrast – this QR code may be hard to scan.'
      : a > b ? '⚠ Light-on-dark codes aren’t supported by every scanner.' : '';
  }

  /** Validate, build data, render. `silent` = live preview (no error messages) */
  function generate(silent) {
    const t = TYPES[state.type], v = getValues(), errs = t.validate(v);
    if (Object.keys(errs).length) {
      if (!silent) { showErrors(errs); el.formErr.textContent = 'Please fix the highlighted fields.'; $('.invalid input, .invalid textarea, .invalid select')?.focus(); }
      return false;
    }
    showErrors({}); el.formErr.textContent = '';
    const data = t.build(v);
    if (data.length > 2000) { if (!silent) el.formErr.textContent = 'Content is too long for a QR code.'; return false; }
    state.data = data; render();
    if (!silent) toast('QR code generated!', 'ok');
    return true;
  }

  /* ---------- Events ---------- */
  // Tab switching
  el.tabs.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b || b.dataset.type === state.type) return;
    state.type = b.dataset.type; state.data = '';
    renderTabs(); renderFields(); el.formErr.textContent = '';
    el.box.hidden = true; el.empty.hidden = false;
    [el.dlPng, el.dlSvg, el.copy].forEach(x => (x.disabled = true));
  });

  // Live preview while typing (debounced)
  let debounce;
  el.form.addEventListener('input', e => {
    if (el.fields.contains(e.target)) {
      const w = e.target.closest('.field');
      if (w) { w.classList.remove('invalid'); const m = $('.err', w); if (m) m.textContent = ''; }
      clearTimeout(debounce); debounce = setTimeout(() => generate(true), 250);
    }
  });
  el.form.addEventListener('change', e => { if (el.fields.contains(e.target)) generate(true); });
  el.form.addEventListener('submit', e => { e.preventDefault(); generate(false); });

  // Style controls update the QR instantly
  [el.size, el.dot, el.eye].forEach(c => c.addEventListener('change', () => { render(); checkContrast(); }));

  // Color pickers + hex inputs stay in sync
  function syncColor(picker, hexInput) {
    picker.addEventListener('input', () => { hexInput.value = picker.value.toUpperCase(); render(); checkContrast(); });
    hexInput.addEventListener('input', () => {
      let v = hexInput.value.trim(); if (v && v[0] !== '#') v = '#' + v;
      const ok = isHex(v); hexInput.style.borderColor = ok || !v ? '' : 'var(--err)';
      if (ok) { picker.value = v.toLowerCase(); render(); checkContrast(); }
    });
    hexInput.addEventListener('blur', () => { hexInput.value = picker.value.toUpperCase(); hexInput.style.borderColor = ''; });
  }
  syncColor(el.fg, el.fgHex); syncColor(el.bg, el.bgHex);

  // Logo upload
  el.logo.addEventListener('change', () => {
    const f = el.logo.files[0]; if (!f) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(f.type)) { toast('Please upload a PNG, JPG, SVG, or WebP image.', 'error'); el.logo.value = ''; return; }
    if (f.size > 2 * 1024 * 1024) { toast('Logo must be smaller than 2 MB.', 'error'); el.logo.value = ''; return; }
    const r = new FileReader();
    r.onload = () => { state.logo = r.result; el.logoClear.hidden = false; render(); toast('Logo added.', 'ok'); };
    r.onerror = () => toast('Could not read that image.', 'error');
    r.readAsDataURL(f);
  });
  el.logoClear.addEventListener('click', () => { state.logo = null; el.logo.value = ''; el.logoClear.hidden = true; render(); });

  // Downloads
  const fileName = () => `qrify-${state.type}`;
  function requireQR() { if (!state.qr || !state.data) { toast('Generate a QR code first.', 'error'); return false; } return true; }
  el.dlPng.addEventListener('click', () => requireQR() && state.qr.download({ name: fileName(), extension: 'png' }).then(() => toast('PNG downloaded.', 'ok')));
  el.dlSvg.addEventListener('click', () => requireQR() && state.qr.download({ name: fileName(), extension: 'svg' }).then(() => toast('SVG downloaded.', 'ok')));

  // Copy image to clipboard
  el.copy.addEventListener('click', async () => {
    if (!requireQR()) return;
    try {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('unsupported');
      const blob = await state.qr.getRawData('png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('QR code copied to clipboard.', 'ok');
    } catch { toast('Copy isn’t supported here. Use Download PNG instead.', 'error'); }
  });

  // Reset everything
  $('#resetBtn').addEventListener('click', () => {
    state.data = ''; state.logo = null; el.logo.value = ''; el.logoClear.hidden = true;
    el.fg.value = '#5b21b6'; el.fgHex.value = '#5B21B6'; el.bg.value = '#ffffff'; el.bgHex.value = '#FFFFFF';
    el.size.value = '300'; el.dot.value = 'rounded'; el.eye.value = 'extra-rounded';
    renderFields(); el.formErr.textContent = ''; el.warn.textContent = '';
    el.box.hidden = true; el.empty.hidden = false;
    [el.dlPng, el.dlSvg, el.copy].forEach(b => (b.disabled = true));
    toast('All fields reset.');
  });

  /* ---------- Navbar ---------- */
  const nav = $('#nav'), burger = $('#burger'), links = $('#navLinks');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), { passive: true });
  burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  links.addEventListener('click', e => { if (e.target.tagName === 'A') { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });

  /* ---------- Contact form (opens the visitor's email app) ---------- */
  $('#contactForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = { name: $('#cName'), email: $('#cEmail'), msg: $('#cMsg') };
    const errs = {
      name: !f.name.value.trim() && 'Enter your name.',
      email: !EMAIL_RE.test(f.email.value.trim()) && 'Enter a valid email address.',
      msg: f.msg.value.trim().length < 10 && 'Message must be at least 10 characters.'
    };
    Object.keys(f).forEach(k => {
      const w = f[k].closest('.field'); $('.err', w).textContent = errs[k] || ''; w.classList.toggle('invalid', !!errs[k]);
    });
    if (Object.values(errs).some(Boolean)) return;
    const body = `${f.msg.value.trim()}\n\n– ${f.name.value.trim()} (${f.email.value.trim()})`;
    location.href = `mailto:hello@qrify.app?subject=${encodeURIComponent('QRify contact from ' + f.name.value.trim())}&body=${encodeURIComponent(body)}`;
    e.target.reset(); toast('Opening your email app…', 'ok');
  });

  /* ---------- Footer dialogs ---------- */
  const INFO = {
    about: ['About Us', '<p>QRify is a free QR code generator built for speed and simplicity. Create, customize, and download codes without an account.</p><p>Everything runs in your browser, so it’s fast and private.</p>'],
    privacy: ['Privacy Policy', '<p>QRify doesn’t collect, store, or send the content of your QR codes. All generation happens locally in your browser.</p><p>Logos you upload are used only to draw your QR code and are never uploaded to a server.</p>']
  };
  const dlg = $('#infoDialog');
  $$('[data-info]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); const [t, b] = INFO[a.dataset.info];
    $('#infoTitle').textContent = t; $('#infoBody').innerHTML = b; dlg.showModal();
  }));
  $('#infoClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* ---------- Init ---------- */
  $('#year').textContent = new Date().getFullYear();
  renderTabs(); renderFields();
})();
