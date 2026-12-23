/* Roster points and rules. No page code here, so it can be tested and reused by the register. */
(function (root) {
  const COMM = {
    UR: 'Unreserved', SC: 'Scheduled Caste', ST: 'Scheduled Tribe',
    OBC: 'Other Backward Classes', EWS: 'Economically Weaker Section'
  };
  const SPECIAL = {
    EC: 'Exempted Category', PWBD: 'Person with Benchmark Disability',
    XC: 'Ex-Serviceman (Group C)', XD: 'Ex-Serviceman (Group D)', MSP: 'Meritorious Sportsperson'
  };
  const GROUPS = { EC: 'ABCD', PWBD: 'ABCD', XC: 'C', XD: 'D', MSP: 'BCD' };

  const build = (size, comm, special) => {
    const pts = Array.from({ length: size }, (_, i) => ({ n: i + 1, comm: 'UR', special: null }));
    for (const c in comm) comm[c].forEach(n => { pts[n - 1].comm = c; });
    for (const s in special) special[s].forEach(n => { pts[n - 1].special = s; });
    return pts;
  };

  const ROSTERS = {
    appointment: {
      size: 100,
      points: build(100, {
        SC: [1, 7, 11, 15, 18, 21, 28, 32, 36, 40, 47, 51, 57, 61, 65, 68, 71, 78, 82, 86, 90, 97],
        ST: [4, 24, 43, 54, 74, 93],
        OBC: [9, 19, 29, 49, 59, 69, 89],
        EWS: [3, 17, 25, 34, 44, 55, 62, 75, 85, 95]
      }, {
        EC: [3, 7, 10, 13, 16, 19, 20, 27, 28, 34, 39, 43, 45, 47, 50, 53, 57, 60, 64, 67, 69, 73, 76, 78, 85, 86, 87, 93, 97, 100],
        PWBD: [12, 42, 72, 90], XC: [11, 22, 58, 75, 81],
        XD: [5, 17, 21, 31, 49, 54, 63, 71, 83, 94], MSP: [33, 66]
      })
    },
    promotion: {
      size: 50,
      points: build(50, { SC: [1, 7, 11, 15, 18, 21, 28, 32, 36, 40, 47], ST: [4, 24, 43] }, {})
    }
  };

  const pointAt = (kind, last, i) => { const r = ROSTERS[kind]; return r.points[(last + i) % r.size]; };
  const specialFor = (pt, group) => (pt.special && GROUPS[pt.special].includes(group) ? pt.special : null);

  /* What the order says when the special candidate is missing but the community has others. */
  function specialFallback(comm, special) {
    if (special === 'EC') return { ok: true, why: comm === 'UR' ? 'Para 8(b)' : comm === 'EWS' ? 'Para 9' : 'Para 8(a)' };
    if (special[0] === 'X' && comm === 'EWS') return { ok: true, why: 'Para 9' };
    return { ok: false };
  }

  function options(kind, comm, special) {
    if (kind === 'promotion') {
      if (comm === 'UR') return [['fill', 'Filled by seniority and merit']];
      const other = comm === 'SC' ? 'ST' : 'SC';
      return [['fill', comm + ' employee promoted'], ['swap', 'No ' + comm + ': ' + other + ' employee taken'], ['none', 'No SC or ST employee qualified']];
    }
    const o = [['fill', special ? comm + ', ' + SPECIAL[special] : comm === 'UR' ? 'Filled on merit' : comm + ' candidate appointed']];
    if (special) o.push(['plain', 'No such candidate: other ' + comm + ' taken']);
    if (comm === 'SC' || comm === 'ST') o.push(['none', 'No ' + comm + ' candidate: kept unfilled'], ['deres', 'No ' + comm + ' candidate: State de-reserves']);
    else if (comm !== 'UR') o.push(['none', 'No ' + comm + ' candidate']);
    return o;
  }

  /* Walk `count` vacancies on from point `last`. outcomes[i] = option; outcomes['c'+i] = 'met' | 'lapse'. */
  function run({ kind, group, last, count, outcomes = {} }) {
    const rows = [], owed = [];
    let claim = null;                                    // promotion: one reservation carried to the next reserved point
    for (let i = 0; i < count; i++) {
      const pt = pointAt(kind, last, i);
      const row = { i, n: pt.n, base: pt.comm, comm: pt.comm, special: kind === 'appointment' ? specialFor(pt, group) : null, status: 'ok', note: '' };
      if (kind === 'appointment' && pt.comm === 'UR' && owed.length) { row.from = owed.shift(); row.comm = row.from.comm; }
      row.options = options(kind, row.comm, row.special);
      row.value = row.options.some(o => o[0] === outcomes[i]) ? outcomes[i] : 'fill';
      const v = row.value;

      if (kind === 'promotion') {
        if (pt.comm !== 'UR' && claim) {
          row.claim = { ...claim, value: outcomes['c' + i] === 'lapse' ? 'lapse' : 'met' };
          claim = null;
        }
        if (v === 'swap') row.note = 'SC and ST may be exchanged when the right one is not available (Rules, Ch. IV(d)).';
        if (v === 'none') {
          let k = 1; while (pointAt(kind, last, i + k).comm === 'UR') k++;
          claim = { comm: pt.comm, n: pt.n, due: pointAt(kind, last, i + k).n };
          row.status = 'open';
          row.note = 'Reservation carried to point ' + claim.due + ', the next reserved point, and no further (Rules, Ch. IV(c)).';
        }
      } else {
        if (v === 'plain') {
          const f = specialFallback(row.comm, row.special);
          row.status = f.ok ? 'ok' : 'check';
          row.note = f.ok ? 'Allowed: ' + f.why + ' of the 2026 notification.' : 'The 2026 notification does not settle this case. Check the separate rules before filling.';
        }
        if (v === 'none') {
          const act = row.comm === 'SC' || row.comm === 'ST';
          row.status = act ? 'open' : 'check';
          row.note = act ? 'Stays vacant. The office cannot de-reserve it (Act, s. 6(1)).' : 'These orders do not say what follows. Hold the vacancy and ask for orders.';
        }
        if (v === 'deres') {
          owed.push({ comm: row.comm, n: pt.n });
          row.status = 'open';
          row.note = 'Needs a State Government order. The next unreserved vacancy then goes to ' + row.comm + ' (Act, s. 6(2)).';
        }
      }
      rows.push(row);
    }
    const tally = {}, specials = {};
    rows.forEach(r => { tally[r.comm] = (tally[r.comm] || 0) + 1; if (r.special) specials[r.special] = (specials[r.special] || 0) + 1; });
    return { rows, tally, specials, claim, owed, nextPoint: pointAt(kind, last, count).n };
  }

  root.Roster = { COMM, SPECIAL, GROUPS, ROSTERS, pointAt, specialFor, specialFallback, run };
  if (typeof module !== 'undefined') module.exports = root.Roster;
})(typeof window !== 'undefined' ? window : globalThis);
