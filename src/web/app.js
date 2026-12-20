// Life Compass dashboard. Reads the local plan through the dashboard server; all text is set with textContent.
(() => {
  let key = '', lastStamp = '', state = null;
  // The private key arrives in the link's # (never sent to the server); keep it for this tab only
  function takeKey(){
    const k = new URLSearchParams(location.hash.slice(1)).get('key');
    if (k){ key = k; try { sessionStorage.setItem('lc-key', k); } catch {} history.replaceState(null, '', location.pathname); return true; }
    if (!key){ try { key = sessionStorage.getItem('lc-key') || ''; } catch {} }
    return false;
  }
  takeKey();
  addEventListener('hashchange', () => { if (takeKey()){ lastStamp = ''; refresh(); } });
  const $ = id => document.getElementById(id);
  const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)){ if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); } for (const c of kids) if (c != null) n.append(c); return n; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // "After I brush my teeth" or "After lunch on Mondays" both read naturally
  const recipe = h => { const a = String(h.anchor || '').trim(); const lead = /^after\b/i.test(a) ? a.charAt(0).toUpperCase() + a.slice(1) : `After I ${a}`; return `${lead}, I will ${h.tiny}.`; };
  const COLORS = ['#8E5CF7', '#E5489B', '#0BA5B4'];
  const COLORS_DARK = ['#5E3BC2', '#B42F78', '#07818D'];

  async function api(path, body){
    const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-life-compass-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(r.status === 401 ? 'This page needs its private link. Open it again from your AI or with npm run ui.' : 'Something went wrong.');
    return r.json();
  }
  function toast(msg){ const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 2600); }

  /* ---------- Mountain: 6 stages, front layer masked to the near ground and big peak ---------- */
  const BAND = '0,0.665 1,0.665 1,1 0,1';
  const PEAKS = [null, '0.58,0.62 0.64,0.47 0.69,0.37 0.75,0.47 0.83,0.56 0.86,0.62', '0.52,0.63 0.62,0.34 0.70,0.16 0.78,0.33 0.90,0.50 0.94,0.63',
    '0.50,0.63 0.61,0.31 0.70,0.12 0.79,0.30 0.91,0.47 0.95,0.63', '0.50,0.63 0.61,0.31 0.70,0.12 0.79,0.30 0.91,0.47 0.95,0.63', '0.50,0.63 0.61,0.31 0.70,0.12 0.79,0.30 0.91,0.47 0.95,0.63'];
  const mask = i => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'><filter id='b' x='-.1' y='-.1' width='1.2' height='1.2'><feGaussianBlur stdDeviation='.006'/></filter><g filter='url(#b)'><polygon points='${BAND}'/>${PEAKS[i] ? `<polygon points='${PEAKS[i]}'/>` : ''}</g></svg>`)}")`;
  for (let i = 0; i < 6; i++){
    $('mtnBack').append(el('img', { src: `assets/mountain/s${i + 1}.png`, alt: '' }));
    const f = el('img', { src: `assets/mountain/s${i + 1}.png`, alt: '' });
    f.style.webkitMaskImage = f.style.maskImage = mask(i);
    $('mtnFront').append(f);
  }
  const setMountain = pct => { const idx = Math.min(5, Math.floor(pct / (100 / 6))); for (const m of [$('mtnBack'), $('mtnFront')]) [...m.children].forEach((img, i) => img.classList.toggle('on', i === idx)); };

  // Anchor values lead wherever values are listed
  const anchorsFirst = (vals = []) => [...vals.filter(v => v.anchor), ...vals.filter(v => !v.anchor)];

  /* ---------- Rings: one per goal ---------- */
  let hovering = null;
  function renderRings(plan, pctAll){
    const host = $('rings'); host.textContent = '';
    const goals = plan.goals.filter(g => g.status !== 'dropped').slice(0, 3);
    const W = 14, gap = 5;
    host.append(svg('path', { id: 'arc', d: 'M 100 100 m -110 0 a 110 110 0 1 1 220 0 a 110 110 0 1 1 -220 0', fill: 'none' }));
    const values = anchorsFirst(plan.person.values).slice(0, 4).map(v => v.name);
    values.forEach((name, i, a) => { const t = svg('text', { class: 'ring-label', 'text-anchor': 'middle' }); const tp = svg('textPath', { href: '#arc', startOffset: (a.length === 1 ? 25 : 7 + i * (36 / (a.length - 1))) + '%' }); tp.textContent = name; t.append(tp); host.append(t); });
    goals.forEach((g, i) => {
      const r = 100 - W / 2 - 4 - i * (W + gap), C = 2 * Math.PI * r;
      const ms = g.milestones || [], f = ms.length ? ms.filter(m => m.done).length / ms.length : 0;
      const grad = svg('linearGradient', { id: 'g' + i, x1: 0, y1: 0, x2: 1, y2: 1 });
      grad.append(svg('stop', { offset: 0, 'stop-color': COLORS[i] + '99' }), svg('stop', { offset: 1, 'stop-color': COLORS_DARK[i] }));
      host.append(grad);
      host.append(svg('circle', { cx: 100, cy: 100, r, fill: 'none', stroke: 'rgb(250 248 253 / .92)', 'stroke-width': W + 1 }));
      const trk = svg('circle', { cx: 100, cy: 100, r, fill: 'none', stroke: COLORS[i], 'stroke-opacity': .18, 'stroke-width': W, 'data-goal': g.id, 'pointer-events': 'stroke' });
      const prog = svg('circle', { class: 'prog', cx: 100, cy: 100, r, fill: 'none', stroke: `url(#g${i})`, 'stroke-width': W, 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - f), transform: 'rotate(-90 100 100)', 'data-goal': g.id, 'pointer-events': 'stroke' });
      host.append(trk, prog);
    });
    // Hover a ring: show that goal in the centre
    host.onpointerover = e => { const t = e.target.closest('[data-goal]'); if (!t) return; const g = plan.goals.find(x => x.id === t.dataset.goal); const ms = g.milestones || [];
      hovering = g.id; host.classList.add('focus'); host.querySelectorAll('[data-goal]').forEach(c => c.classList.toggle('hot', c.dataset.goal === g.id));
      $('pct').textContent = (ms.length ? Math.round(100 * ms.filter(m => m.done).length / ms.length) : 0) + '%'; $('cap').textContent = g.statement; };
    host.onpointerleave = () => { hovering = null; host.classList.remove('focus'); host.querySelectorAll('.hot').forEach(c => c.classList.remove('hot')); $('pct').textContent = pctAll + '%'; $('cap').textContent = 'of milestones done'; };
  }

  /* ---------- Confetti in the gradient's colours ---------- */
  const CONFETTI = ['#8E5CF7', '#A458E8', '#BE50CB', '#E5489B', '#C9B4FF', '#F6A9CF', '#FFD25A', '#3CCFB4'];
  function confetti(from){
    if (reduce()) return;
    const cv = el('canvas', { class: 'confetti' }); document.body.append(cv);
    const ctx = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    const r = from.getBoundingClientRect(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const parts = Array.from({ length: 110 }, (_, i) => { const a = -Math.PI / 2 + (Math.random() * 2 - 1) * 1.4, sp = 350 + Math.random() * 550; return { x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, vr: (Math.random() - .5) * 12, w: i % 5 ? 6 + Math.random() * 5 : 3, h: i % 5 ? 4 + Math.random() * 3 : 12 + Math.random() * 8, c: CONFETTI[i % CONFETTI.length], wob: Math.random() * 6, life: 1900 + Math.random() * 800 }; });
    const t0 = performance.now(); let last = t0;
    (function frame(t){ const dt = Math.min(.033, (t - last) / 1000); last = t; const e = t - t0; ctx.clearRect(0, 0, W, H); let alive = false;
      for (const p of parts){ if (e > p.life) continue; alive = true; p.vy += 900 * dt; p.vx *= Math.pow(.12, dt); p.vy *= Math.pow(.35, dt); p.wob += 9 * dt; p.x += (p.vx + Math.sin(p.wob) * 40) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        ctx.save(); ctx.globalAlpha = Math.min(1, (p.life - e) / 400); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.wob)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      if (alive) requestAnimationFrame(frame); else cv.remove(); })(t0);
  }

  /* ---------- Guided flows (guide.js) ---------- */
  const go = (name, arg) => window.LCGuide && window.LCGuide[name](arg);
  const NEXT_BY_PHASE = { reflect: ['Continue reflecting', 'reflect'], choose: ['Choose your first goal', 'goal'], plan: ['Add a tiny habit', 'habit'] };
  const DUE_FLOW = { 'weekly review': 'weekly', 'monthly habit-strength check': 'monthly', 'quarterly review': 'quarterly', 'lapse replan': 'lapse' };
  // The + menu
  const MENU = [['Weekly review', 'weekly'], ['Habit check', 'monthly'], ['Quarterly review', 'quarterly'], ['New goal', 'goal'], ['New habit', 'habit'], ['Reflect again', 'reflect', { fromStart: true }]];
  const menuBtn = $('menuBtn'), menu = $('menu');
  for (const [label, flow, arg] of MENU){ const b = el('button', { type: 'button', role: 'menuitem', text: label }); b.addEventListener('click', () => { closeMenu(); go(flow, arg); }); menu.append(b); }
  function closeMenu(){ menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', e => { e.stopPropagation(); closeAv(); const open = menu.hidden; menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('button').focus(); });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
  menu.addEventListener('keydown', e => { if (e.key === 'Escape'){ closeMenu(); menuBtn.focus(); } });
  // Avatar menu: change or remove the photo
  const avBtn = $('avatar'), avMenu = $('avMenu'), photoIn = $('photoIn');
  const avItem = (label, fn, attrs = {}) => { const b = el('button', { type: 'button', role: 'menuitem', text: label, ...attrs }); b.addEventListener('click', () => { closeAv(); fn(); }); avMenu.append(b); };
  function closeAv(){ avMenu.hidden = true; avBtn.setAttribute('aria-expanded', 'false'); }
  avItem('Change photo', () => photoIn.click());
  avItem('Remove photo', async () => { try { await api('photo', { dataUrl: null }); lastStamp = ''; refresh(); } catch (e) { toast(e.message); } }, { 'data-remove': '' });
  avBtn.addEventListener('click', e => { e.stopPropagation(); closeMenu(); const open = avMenu.hidden; avMenu.hidden = !open; avBtn.setAttribute('aria-expanded', String(open)); if (open) avMenu.querySelector('button:not([hidden])').focus(); });
  document.addEventListener('click', e => { if (!avMenu.hidden && !avMenu.contains(e.target)) closeAv(); });
  avMenu.addEventListener('keydown', e => { if (e.key === 'Escape'){ closeAv(); avBtn.focus(); } });
  // Resize to a 192px square (centre crop) so the plan file stays small
  photoIn.addEventListener('change', async () => {
    const f = photoIn.files[0]; photoIn.value = ''; if (!f) return;
    try {
      const bmp = await createImageBitmap(f); const side = Math.min(bmp.width, bmp.height), S = 192;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      cv.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
      await api('photo', { dataUrl: cv.toDataURL('image/jpeg', 0.86) }); lastStamp = ''; refresh();
    } catch { toast('That image could not be used. Try a JPG or PNG.'); }
  });

  $('startBtn').addEventListener('click', () => go(state?.status.phase === 'reflect' ? 'reflect' : state?.status.phase === 'choose' ? 'goal' : 'habit'));

  /* ---------- "⋯" menus: edit or delete a habit or step from anywhere ---------- */
  let openPop = null;
  function closePop(){ if (openPop){ openPop.menu.remove(); openPop.btn.setAttribute('aria-expanded', 'false'); openPop = null; } }
  function moreBtn(label, items){
    const b = el('button', { type: 'button', class: 'more', 'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, el('span', { 'aria-hidden': 'true', text: '⋯' }));
    b.addEventListener('click', e => {
      e.stopPropagation(); const was = openPop && openPop.btn === b; closePop(); closeMenu(); if (was) return;
      const menu = el('div', { class: 'menu pop', role: 'menu' });
      for (const [text, fn, cls] of items){ const it = el('button', { type: 'button', role: 'menuitem', text, class: cls || '' }); it.addEventListener('click', () => { closePop(); fn(); }); menu.append(it); }
      document.body.append(menu);
      const r = b.getBoundingClientRect(), w = menu.offsetWidth;
      menu.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w)) + 'px';
      menu.style.top = (r.bottom + scrollY + 6) + 'px';
      b.setAttribute('aria-expanded', 'true'); openPop = { menu, btn: b }; menu.querySelector('button').focus({ preventScroll: true });
      menu.addEventListener('keydown', ev => { if (ev.key === 'Escape'){ closePop(); b.focus(); } });
    });
    return b;
  }
  document.addEventListener('click', e => { if (openPop && !openPop.menu.contains(e.target)) closePop(); });
  addEventListener('scroll', closePop, { passive: true });

  /* ---------- Render ---------- */
  const DUE_LABEL = { 'weekly review': 'Weekly review', 'monthly habit-strength check': 'Habit check', 'quarterly review': 'Quarterly review', 'decision': 'Decision', 'lapse replan': 'Restart a habit' };
  function render(s){
    state = s; const { plan, status, habits, today } = s;
    const name = plan.person.name;
    const av = $('avatar'); av.textContent = '';
    if (plan.person.photo){ av.append(el('img', { src: plan.person.photo, alt: '' })); av.classList.add('has-photo'); }
    else { av.classList.remove('has-photo'); if (name) av.textContent = name.slice(0, 1).toUpperCase(); else { const s = svg('svg', { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'aria-hidden': 'true' }); s.append(svg('circle', { cx: 12, cy: 8, r: 4 }), svg('path', { d: 'M4.5 20c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5' })); av.append(s); } }
    $('avMenu').querySelector('[data-remove]').hidden = !plan.person.photo;
    $('hello').textContent = name ? `${name}'s Compass` : 'Your Life Compass';
    $('sub').textContent = new Date(today + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (plan.goals.length ? ` · ${(n => n + (n === 1 ? ' goal' : ' goals'))(plan.goals.filter(g => g.status !== 'dropped').length)}` : '');
    const hasPlan = plan.goals.length > 0;
    $('empty').hidden = hasPlan; $('grid').hidden = !hasPlan;
    // Chips: phase + anything due
    const chips = $('chips'); chips.textContent = '';
    if (status.phase !== 'act') chips.append(el('span', { class: 'chip', text: status.phaseTitle }));
    for (const d of (status.due || []).slice(0, 2)) chips.append(el('span', { class: 'chip hot', text: DUE_LABEL[d.type] || d.type }));
    menuBtn.hidden = !hasPlan && status.phase === 'reflect' && !plan.person.name;
    if (!hasPlan){
      const started = status.phase !== 'reflect' || !!plan.person.name;
      $('emptyTitle').textContent = status.phase === 'choose' ? 'Ready for your first goal' : started ? 'Pick up where you left off' : 'Your Compass is waiting';
      $('emptyText').textContent = status.phase === 'choose' ? 'Your reflection is saved. Next, choose 1 to 3 goals tied to your values.' : 'Answer a few questions about your life. As you go, your plan appears here.';
      $('startBtn').textContent = status.phase === 'choose' ? 'Choose a goal' : started ? 'Continue' : 'Start reflecting';
      return;
    }

    const all = plan.goals.flatMap(g => g.milestones || []), done = all.filter(m => m.done).length;
    const pct = all.length ? Math.round(100 * done / all.length) : 0;
    if (!hovering){ $('pct').textContent = pct + '%'; $('cap').textContent = 'of milestones done'; }
    renderRings(plan, pct); setMountain(pct);

    // Next step: first open milestone in the earliest quarter
    const nextM = plan.goals.flatMap(g => (g.milestones || []).map(m => ({ ...m, goal: g }))).filter(m => !m.done).sort((a, b) => a.quarter - b.quarter)[0];
    const next = $('next'); next.textContent = '';
    const nb = NEXT_BY_PHASE[status.phase];
    // Next step card: finish setup first, then the earliest open milestone with a way to tick it
    $('nextMeta').textContent = '';
    if (nb && status.phase !== 'choose'){
      $('nextTitle').textContent = status.phaseTitle;
      const b = el('button', { type: 'button', class: 'btn next-btn', text: nb[0] }); b.addEventListener('click', () => go(nb[1]));
      next.append(b);
    } else if (nextM){
      $('nextTitle').textContent = 'Next step';
      $('nextMeta').textContent = `Q${nextM.quarter} · ${nextM.goal.area.charAt(0).toUpperCase() + nextM.goal.area.slice(1)}`;
      const b = el('button', { type: 'button', class: 'btn2 small' }, el('span', { text: 'Mark done' }));
      b.addEventListener('click', async () => { try { await api('milestone', { milestoneId: nextM.id, done: true }); confetti(b); refresh(); } catch (e) { toast(e.message); } });
      next.append(el('p', { text: nextM.text }), el('div', { class: 'next-actions' }, b,
        moreBtn('More for this step', [['Edit step', () => go('editMilestone', nextM)], ['Delete step', () => window.LCGuide.confirmDelete('milestone', nextM), 'danger']])));
    }
    $('nextCard').hidden = !next.childElementCount;

    // Habits
    const tiles = $('tiles'); tiles.textContent = '';
    $('weekMeta').textContent = habits.length ? `${habits.filter(h => h.donePeriod).length} of ${habits.length} done` : '';
    if (!habits.length){ const b = el('button', { type: 'button', class: 'btn2 small' }, el('span', { text: 'Add a tiny habit' })); b.addEventListener('click', () => go('habit')); tiles.append(el('div', { class: 'empty-row' }, el('p', { class: 'empty-line', text: 'No habits yet.' }), b)); }
    for (const h of habits){
      const t = el('button', { class: 'tile' + (h.donePeriod ? ' done' : ''), type: 'button', 'aria-pressed': String(h.donePeriod) },
        el('b', { text: h.behaviour }), el('span', { text: recipe(h) }),
        el('span', { class: 't-foot' }, el('span', { text: `${h.rhythm} · ${h.weekStreak} week${h.weekStreak === 1 ? '' : 's'}` }), el('span', { class: 'check', text: h.donePeriod ? '✓' : '' })));
      t.addEventListener('click', async () => {
        if (h.donePeriod) return toast({ daily: 'Already done today. Nice.', weekly: 'Already done this week. Nice.', fortnightly: 'Already done this fortnight. Nice.', monthly: 'Already done this month. Nice.' }[h.rhythm] || 'Already done. Nice.');
        try { await api('log', { habitId: h.id, version: 'full' }); confetti(t); refresh(); } catch (e) { toast(e.message); }
      });
      const hm = { ...h, goalId: h.goalId };
      tiles.append(el('div', { class: 'tile-wrap' }, t, moreBtn('More for ' + h.behaviour, [['Edit habit', () => go('editHabit', hm)], ['Delete habit', () => window.LCGuide.confirmDelete('habit', hm), 'danger']])));
    }

    // Due
    const due = $('due'); due.textContent = '';
    const items = [...(status.due || [])];
    for (const d of plan.decisions || []) if (!d.decided && !items.some(x => x.type === 'decision' && x.date === d.date)) items.push({ type: 'decision', why: new Date(d.date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), question: d.question });
    if (!items.length) due.append(el('li', {}, el('b', { text: 'All clear' }), el('span', { text: 'Nothing due right now' })));
    for (const d of items.slice(0, 6)){
      const label = d.type === 'decision' ? d.question : (DUE_LABEL[d.type] || d.type) + (d.habit ? `: ${d.habit}` : '');
      const flow = DUE_FLOW[d.type];
      const inner = [el('b', { text: label }), el('span', { text: d.why || (flow ? 'Start' : '') })];
      if (flow){ const b = el('button', { type: 'button', class: 'due-btn' }, ...inner); b.addEventListener('click', () => go(flow, d)); due.append(el('li', {}, b)); }
      else due.append(el('li', {}, ...inner));
    }

    // Goals
    const goals = $('goals'); goals.textContent = '';
    $('goalsMeta').textContent = `${done} of ${all.length} milestones`;
    plan.goals.filter(g => g.status !== 'dropped').forEach((g, i) => {
      const ms = g.milestones || [], gd = ms.filter(m => m.done).length;
      const bar = el('div', { class: 'bar' }, el('i')); bar.firstChild.style.transform = `scaleX(${ms.length ? gd / ms.length : 0})`;
      const dot = el('span', { class: 'goal-dot' }); dot.style.background = COLORS[i % 3];
      const list = el('ul', { class: 'ms' });
      for (const m of [...ms].sort((a, b) => a.quarter - b.quarter)){
        const cb = el('input', { type: 'checkbox', 'aria-label': m.text }); cb.checked = m.done;
        cb.addEventListener('change', async () => { try { await api('milestone', { milestoneId: m.id, done: cb.checked }); if (cb.checked) confetti(cb); refresh(); } catch (e) { toast(e.message); cb.checked = !cb.checked; } });
        list.append(el('li', {}, el('label', {}, cb, el('span', { class: m.done ? 'done-t' : '' }, el('em', { text: 'Q' + m.quarter }), document.createTextNode(m.text))),
          moreBtn('More for ' + m.text, [['Edit step', () => go('editMilestone', m)], ['Delete step', () => window.LCGuide.confirmDelete('milestone', m), 'danger']])));
      }
      const addStep = el('button', { type: 'button', class: 'link add-step', text: '+ Add step' }); addStep.addEventListener('click', () => go('addMilestone', g));
      goals.append(el('div', { class: 'goal' }, el('div', { class: 'goal-top' }, dot, el('span', { class: 'goal-area', text: `${g.area.charAt(0).toUpperCase() + g.area.slice(1)} · ${g.value}` })),
        el('h3', { text: g.statement }), g.identity ? el('p', { class: 'identity', text: `"${g.identity}"` }) : null, bar, list, addStep));
    });

    // Values (anchors first) and non-negotiables
    const vals = anchorsFirst(plan.person.values), nn = plan.person.nonNegotiables || [];
    const nAnch = vals.filter(v => v.anchor).length;
    $('valuesCard').hidden = !vals.length && !nn.length;
    $('valuesMeta').textContent = vals.length ? `${vals.length} value${vals.length === 1 ? '' : 's'}${nAnch ? ` · ${nAnch} anchor${nAnch === 1 ? '' : 's'}` : ''}` : '';
    const vl = $('vals'); vl.textContent = ''; vl.hidden = !vals.length;
    for (const v of vals) vl.append(el('li', { class: v.anchor ? 'anchor' : '' }, el('b', {}, document.createTextNode(v.name), v.anchor ? el('span', { class: 'badge', text: 'Anchor' }) : null), v.meaning ? el('span', { text: v.meaning }) : null));
    $('nnBox').hidden = !nn.length;
    const nl = $('nnList'); nl.textContent = '';
    for (const t of nn) nl.append(el('li', { text: t }));

    // Wins
    const wins = $('wins'); wins.textContent = '';
    $('winsMeta').textContent = plan.wins.length ? `${plan.wins.length} logged` : '';
    for (const w of [...plan.wins].reverse().slice(0, 8)) wins.append(el('li', {}, el('span', { text: w.text }), el('small', { text: new Date(w.date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) })));
  }

  // Add stays disabled until there's something to add
  $('winText').addEventListener('input', () => { $('winAdd').disabled = !$('winText').value.trim(); });
  $('winForm').addEventListener('submit', async e => {
    e.preventDefault(); const input = $('winText'), text = input.value.trim(); if (!text) return;
    try { await api('win', { text }); input.value = ''; $('winAdd').disabled = true; confetti(e.submitter || input); refresh(); } catch (err) { toast(err.message); }
  });

  // Live: re-read every few seconds so changes made through the AI show up
  async function refresh(){
    try { const s = await api('state'); const stamp = s.plan.updatedAt + s.today; if (stamp !== lastStamp){ lastStamp = stamp; render(s); } }
    catch (e) { lastStamp = ''; $('grid').hidden = true; $('empty').hidden = false; $('emptyText').textContent = e.message; $('startBtn').hidden = true; }
  }
  window.LC = { api, toast, confetti, refresh: () => { lastStamp = ''; return refresh(); }, getState: () => state };
  refresh(); setInterval(() => { if (!document.hidden) refresh(); }, 4000);
})();
