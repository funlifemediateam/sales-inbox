/* Sales inbox page. It holds no chat data itself: the Sales Inbox add-on in your Chrome hands it over. */
(function () {
  'use strict';
  const ORIGIN = location.origin;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const S = { view: null, addon: false, version: '', tab: 'p1', platform: '', editing: '', waiting: {}, checkMsg: '' };
  const CACHE = 'sales-inbox-view-v1';
  const PLATFORMS = ['Marketplace', 'WhatsApp', 'Instagram', 'Yoco'];
  const GROUPS = [
    ['Cape Town market place', 74000], ['Cape Town buy and sell', 52000], ['Cape Town Buy And Sell', 33000], ['Items for sale. Cape Town', 24000],
    ['Buy & Sell - Marketplace, Cape Town', 21000], ['Marketplace Cape Town - Buy & Sell, Swaps', 20000], ['CAPE TOWN BUY AND SELL', 18000],
  ];
  const PRIO = {
    1: ['Close to paying', 'Watch these first'], 2: ['Needs your reply', 'The ball is in your court'],
    3: ['Warm, waiting on them', 'Biggest value first'], 4: ['Cold', 'No reply after your messages'], 5: ['Leave for now', ''],
  };

  /* ---------- talking to the add-on ---------- */
  function cmd(msg) {
    return new Promise((res) => {
      const id = Math.random().toString(36).slice(2);
      S.waiting[id] = res;
      window.postMessage({ si: 'page', type: 'cmd', id, msg }, ORIGIN);
      setTimeout(() => { if (S.waiting[id]) { delete S.waiting[id]; res({ error: 'The add-on didn\'t answer. Reload the page.' }); } }, 20000);
    });
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== ORIGIN || !e.data || e.data.si !== 'addon') return;
    const d = e.data;
    if (d.type === 'hello') { const first = !S.addon; S.addon = true; S.version = d.version || ''; if (first && S.tab === 'more') loadIgnored(); render(); }
    if (d.type === 'view' && d.view && Array.isArray(d.view.rows)) { S.addon = true; S.view = d.view; try { localStorage.setItem(CACHE, JSON.stringify(d.view)); } catch (err) { /* private mode */ } render(); }
    if (d.type === 'reply' && S.waiting[d.id]) { S.waiting[d.id](d.result || {}); delete S.waiting[d.id]; }
  });

  /* ---------- formatting ---------- */
  const TZ = 'Africa/Johannesburg';
  const day = (d) => d.toLocaleDateString('en-ZA', { timeZone: TZ });
  const hm = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).replace(' ', '').toLowerCase();
  function short(iso, approx) {
    const d = new Date(iso); if (isNaN(d)) return '';
    const now = new Date();
    if (day(d) === day(now)) return approx ? 'Today' : hm(d);
    const y = new Date(now.getTime() - 864e5);
    if (day(d) === day(y)) return approx ? 'Yesterday' : 'Yesterday ' + hm(d);
    const ds = d.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
    return approx ? ds : ds + ', ' + hm(d);
  }
  function agoText(iso) {
    const d = new Date(iso); if (isNaN(d)) return 'never';
    const m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 2) return 'just now';
    if (m < 60) return m + ' min ago';
    if (m < 60 * 24 && day(d) === day(new Date())) return hm(d);
    return short(iso);
  }
  const rand = (n) => 'R' + (Number.isInteger(+n) ? (+n).toLocaleString('en-US') : (+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const pc = (p) => 'pc-' + String(p || '').toLowerCase().replace(/[^a-z]/g, '');
  const safeLink = (u) => (/^https:\/\//.test(u || '') ? u : '');

  /* ---------- rendering ---------- */
  function render() {
    const v = S.view;
    $('#setup').hidden = S.addon || !S.noAddon;
    const have = !!v;
    ['#tiles', '#tabs', '#foot'].forEach((s) => { $(s).hidden = !have; });
    $('#refresh').hidden = !S.addon;
    if (!have) { $('#lede').textContent = S.noAddon ? 'Waiting for the add-on.' : 'Loading…'; return; }
    const rows = v.rows;
    const p1 = rows.filter((r) => r.priority === 1);
    const reply = rows.filter((r) => r.priority === 2);
    const open = (v.payments || []).filter((p) => p.status === 'Unpaid' && p.state === 'Current');
    const hot = p1.reduce((s, r) => s + (+r.value || 0), 0);
    const unpaid = open.reduce((s, p) => s + (+p.amount || 0), 0);
    $('#nHot').textContent = rand(hot); $('#nReply').textContent = String(reply.length); $('#nOpen').textContent = rand(unpaid);
    const lede = $('#lede'); lede.replaceChildren();
    lede.append(el('b', '', rand(hot)), ' is close to being paid, ', el('b', '', String(reply.length)), ' chat' + (reply.length === 1 ? ' needs' : 's need') + ' your reply, and ', el('b', '', rand(unpaid)), ' is sitting in unpaid Yoco links.' + (S.addon ? '' : ' (Last saved copy: the add-on isn\'t connected in this browser.)'));
    sources(v);
    banner(v);
    $('#autoCheck').checked = !!(v.settings && v.settings.autoCheck);
    $('#checkNote').textContent = S.checkMsg;
    // tab counts
    for (const n of [1, 2, 3, 4, 5]) { const t = $('.ib-tabn[data-n="' + n + '"]'); t.textContent = String(rows.filter((r) => r.priority === n).length); }
    const pend = v.pending || [];
    $('#trayTab').hidden = !pend.length;
    $('.ib-tabn[data-n="tray"]').textContent = pend.length ? String(pend.length) : '';
    if (S.tab === 'tray' && !pend.length) S.tab = 'p1';
    $$('#tabs [role=tab]').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === S.tab ? 'true' : 'false'));
    $('#filter').hidden = !/^p\d$/.test(S.tab);
    const panels = $('#panels');
    const ae = document.activeElement;
    if (S.editing && panels.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return; // don't wipe a note you're typing
    panels.replaceChildren();
    if (/^p\d$/.test(S.tab)) panels.append(group(+S.tab.slice(1), rows, v));
    else if (S.tab === 'tray') panels.append(tray(pend));
    else if (S.tab === 'yoco') panels.append(yoco(v.payments || []));
    else if (S.tab === 'groups') panels.append(groups());
    else if (S.tab === 'more') panels.append(more(v));
  }

  function sources(v) {
    const box = $('#sources'); box.replaceChildren();
    const links = { Marketplace: 'https://www.facebook.com/marketplace/inbox/', WhatsApp: 'https://web.whatsapp.com/', Instagram: 'https://www.instagram.com/direct/inbox/', Yoco: 'https://app.yoco.com/payments/payment-links' };
    box.append(el('span', '', 'Last read:'));
    for (const p of PLATFORMS) {
      const at = (v.sources || {})[p];
      const stale = !at || Date.now() - new Date(at).getTime() > 2 * 3600e3;
      const s = el('span', stale ? 'stale' : '');
      s.append(p + ' ', el('b', '', at ? agoText(at) : 'not yet'));
      if (stale) { const a = el('a', '', 'open'); a.href = links[p]; a.target = '_blank'; a.rel = 'noopener'; s.append(' (', a, ')'); }
      box.append(s);
    }
  }

  function banner(v) {
    const b = $('#banner');
    const since = Date.now() - 24 * 3600e3;
    const paid = (v.events || []).filter((e) => e.type === 'paid' && new Date(e.at).getTime() > since);
    b.hidden = !paid.length; b.replaceChildren();
    for (const e of paid) { const p = el('div'); p.append(el('b', '', 'New payment. '), e.text.replace(/^Paid on Yoco: /, '') + ' (' + short(e.at) + ')'); b.append(p); }
  }

  function group(n, rows, v) {
    const g = el('div', 'ib-group g' + n);
    const head = el('div', 'ib-group-head');
    head.append(el('span', 'ib-rank', String(n)), el('h2', '', PRIO[n][0]));
    if (PRIO[n][1]) head.append(el('span', 'ib-group-note', PRIO[n][1]));
    g.append(head);
    const ul = el('ul', 'ib-list');
    const list = rows.filter((r) => r.priority === n && (!S.platform || r.platform === S.platform));
    if (!list.length) ul.append(el('li', 'ib-empty', S.platform ? 'Nothing from ' + S.platform + ' here.' : 'Nothing here right now.'));
    for (const r of list) ul.append(item(r));
    g.append(ul);
    if (n === 4 && v.older) g.append(el('p', 'ib-empty', v.older + ' chat' + (v.older === 1 ? '' : 's') + ' older than 14 days are hidden.'));
    return g;
  }

  function item(r) {
    const li = el('li', 'ib-item ' + pc(r.platform) + (r.theirTurn && r.priority <= 2 ? ' turn' : ''));
    li.id = 'chat-' + r.id;
    const r1 = el('div', 'ib-row1');
    r1.append(el('span', 'ib-chip', r.platform), el('span', 'ib-who', r.person));
    if (r.amount) r1.append(el('span', 'ib-amt', r.amount));
    r1.append(el('span', 'ib-status' + (r.noted ? ' note' : ''), r.status + (r.pinned ? ' · your note' : '')));
    r1.append(el('span', 'ib-time', short(r.when, r.whenApprox)));
    li.append(r1, el('div', 'ib-next', r.next));
    const why = [r.why, r.about].filter(Boolean).join(' · ');
    if (why) li.append(el('div', 'ib-why', why));
    if (r.oldNote) li.append(el('div', 'ib-why', 'Your earlier note: ' + r.oldNote));
    const msg = el('div', 'ib-msg');
    msg.append((r.lastFrom === 'me' ? 'You: ' : r.lastFrom === 'them' ? 'Them: ' : 'Last: '), el('q', '', r.lastMessage || '…'));
    if (r.unread) msg.append(' (unread)');
    li.append(msg);
    const act = el('div', 'ib-actions');
    const link = safeLink(r.link);
    if (link) { const a = el('a', '', 'Open chat'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; act.append(a); }
    act.append(btn('Note', () => { S.editing = S.editing === r.id ? '' : r.id; render(); }));
    act.append(btn(r.priority === 5 ? 'Back to inbox' : 'Leave', () => run({ cmd: 'leave', id: r.id, back: r.priority === 5 }), true));
    act.append(btn('Not a sale', () => run({ cmd: 'notSales', id: r.id }), true));
    li.append(act);
    if (S.editing === r.id) li.append(editor(r));
    return li;
  }

  function btn(text, fn, quiet) { const b = el('button', 'ib-link' + (quiet ? ' quiet' : ''), text); b.type = 'button'; b.addEventListener('click', fn); return b; }

  function editor(r) {
    const f = el('form', 'ib-edit');
    const field = (label, name, value, ph) => { const l = el('label', '', label); const i = el('input'); i.name = name; i.value = value || ''; if (ph) i.placeholder = ph; l.append(i); return l; };
    const pl = el('label', '', 'Priority');
    const sel = el('select'); sel.name = 'priority';
    [['auto', 'Automatic (rules)'], ['1', '1 Close to paying'], ['2', '2 Needs your reply'], ['3', '3 Warm, waiting'], ['4', '4 Cold'], ['5', '5 Leave for now']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; sel.append(o); });
    sel.value = r.pinned ? String(r.priority) : 'auto';
    pl.append(sel);
    const two = el('div', 'two'); two.append(field('Product or service', 'about', r.about), field('Amount', 'amount', r.amount, 'R165'));
    f.append(pl, two, field('Next step', 'next', r.pinned ? r.next : '', r.next), field('Note (why)', 'why', r.pinned ? r.why : '', r.why));
    const row = el('div', 'ib-actions');
    const save = el('button', 'ib-btn ib-btn-dark', 'Save'); save.type = 'submit';
    row.append(save, btn('Cancel', () => { S.editing = ''; render(); }, true), el('span', 'ib-note', 'Stays until they write again.'));
    f.append(row);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f).entries());
      const patch = { about: d.about, amount: d.amount };
      if (d.priority !== 'auto' || d.next || d.why) Object.assign(patch, { priority: d.priority, next: d.next, why: d.why, status: d.priority !== 'auto' ? PRIO[d.priority][0] : '' });
      else patch.priority = 'auto';
      S.editing = '';
      await run({ cmd: 'note', id: r.id, patch });
    });
    setTimeout(() => { const i = f.querySelector('input[name=next]'); if (i) i.focus(); }, 0);
    return f;
  }

  async function run(msg) {
    if (!S.addon) { alertNote('Connect the add-on first.'); return; }
    const r = await cmd(msg);
    if (r && r.error) alertNote(r.error);
  }
  function alertNote(t) { S.checkMsg = t; render(); setTimeout(() => { if (S.checkMsg === t) { S.checkMsg = ''; render(); } }, 8000); }

  function tray(pend) {
    const g = el('div', 'ib-group g2');
    const head = el('div', 'ib-group-head'); head.append(el('h2', '', 'New chats: sales or not?'), el('span', 'ib-group-note', 'Tell me once; it remembers.'));
    g.append(head);
    const ul = el('ul', 'ib-list');
    for (const p of pend) {
      const li = el('li', 'ib-item ' + pc(p.platform));
      const r1 = el('div', 'ib-row1'); r1.append(el('span', 'ib-chip', p.platform), el('span', 'ib-who', p.title), el('span', 'ib-time', short(p.when)));
      const msg = el('div', 'ib-msg'); msg.append(p.mine === true ? 'You: ' : p.mine === false ? 'Them: ' : '', el('q', '', p.preview || '…'));
      const act = el('div', 'ib-actions');
      const yes = el('button', 'ib-btn ib-btn-ok', 'Sales chat'); yes.type = 'button'; yes.addEventListener('click', () => run({ cmd: 'tray', key: p.key, sales: true }));
      const no = el('button', 'ib-btn', 'Not sales'); no.type = 'button'; no.addEventListener('click', () => run({ cmd: 'tray', key: p.key, sales: false }));
      act.append(yes, no);
      li.append(r1, msg, act); ul.append(li);
    }
    g.append(ul);
    return g;
  }

  function table(cols, rows, cls) {
    const wrap = el('div', 'ib-tablewrap'); const t = el('table', 'ib-table');
    const tr = el('tr'); cols.forEach(([h, num]) => tr.append(el('th', num ? 'num' : '', h)));
    const thead = el('thead'); thead.append(tr); t.append(thead);
    const tb = el('tbody'); rows.forEach((r) => tb.append(r)); t.append(tb); wrap.append(t);
    return wrap;
  }

  function yoco(pays) {
    const c = el('section', 'ib-card pc-yoco');
    const head = el('div', 'ib-card-head'); head.append(el('h2', '', 'Yoco payment links'), el('span', 'ib-note', 'Card links you\'ve sent'));
    c.append(head);
    const rows = pays.map((p) => {
      const tr = el('tr', p.status === 'Paid' ? 'is-paid' : p.state === 'Replaced' ? 'is-old' : '');
      tr.append(el('td', '', p.link_name), el('td', 'num', rand(p.amount)), el('td', '', p.status), el('td', '', p.state === 'Replaced' ? 'Replaced by a newer link' : p.state));
      const d = new Date(p.created + 'T12:00:00+02:00');
      tr.append(el('td', '', isNaN(d) ? p.created : d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', timeZone: TZ })));
      const td = el('td'); const u = safeLink(p.url); if (u) { const a = el('a', '', 'Link'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; td.append(a); } tr.append(td);
      return tr;
    });
    c.append(rows.length ? table([['Link'], ['Amount', 1], ['Status'], ['Note'], ['Made'], ['Open']], rows) : el('p', 'ib-empty', 'No links read yet. Open Yoco payment links once.'));
    return c;
  }

  function groups() {
    const c = el('section', 'ib-card pc-facebook');
    const head = el('div', 'ib-card-head'); head.append(el('h2', '', 'Facebook buy-and-sell groups'), el('span', 'ib-note', 'Joined from your personal profile'));
    c.append(head);
    c.append(table([['Group'], ['Members', 1], ['Can post']], GROUPS.map(([g, m]) => { const tr = el('tr'); tr.append(el('td', '', g), el('td', 'num', m.toLocaleString('en-US')), el('td', '', 'Yes')); return tr; })));
    return c;
  }

  function more(v) {
    const c = el('section', 'ib-card ib-more');
    c.append(el('h2', '', 'Backup and settings'));
    c.append(el('p', 'ib-note', 'Add-on ' + (S.version ? 'version ' + S.version : 'not connected') + '. Everything lives in this Chrome on your Mac.'));
    const row = el('div', 'ib-actions');
    const save = el('button', 'ib-btn', 'Save a backup file'); save.type = 'button';
    save.addEventListener('click', async () => {
      const r = await cmd({ cmd: 'export' });
      if (!r || !r.state) return alertNote((r && r.error) || 'Couldn\'t make the backup.');
      const blob = new Blob([JSON.stringify(r.state, null, 1)], { type: 'application/json' });
      const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'sales-inbox-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.append(a); a.click(); a.remove();
    });
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      try { const st = JSON.parse(await f.text()); const r = await cmd({ cmd: 'import', state: st }); alertNote(r && r.ok ? 'Backup restored.' : (r && r.error) || 'Couldn\'t restore that file.'); }
      catch (e) { alertNote('That file isn\'t a Sales inbox backup.'); }
      file.value = '';
    });
    const load = el('button', 'ib-btn', 'Restore a backup'); load.type = 'button'; load.addEventListener('click', () => file.click());
    row.append(save, load, file);
    c.append(row);
    c.append(el('h3', '', 'Chats marked "not sales"'));
    const box = el('div', 'ib-actions'); c.append(box);
    const keys = S.ignored;
    if (!keys) box.append(el('span', 'ib-note', 'Loading…'));
    else if (!keys.length) box.append(el('span', 'ib-note', 'None.'));
    for (const k of keys || []) {
      const [p, name] = k.split('|');
      const label = name.startsWith('num:') ? 'number ending ' + name.slice(4) : name;
      box.append(btn('Bring back ' + label + ' (' + p + ')', async () => { await run({ cmd: 'unignore', key: k }); loadIgnored(); }, true));
    }
    c.append(el('h3', '', 'How it decides'));
    [
      '1 Close to paying: a Yoco link for them is unpaid, or they paid in the last 5 days.',
      '2 Needs your reply: they sent the last message, or it\'s unread.',
      '3 Warm: you sent the last message less than 4 days ago.',
      '4 Cold: no answer for 4 days or more. 5 Leave: chats you moved there.',
      'A note you save (Note) wins until they send a new message. Chats older than 14 days drop off.',
      'Marketplace\'s list doesn\'t always show who sent the last message. Opening that chat in Chrome settles it.',
    ].forEach((t) => c.append(el('p', '', t)));
    return c;
  }

  /* ---------- controls ---------- */
  async function loadIgnored() { const r = await cmd({ cmd: 'ignored' }); S.ignored = (r && r.keys) || []; render(); }
  $$('#tabs [role=tab]').forEach((t) => t.addEventListener('click', () => { S.tab = t.dataset.tab; S.editing = ''; history.replaceState(null, '', '#' + S.tab); if (S.tab === 'more') loadIgnored(); render(); }));
  $$('#filter button').forEach((b) => b.addEventListener('click', () => {
    S.platform = b.dataset.platform || '';
    $$('#filter button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    render();
  }));
  $('#checkNow').addEventListener('click', async () => {
    $('#checkNow').disabled = true;
    const r = await cmd({ cmd: 'checkNow' });
    S.checkMsg = r && r.ok ? 'Checking: a minimised Chrome window opens your inboxes for about a minute, then closes.' : (r && r.error) || 'Couldn\'t start the check.';
    render();
    setTimeout(() => { $('#checkNow').disabled = false; S.checkMsg = ''; render(); }, 90000);
  });
  $('#autoCheck').addEventListener('change', (e) => run({ cmd: 'settings', patch: { autoCheck: e.target.checked } }));

  const h = (location.hash || '').slice(1);
  if (/^(p[1-5]|tray|yoco|groups|more)$/.test(h)) S.tab = h;
  try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && Array.isArray(c.rows)) S.view = c; } catch (e) { /* none */ }
  render();
  window.postMessage({ si: 'page', type: 'hello' }, ORIGIN);
  setTimeout(() => { if (!S.addon) { S.noAddon = true; render(); } }, 2500);
  setInterval(() => { if (S.view && document.visibilityState === 'visible' && !S.editing) render(); }, 60000);
})();
