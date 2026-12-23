/* Party statistics, read from the combat ledger save file.
   Read-only and dependency-free: it fetches /ledger/combat-ledger-save.json and draws
   summary tiles, character cards and fight cards into #ledger-stats.
   Totals come from each fight's logged hits. Only the saved party (the roster in the
   save file) is counted, as in the ledger app. */
(function () {
  'use strict';

  var root = document.getElementById('ledger-stats');
  if (!root) return;
  var SOURCE = '/ledger/combat-ledger-save.json';
  // the same merge the ledger app makes: one character across two names
  var SAME_AS = { 'wukong wereboar': 'wukong' };

  var STYLE = [
    '#ledger-stats { font-family: var(--wk-sans, system-ui, sans-serif); color: var(--wk-text, inherit); }',
    '#ledger-stats .ls-lede { color: var(--wk-muted, #666); margin: 0 0 18px; font-size: 15px; }',
    '#ledger-stats .ls-h { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 34px 0 14px; }',
    '#ledger-stats .ls-h h3 { margin: 0; font-family: var(--wk-serif, Georgia, serif); font-size: 1.35rem; font-weight: 600; letter-spacing: -0.01em; color: var(--wk-text); border: 0; }',
    '#ledger-stats .ls-h span { font-size: 13px; color: var(--wk-faint, #888); }',

    '#ledger-stats .ls-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }',
    '#ledger-stats .ls-tile { position: relative; overflow: hidden; border-radius: 16px; padding: 16px 18px; background: var(--wk-surface, #fff); border: 1px solid var(--wk-line, #e1e5eb); box-shadow: var(--wk-shadow); }',
    '#ledger-stats .ls-tile::after { content: ""; position: absolute; inset: auto 0 0 0; height: 3px; background: var(--tone, var(--wk-accent)); }',
    '#ledger-stats .ls-tile-v { font-size: 1.8rem; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; line-height: 1.1; }',
    '#ledger-stats .ls-tile-l { margin-top: 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .07em; color: var(--wk-muted); }',

    '#ledger-stats .ls-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 14px; }',
    '#ledger-stats .ls-card { border-radius: 18px; padding: 18px; background: var(--wk-surface, #fff); border: 1px solid var(--wk-line, #e1e5eb); box-shadow: var(--wk-shadow); display: flex; flex-direction: column; gap: 14px; }',
    '#ledger-stats .ls-card-head { display: flex; align-items: center; gap: 12px; }',
    '#ledger-stats .ls-avatar { flex: none; width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; font-weight: 700; font-size: 17px; color: #fff; background: var(--hue, #7a55d1); }',
    '#ledger-stats .ls-name { font-weight: 650; font-size: 16px; color: var(--wk-text); line-height: 1.2; }',
    '#ledger-stats .ls-sub { font-size: 12.5px; color: var(--wk-muted); margin-top: 2px; }',
    '#ledger-stats .ls-meter { display: grid; grid-template-columns: 56px 1fr 56px; align-items: center; gap: 10px; font-size: 13px; }',
    '#ledger-stats .ls-meter b { text-align: right; font-variant-numeric: tabular-nums; font-weight: 650; }',
    '#ledger-stats .ls-meter span:first-child { color: var(--wk-muted); }',
    '#ledger-stats .ls-track { height: 8px; border-radius: 999px; background: var(--wk-surface-2, #f0f2f5); overflow: hidden; }',
    '#ledger-stats .ls-fill { display: block; height: 100%; border-radius: 999px; background: var(--tone); transition: width .6s cubic-bezier(.2,.7,.2,1); }',
    '#ledger-stats .ls-chips { display: flex; flex-wrap: wrap; gap: 6px; }',
    '#ledger-stats .ls-chip { font-size: 12px; padding: 4px 9px; border-radius: 999px; background: var(--wk-surface-2, #f0f2f5); color: var(--wk-muted); border: 1px solid var(--wk-line, #e1e5eb); white-space: nowrap; }',
    '#ledger-stats .ls-chip b { color: var(--wk-text); font-weight: 650; }',
    '#ledger-stats .ls-chip.hot { color: var(--wk-new); border-color: color-mix(in srgb, var(--wk-new) 40%, transparent); }',

    '#ledger-stats .ls-fights { display: grid; gap: 10px; }',
    '#ledger-stats .ls-fight { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px 18px; align-items: center; padding: 14px 16px; border-radius: 16px; background: var(--wk-surface, #fff); border: 1px solid var(--wk-line, #e1e5eb); }',
    '#ledger-stats .ls-fight-name { font-weight: 650; color: var(--wk-text); }',
    '#ledger-stats .ls-fight-where { color: var(--wk-muted); font-weight: 450; font-size: 13.5px; }',
    '#ledger-stats .ls-fight-foes { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }',
    '#ledger-stats .ls-fight-foes .ls-meter { grid-template-columns: 96px 1fr 48px; white-space: nowrap; }',
    '#ledger-stats .ls-tags { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }',
    '#ledger-stats .ls-empty { color: var(--wk-faint); font-style: italic; }',
    '#ledger-stats .ls-legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 13px; color: var(--wk-muted); margin: 0 0 14px; }',
    '#ledger-stats .ls-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }',

    '@media (max-width: 560px) { #ledger-stats .ls-fight { grid-template-columns: 1fr; } #ledger-stats .ls-tags { justify-content: flex-start; } #ledger-stats .ls-fight-foes { grid-template-columns: 1fr; } }'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);

  // colour per character, stable between visits
  var HUES = ['#7a55d1', '#2f6fdb', '#1f8a5b', '#c8373b', '#a86a1f', '#0f8aa0', '#b04a9a', '#5b6b2e'];
  var DEALT = '#e0a14a', TAKEN = '#c86ad0', FOES = '#2f6fdb', PARTY_DOWN = '#c8373b';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(n) { return String(n || '').trim().toLowerCase(); }
  function canon(n) { var k = norm(n); return SAME_AS[k] || k; }
  function num(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) + '%' : '—'; }
  function hue(name) {
    var h = 0, s = norm(name);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return HUES[h % HUES.length];
  }
  function initial(name) { return esc(String(name || '?').trim().charAt(0).toUpperCase()); }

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

  function tile(value, label, tone) {
    return '<div class="ls-tile" style="--tone:' + tone + '"><div class="ls-tile-v">' + value +
      '</div><div class="ls-tile-l">' + label + '</div></div>';
  }

  function meter(label, value, max, tone) {
    var w = max ? Math.max(0, Math.round((value / max) * 100)) : 0;
    return '<div class="ls-meter"><span>' + label + '</span>' +
      '<span class="ls-track"><span class="ls-fill" style="--tone:' + tone + ';width:' + w + '%"></span></span>' +
      '<b>' + num(value) + '</b></div>';
  }

  function characterCard(c, maxDealt, maxTaken) {
    var hitRate = pct(c.hits, c.attacks);
    return '<article class="ls-card">' +
      '<div class="ls-card-head"><div class="ls-avatar" style="--hue:' + hue(c.name) + '">' + initial(c.name) + '</div>' +
      '<div><div class="ls-name">' + esc(c.name) + '</div>' +
      '<div class="ls-sub">' + c.fights + (c.fights === 1 ? ' fight' : ' fights') + ' · ' + hitRate + ' hit rate</div></div></div>' +
      meter('Dealt', c.dealt, maxDealt, DEALT) +
      meter('Taken', c.taken, maxTaken, TAKEN) +
      '<div class="ls-chips">' +
        '<span class="ls-chip">Healed <b>' + num(c.healed) + '</b></span>' +
        '<span class="ls-chip">Kills <b>' + c.kills + '</b></span>' +
        '<span class="ls-chip">Crits <b>' + c.crits + '</b></span>' +
        '<span class="ls-chip' + (c.downs ? ' hot' : '') + '">Downs <b>' + c.downs + '</b></span>' +
      '</div></article>';
  }

  function fightCard(f) {
    var tags = '';
    if (f.phase !== 'done') tags += '<span class="ls-chip">Unfinished</span>';
    tags += '<span class="ls-chip">' + f.rounds + (f.rounds === 1 ? ' round' : ' rounds') + '</span>';
    if (f.partyDown) tags += '<span class="ls-chip hot">' + f.partyDown + ' party down</span>';
    return '<article class="ls-fight">' +
      '<div><div class="ls-fight-name">' + esc(f.name) +
      (f.where ? ' <span class="ls-fight-where">· ' + esc(f.where) + '</span>' : '') + '</div></div>' +
      '<div class="ls-tags">' + tags + '</div>' +
      '<div class="ls-fight-foes">' +
        meter('Foes down', f.foesDown, f.foes, FOES) +
        meter('Party down', f.partyDown, f.party, PARTY_DOWN) +
      '</div></article>';
  }

  function render(data) {
    var chars = data.chars.slice().sort(function (a, b) { return b.dealt - a.dealt || a.name.localeCompare(b.name); });
    var totals = chars.reduce(function (t, c) {
      t.dealt += c.dealt; t.taken += c.taken; t.healed += c.healed; t.kills += c.kills; t.downs += c.downs;
      return t;
    }, { dealt: 0, taken: 0, healed: 0, kills: 0, downs: 0 });
    var maxDealt = Math.max.apply(null, [1].concat(chars.map(function (c) { return c.dealt; })));
    var maxTaken = Math.max.apply(null, [1].concat(chars.map(function (c) { return c.taken; })));
    var fightsWithResult = data.fights.length;

    var out = [];
    out.push('<p class="ls-lede">' + fightsWithResult + ' fights on record. Party members only; allies and one-off enemies are left out.</p>');

    out.push('<div class="ls-tiles">' +
      tile(num(fightsWithResult), 'Fights', 'var(--wk-accent)') +
      tile(num(chars.length), 'Party members', 'var(--wk-accent-2)') +
      tile(num(totals.dealt), 'Damage dealt', DEALT) +
      tile(num(totals.taken), 'Damage taken', TAKEN) +
      tile(num(totals.healed), 'Healing given', 'var(--wk-good)') +
      tile(num(totals.kills), 'Foes slain', FOES) +
      '</div>');

    out.push('<div class="ls-h"><h3>The party</h3><span>sorted by damage dealt</span></div>');
    out.push('<div class="ls-legend"><span><i style="background:' + DEALT + '"></i>Dealt: damage to foes</span>' +
      '<span><i style="background:' + TAKEN + '"></i>Taken: damage received</span>' +
      '<span>Hit rate: hits ÷ attacks</span></div>');
    out.push('<div class="ls-cards">' + chars.map(function (c) { return characterCard(c, maxDealt, maxTaken); }).join('') + '</div>');

    out.push('<div class="ls-h"><h3>Fights</h3><span>most recent last</span></div>');
    out.push('<div class="ls-fights">' + data.fights.map(fightCard).join('') + '</div>');

    return out.join('');
  }

  root.innerHTML = '<p class="ls-lede">Loading the ledger…</p>';
  fetch(SOURCE, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (save) { root.innerHTML = render(compute(save)); })
    .catch(function (e) {
      root.innerHTML = '<p class="ls-lede">Could not load the ledger data (' + esc(e.message) + ').</p>';
    });
})();
