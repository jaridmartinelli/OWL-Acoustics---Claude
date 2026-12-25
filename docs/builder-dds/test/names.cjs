// What a screen reader is told, taken from the browser's own accessibility tree at every step of a walk through each design:
// every control has a name, no two controls on one screen sound the same, every step is announced, and a sheet takes the focus.
// This is not TalkBack on a phone.   node test/names.cjs [page name part] [-v]
const { open, chromium } = require('./hand.cjs'); const only = (process.argv[2] || '').replace(/^-.*/, ''), talk = process.argv.includes('-v');
const walks = {
  'draw-your-room': ['#boxed', '.pill.guess', '[data-key="4"]', '[data-key="set"]', '[data-key="set"]', '[data-tool="door"]', '[data-do="ok"]', '[data-tool="window"]', '[data-do="ok"]', '[data-do="shape"]', '#done', '[data-s="close"]', '#more'],
  'face-each-wall': ['.num.on', '[data-key="x"]', '.ask button', '[data-tool="door"]', '[data-do="ok"]', '[data-do="notflat"]', '[data-do="back"]', '#done', '[data-do="unfinish"]', '#more'],
  'one-thumb': ['.ar[data-dir="0"]', '#nums .on', '[data-key="x"]', '.ar[data-dir="1"]', '#mid', '#mid', '#mid', '[data-d="door"]', '#mid', '[data-d="flip"]', '.ar[data-dir="3"]', '[data-d="nook"]', '#more', '[data-s="close"]', '#mid', '#mid'],
  'from-the-doorway': ['#map', '[data-extra="later"]', '#main', '[data-s="sizes"]', '#main', '#main', '#main', '[data-thing="window"]', '#main', '#main', '[data-thing="more"]', '#main', '#main', '#main', '[data-thing="door"]', '[data-extra="flip"]', '#more', '[data-s="close"]'] };
const ROLES = new Set(['button', 'link', 'textbox', 'slider', 'spinbutton', 'checkbox', 'radio', 'switch', 'combobox', 'listbox', 'option', 'menuitem', 'tab']);
(async () => {
  const browser = await chromium.launch(); let bad = 0;
  const lines = await Promise.all(Object.entries(walks).filter(([p]) => p.includes(only)).map(async ([page, steps]) => {
    const h = await open(page, [411, 850], { browser, calm: 1 }), out = [], say = [], cdp = await h.ctx.newCDPSession(h.p); await cdp.send('Accessibility.enable');
    await h.ev(() => { window.heard = []; const at = e => e && e.closest && e.closest('[aria-live],[role=status],[role=alert]'); new MutationObserver(l => { const s = new Set(l.map(m => at(m.target.nodeType === 3 ? m.target.parentElement : m.target)).filter(Boolean)); for (const e of s) if (e.textContent.trim()) heard.push(e.textContent.trim().replace(/\s+/g, ' ')); }).observe(document.body, { childList: true, characterData: true, subtree: true }); });
    let most = 0; for (const s of ['', ...steps]) {
      if (s) { await h.ev(() => { heard.length = 0; }); await h.p.locator(s).first().focus().catch(() => 0); await h.tap(s); await h.wait(260); }
      const { nodes } = await cdp.send('Accessibility.getFullAXTree'), ctl = nodes.filter(n => !n.ignored && n.role && ROLES.has(n.role.value)).map(n => ({ role: n.role.value, name: (n.name && n.name.value || '').replace(/\s+/g, ' ').trim(), value: n.value && String(n.value.value), off: (n.properties || []).some(p => p.name === 'disabled' && p.value.value) }));
      most = Math.max(most, ctl.length); const twice = new Map(); for (const c of ctl) { if (!c.name) out.push(`after "${s}": a ${c.role} without a name`); const k = c.role + ' ' + c.name; twice.set(k, (twice.get(k) || 0) + 1); } for (const [k, n] of twice) if (n > 1 && k.trim()) out.push(`after "${s}": ${n} controls sound the same: ${k}`);
      const { heard, focus, sheet } = await h.ev(() => ({ heard: [...heard], focus: document.activeElement === document.body ? 'nowhere' : (document.activeElement.getAttribute('aria-label') || document.activeElement.innerText || document.activeElement.tagName).slice(0, 40), sheet: !!document.querySelector('[role=dialog]') && document.querySelector('[role=dialog]').getBoundingClientRect().width > 0 && !document.querySelector('[role=dialog]').contains(document.activeElement) }));
      if (s && !heard.length) out.push(`after "${s}": nothing is announced`); if (sheet) out.push(`after "${s}": the sheet is open, the focus is outside: ${focus}`); if (s && focus === 'nowhere') out.push(`after "${s}": the focus is lost`);
      if (talk) say.push(`  ${s || 'start'}  | heard: ${heard.join(' / ') || '-'} | focus: ${focus}\n      ${ctl.map(c => `${c.name}${c.value ? '=' + c.value : ''}${c.role === 'button' ? '' : ' (' + c.role + ')'}${c.off ? ' [off]' : ''}`).join(' | ')}`);
    } bad += out.length; await h.ctx.close(); return `${page}: ${steps.length + 1} screens, at most ${most} controls, ${out.length} problems\n${[...new Set(out)].map(o => '   ' + o).join('\n')}${say.length ? '\n' + say.join('\n') : ''}`; }));
  await browser.close(); console.log(lines.join('\n')); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
