/* Statistics for the Party page, read from the combat ledger save file.
   Read-only and dependency-free: it fetches /ledger/combat-ledger-save.json and draws
   the tables and bars into #ledger-stats. Totals come from each fight's logged hits.
   Only the saved party (the roster in the save file) is counted, as in the ledger app. */
(function () {
  'use strict';

  var root = document.getElementById('ledger-stats');
  if (!root) return;
  var SOURCE = '/ledger/combat-ledger-save.json';
  // the same merge the ledger app makes: one character across two names
  var SAME_AS = { 'wukong wereboar': 'wukong' };

  var STYLE = [
    '#ledger-stats { font-size: 0.95em; }',
    '#ledger-stats table { width: 100%; border-collapse: collapse; margin: 0.4em 0 1.2em; }',
    '#ledger-stats th, #ledger-stats td { text-align: left; padding: 4px 8px; border-bottom: 1px solid rgba(127,127,127,.25); white-space: nowrap; }',
    '#ledger-stats th.num, #ledger-stats td.num { text-align: right; font-variant-numeric: tabular-nums; }',
    '#ledger-stats .bars { margin: 0.4em 0 1.4em; }',
    '#ledger-stats .bar-row { display: grid; grid-template-columns: 9em 1fr 3.5em; gap: 8px; align-items: center; margin: 4px 0; }',
    '#ledger-stats .bar-track { height: 12px; background: rgba(127,127,127,.18); border-radius: 6px; overflow: hidden; }',
    '#ledger-stats .bar-fill { display: block; height: 100%; border-radius: 6px; background: #b4733a; }',
    '#ledger-stats .bar-fill.taken { background: #8a5a9e; }',
    '#ledger-stats .bar-val { text-align: right; font-variant-numeric: tabular-nums; }',
    '#ledger-stats .muted { opacity: .65; font-size: .9em; }',
    '#ledger-stats h3 { margin: 1.2em 0 .2em; }'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(n) { return String(n || '').trim().toLowerCase(); }
  function canon(n) { var k = norm(n); return SAME_AS[k] || k; }
  function num(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) + '%' : '—'; }

  function parseKey(save, key) {
    try { return JSON.parse((save.keys || {})[key]); } catch (e) { return null; }
  }

  function encounters(save) {
    return Object.keys(save.keys || {})
      .filter(function (k) { return k.indexOf('enc:') === 0; })
      .map(function (k) { return parseKey(save, k); })
      .filter(Boolean)
      .sort(function (a, b) { return String(a.savedAt || '').localeCompare(String(b.savedAt || '')); });
  }

  function compute(save) {
    var roster = (parseKey(save, 'roster:v1') || {}).members || [];
    var party = {};
    roster.forEach(function (m) { if (!party[canon(m.name)]) party[canon(m.name)] = m.name; });

    var chars = {}, fights = [];
    function row(name) {
      var k = canon(name);
      if (!party[k]) return null;               // only the saved party is counted
      if (!chars[k]) {
        chars[k] = { name: party[k], fights: 0, dealt: 0, taken: 0, healed: 0, kills: 0, downs: 0,
          attacks: 0, hits: 0, crits: 0 };
      }
      return chars[k];
    }
    function add(name, field, n) {
      var r = row(name);
      if (r && n) r[field] += n;
    }

    encounters(save).forEach(function (enc) {
      var byId = {}, sideOf = {}, counted = {};
      (enc.combatants || []).forEach(function (c) {
        byId[c.id] = c;
        sideOf[norm(c.name)] = c.side;
        if (c.side !== 'foe' && row(c.name) && !counted[canon(c.name)]) {
          counted[canon(c.name)] = true;
          row(c.name).fights++;
        }
      });

      (enc.events || []).forEach(function (ev) {
        var actor = ev.actorId ? byId[ev.actorId] : null;
        var actorIsParty = !!actor && actor.side !== 'foe' && !!row(actor.name);

        if (actorIsParty && ev.kind !== 'event' && (ev.out === 'hit' || ev.out === 'crit' || ev.out === 'miss')) {
          add(actor.name, 'attacks', 1);
          if (ev.out !== 'miss') { add(actor.name, 'hits', 1); if (ev.out === 'crit') add(actor.name, 'crits', 1); }
        }

        (ev.hits || []).forEach(function (h) {
          var side = h.side || sideOf[norm(h.name)];
          var targetIsParty = !!side && side !== 'foe' && !!row(h.name);
          var self = !!actor && canon(actor.name) === canon(h.name);

          if (h.dmg && targetIsParty) add(h.name, 'taken', h.dmg);
          if (h.dmg && actorIsParty && side === 'foe' && !self) add(actor.name, 'dealt', h.dmg);
          if (h.heal && actorIsParty && targetIsParty) add(actor.name, 'healed', h.heal);
          if (h.dropped && side === 'foe' && actorIsParty) add(actor.name, 'kills', 1);
          if (h.dropped && targetIsParty) add(h.name, 'downs', 1);
        });
      });

      var foes = (enc.combatants || []).filter(function (c) { return c.side === 'foe'; });
      var members = (enc.combatants || []).filter(function (c) { return c.side !== 'foe' && row(c.name); });
      fights.push({
        name: enc.name || 'Unnamed', where: enc.where || '', phase: enc.phase,
        rounds: enc.round || 1,
        foes: foes.length, foesDown: foes.filter(function (c) { return !!c.out; }).length,
        party: members.length, partyDown: members.filter(function (c) { return c.out === 'Died'; }).length
      });
    });

    return {
      chars: Object.keys(chars).map(function (k) { return chars[k]; }).filter(function (c) { return c.fights > 0; }),
      fights: fights
    };
  }

  function barBlock(title, rows, key, cls) {
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r[key]; })));
    var body = rows.filter(function (r) { return r[key] > 0; }).map(function (r) {
      return '<div class="bar-row"><span>' + esc(r.name) + '</span>' +
        '<span class="bar-track"><span class="bar-fill ' + cls + '" style="width:' +
        Math.round((r[key] / max) * 100) + '%"></span></span>' +
        '<span class="bar-val">' + num(r[key]) + '</span></div>';
    }).join('');
    return '<h3>' + esc(title) + '</h3><div class="bars">' + (body || '<span class="muted">Nothing recorded yet.</span>') + '</div>';
  }

  function render(data) {
    var chars = data.chars.slice().sort(function (a, b) { return b.dealt - a.dealt || a.name.localeCompare(b.name); });
    var parts = [];
    parts.push('<p class="muted">' + data.fights.length + ' fights on record. Party members only; allies and one-off enemies are left out.</p>');

    parts.push('<h3>Characters</h3><table><thead><tr>' +
      '<th>Character</th><th class="num">Fights</th><th class="num">Dealt</th><th class="num">Taken</th>' +
      '<th class="num">Healed</th><th class="num">Kills</th><th class="num">Downs</th>' +
      '<th class="num">Crits</th><th class="num">Hit rate</th></tr></thead><tbody>' +
      chars.map(function (c) {
        return '<tr><td>' + esc(c.name) + '</td><td class="num">' + c.fights + '</td><td class="num">' + num(c.dealt) +
          '</td><td class="num">' + num(c.taken) + '</td><td class="num">' + num(c.healed) + '</td><td class="num">' + c.kills +
          '</td><td class="num">' + c.downs + '</td><td class="num">' + c.crits + '</td><td class="num">' + pct(c.hits, c.attacks) + '</td></tr>';
      }).join('') + '</tbody></table>');

    parts.push(barBlock('Damage dealt', chars, 'dealt', ''));
    parts.push(barBlock('Damage taken', chars, 'taken', 'taken'));

    parts.push('<h3>Fights</h3><table><thead><tr><th>Fight</th><th class="num">Rounds</th>' +
      '<th class="num">Foes down</th><th class="num">Party down</th></tr></thead><tbody>' +
      data.fights.map(function (f) {
        return '<tr><td>' + esc(f.name) + (f.where ? ' <span class="muted">' + esc(f.where) + '</span>' : '') +
          (f.phase === 'done' ? '' : ' <span class="muted">(unfinished)</span>') + '</td>' +
          '<td class="num">' + f.rounds + '</td><td class="num">' + f.foesDown + ' / ' + f.foes +
          '</td><td class="num">' + f.partyDown + ' / ' + f.party + '</td></tr>';
      }).join('') + '</tbody></table>');

    return parts.join('');
  }

  root.textContent = 'Loading the ledger…';
  fetch(SOURCE, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (save) { root.innerHTML = render(compute(save)); })
    .catch(function (e) { root.textContent = 'Could not load the ledger data (' + e.message + ').'; });
})();
