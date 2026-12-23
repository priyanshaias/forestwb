(function () {
  const R = window.Roster, $ = id => document.getElementById(id);
  const TAG = { EC: 'EC', PWBD: 'PwBD', XC: 'ExS', XD: 'ExS', MSP: 'MSP' };
  const S = { kind: 'appointment', group: 'C', last: 0, count: 10, sel: 1, only: null };
  const ORDER = ['UR', 'SC', 'ST', 'OBC', 'EWS'];
  const size = () => R.ROSTERS[S.kind].size;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v) || 0));
  const vac = n => n + (n === 1 ? ' vacancy' : ' vacancies');

  function detail(res) {
    const p = R.ROSTERS[S.kind].points[S.sel - 1], sp = S.kind === 'appointment' ? R.specialFor(p, S.group) : null;
    const row = res.rows.find(r => r.n === p.n), dl = [];
    let next = p.n, k = 0;
    do { next = next % size() + 1; k++; } while (R.ROSTERS[S.kind].points[next - 1].comm !== p.comm);
    if (p.comm === 'UR') dl.push(['Who can fill it', sp ? 'An unreserved candidate who is a ' + R.SPECIAL[sp] + '.' : S.kind === 'promotion' ? 'The next suitable employee, of any community.' : 'Anyone on merit, of any community.']);
    else dl.push(['Who can fill it', p.comm + (S.kind === 'promotion' ? ' employee within the zone of consideration.' : sp ? ' candidate who is a ' + R.SPECIAL[sp] + '.' : ' candidate.')]);
    if (sp) { const f = R.specialFallback(p.comm, sp); dl.push(['If no such ' + (sp === 'EC' ? 'Exempted Category' : 'special') + ' candidate', f.ok ? 'Take another ' + p.comm + ' candidate (' + f.why.toLowerCase() + ').' : 'The 2026 notification does not say. Check the separate rules first.']); }
    if (p.special && !sp && S.kind === 'appointment') dl.push(['Not for this group', 'The ' + R.SPECIAL[p.special] + ' claim applies to Group ' + [...R.GROUPS[p.special]].join(', ') + ' posts, so here it is a plain ' + p.comm + ' point.']);
    if (p.comm === 'SC' || p.comm === 'ST') dl.push(['If nobody qualifies', S.kind === 'promotion' ? 'Try exchange between SC and ST. Otherwise carry it to the next reserved point only.' : 'Keep it vacant. Only the State Government can de-reserve it.']);
    dl.push(['Next ' + p.comm + ' point', 'Point ' + next + ', ' + (k === 1 ? 'the next vacancy' : k + ' vacancies later') + '.']);
    $('detail').innerHTML = `<h2>Point ${p.n}</h2><span class="chip" data-c="${p.comm}">${R.COMM[p.comm]}</span>${sp ? ' <b>' + R.SPECIAL[sp] + '</b>' : ''}
      <dl>${row ? `<dt>In this round</dt><dd>Vacancy ${row.i + 1} of ${S.count}</dd>` : ''}${dl.map(d => `<dt>${d[0]}</dt><dd>${d[1]}</dd>`).join('')}</dl>
      <button type="button" id="start">Start the next vacancy here</button>`;
    $('start').onclick = () => { S.last = p.n - 1; draw(); };
  }

  function draw() {
    const n = size();
    S.last = clamp(S.last, 0, n); S.count = clamp(S.count, 1, n); S.sel = clamp(S.sel, 1, n);
    history.replaceState(null, '', '#' + [S.kind, S.group, S.last, S.count].join('/'));
    const res = R.run({ kind: S.kind, group: S.group, last: S.last, count: S.count });
    const byPoint = {}; res.rows.forEach(r => { byPoint[r.n] = r; });
    document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === S.kind));
    $('groupBox').hidden = S.kind === 'promotion'; $('groupBox').style.display = S.kind === 'promotion' ? 'none' : '';
    $('group').value = S.group;
    [['last', n], ['count', n]].forEach(([k, m]) => { $(k).max = m; $(k).value = S[k]; });

    const a = res.rows[0].n, z = res.rows[res.rows.length - 1].n;
    $('sentence').textContent = S.count === 1 ? `Your vacancy takes point ${a}: ${R.COMM[res.rows[0].comm]}.`
      : `Your ${vac(S.count)} take points ${a} to ${z}${z < a ? ', passing point ' + n + ' and starting again' : ''}.`;
    $('split').innerHTML = ORDER.filter(c => res.tally[c]).map(c => `<div class="bar" data-c="${c}" style="--n:${res.tally[c]}" title="${R.COMM[c]}">${c} ${res.tally[c]}</div>`).join('');
    const sp = Object.keys(res.specials);
    $('specials').textContent = sp.length ? 'Within these: ' + sp.map(s => R.SPECIAL[s] + ' ' + res.specials[s]).join(', ') + '.' : '';

    const used = ORDER.filter(c => R.ROSTERS[S.kind].points.some(p => p.comm === c));
    $('legend').innerHTML = used.map(c => `<button type="button" data-c="${c}" aria-pressed="${S.only === c}"><span class="dot"></span>${R.COMM[c]} ${R.ROSTERS[S.kind].points.filter(p => p.comm === c).length * 100 / n}%</button>`).join('');
    $('board').innerHTML = R.ROSTERS[S.kind].points.map(p => {
      const s = S.kind === 'appointment' ? R.specialFor(p, S.group) : null, r = byPoint[p.n], c = r ? r.comm : p.comm;
      return `<button type="button" data-n="${p.n}" data-c="${c}" class="cell${r ? ' in-run' : ''}${S.only && S.only !== c ? ' off' : ''}${S.sel === p.n ? ' sel' : ''}" aria-label="Point ${p.n}, ${R.COMM[c]}${s ? ', ' + R.SPECIAL[s] : ''}${r ? ', in this round' : ''}"><b>${p.n}</b><i>${c}</i>${s ? `<em>${TAG[s]}</em>` : ''}</button>`;
    }).join('');
    $('boardHint').textContent = 'Full colour: your vacancies. Pale: the rest of the roster.' + (S.kind === 'appointment' ? ' EC: Exempted Category. ExS: Ex-Serviceman. PwBD: Person with Benchmark Disability. MSP: Meritorious Sportsperson.' : '');

    detail(res); S.res = res;
  }

  function change(patch) { Object.assign(S, patch); draw(); S.sel = S.res.rows[0].n; keep(draw); }
  function keep(fn) {                                    // redraw without losing keyboard focus
    const e = document.activeElement, q = e && ['n', 'c'].filter(k => e.dataset && e.dataset[k]).map(k => `[data-${k}="${e.dataset[k]}"]`)[0], box = q && e.closest('[id]');
    const sel = q && (e.id ? '#' + e.id : box && box !== e ? '#' + box.id + ' ' + q : q);
    fn(); if (sel) { const x = document.querySelector(sel); if (x) x.focus({ preventScroll: true }); }
  }

  document.querySelectorAll('[data-kind]').forEach(b => { b.onclick = () => change({ kind: b.dataset.kind, last: 0, count: 10, only: null }); });
  document.querySelectorAll('[data-step]').forEach(b => { const [k, d] = b.dataset.step.split(','); b.onclick = () => change({ [k]: S[k] + +d }); });
  ['last', 'count'].forEach(k => { $(k).onchange = e => change({ [k]: e.target.value }); });
  $('group').onchange = e => change({ group: e.target.value });
  $('legend').onclick = e => { const b = e.target.closest('button'); if (b) { S.only = S.only === b.dataset.c ? null : b.dataset.c; keep(draw); } };
  $('board').onclick = e => { const b = e.target.closest('button'); if (b) { S.sel = +b.dataset.n; keep(draw); } };
  const h = location.hash.slice(1).split('/');
  if (R.ROSTERS[h[0]]) { S.kind = h[0]; if (/^[ABCD]$/.test(h[1])) S.group = h[1]; S.last = clamp(h[2], 0, size()); S.count = clamp(h[3] || 10, 1, size()); }
  change({});
})();
