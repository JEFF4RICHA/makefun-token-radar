/* Token Radar — board, detail and live views, all from window.RADAR (data.js).
   No network, no fetch: the page renders only the snapshot this entry was built from.
   Views by hash: #board, #detail/<slug>, #filter/<category>, #live. */

(function () {
  var D = window.RADAR;
  var view = document.getElementById('view');
  if (!D || !D.rows) { view.innerHTML = '<p class="empty">No radar data loaded.</p>'; return; }

  var WATCH = {};
  D.watchlist.forEach(function (s) { WATCH[s] = true; });
  var state = { sort: 'rank', dir: 1, q: '', cat: '', chain: '', scope: 'all' };

  /* ---------- formatting ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n == null) return '—';
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : '';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function age(n) { return n == null ? '—' : n >= 365 ? (n / 365).toFixed(1) + ' yrs' : n + ' days'; }
  function catName(c) { return c == null ? 'Uncategorised' : c; }

  /* ---------- farm plans, generated in the page from the row's own record ----------
     Same rules as the model that wrote board.json: capital from TVL, hold from age, the
     action from the category. What the detail view shows is what the board promises. */
  function capitalFor(r) {
    if (r.tvl_usd >= 5e9) return 250;
    if (r.tvl_usd >= 1e9) return 150;
    if (r.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdFor(r) {
    var a = r.age_days;
    if (a == null) return 30;
    if (a < 180) return 60;
    if (a < 365) return 45;
    return 30;
  }
  function chainOf(r) { return r.chains && r.chains.length ? r.chains[0] : 'its main chain'; }
  function mainAction(r, capital, chain) {
    var c = (r.category || '').toLowerCase(), n = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + n + ' on ' + chain + ' as a lender and leave the deposit earning.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Add $' + capital + ' of liquidity to ' + n + '\'s largest pool on ' + chain + ' and leave the position in range.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC into ' + chain + ' through ' + n + ', then put the bridged funds to work in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + n + ' and hold the receipt token in the same wallet.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + n + ' and open one small hedged position, not a leveraged bet.';
    if (c.indexOf('prediction') >= 0) return 'Fund the account with $' + capital + ' and take one small position on a ' + n + ' market that settles within the week.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + n + ' vault on ' + chain + ' and hold the vault shares in the farming wallet.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + n + ' on ' + chain + ' and hold it in the farming wallet.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the yield-bearing asset ' + n + ' issues on ' + chain + ' and hold it to collect distributions.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + n + ' on ' + chain + ' for a position you already hold, and keep the policy active.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' of USDC into ' + n + '\'s basis vault on ' + chain + ' and hold the vault shares.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' of USDC to the chain ' + n + ' runs and use it once inside the chain\'s own apps.';
    if (c.indexOf('payment') >= 0) return 'Route $' + capital + ' of payments through ' + n + ' on ' + chain + ' over the month, in two or three separate transfers.';
    return 'Deposit $' + capital + ' of USDC into ' + n + ' on ' + chain + ' and keep the position open.';
  }
  function repeatAction(r) {
    var c = (r.category || '').toLowerCase(), n = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Borrow $20 against the supplied collateral, then repay it within the week, so the wallet shows both sides of the market.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Swap $25 through the pool once a week so the wallet shows repeated use instead of a single deposit.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $25 back on a different day so the wallet shows two-way volume through ' + n + '.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Add a second small stake of $25 once, so the wallet shows continued use rather than one transaction.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Close the hedge and reopen a small one once a month so the account stays active without raising the risk.';
    if (c.indexOf('prediction') >= 0) return 'Let the first market settle, then open one more small position, keeping only one open at a time.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Move $25 between two of ' + n + '\'s vaults once a month so the wallet shows reallocation, not a single deposit.';
    if (c.indexOf('stable') >= 0) return 'Hold the minted stable asset in the wallet for the full period instead of swapping it straight out.';
    if (c.indexOf('rwa') >= 0) return 'Claim one yield distribution, then mint $25 more with it so the position compounds on the record.';
    if (c.indexOf('insurance') >= 0) return 'Top up the cover once before it lapses so the policy never shows a gap.';
    if (c.indexOf('basis') >= 0) return 'Claim one round of vault yield and leave it in the vault so the balance grows on the record.';
    if (c.indexOf('chain') >= 0) return 'Make one small transaction a week on the chain so the wallet shows steady activity.';
    if (c.indexOf('payment') >= 0) return 'Send a second payment of $25 two weeks later so the wallet shows repeat use.';
    return 'Use the ' + n + ' app once a week — a swap, a deposit or a vote — so the wallet stays active.';
  }
  function farmSteps(r) {
    var chain = chainOf(r), capital = capitalFor(r), hold = holdFor(r);
    var gas = capital >= 150 ? 8 : 4;
    return [
      ['Set up a clean wallet', 'Open a fresh wallet that holds only the funds you plan to farm, and write its seed phrase on paper, never in a screenshot or a chat.', 'No cost, and under $3 of gas for the first transaction', '5 minutes'],
      ['Take the main position', mainAction(r, capital, chain), '$' + capital + ' of capital and about $' + gas + ' of gas', '15 minutes to set up'],
      ['Show repeat use', repeatAction(r), 'About $2 of gas each time', '10 minutes a week'],
      ['Stay active weekly', 'Do one qualifying action each week — a deposit, a borrow, a swap or a vote — and skip no week, because gaps read as a one-off deposit.', 'About $2 of gas a week', '10 minutes a week'],
      ['Hold for ' + hold + ' days', 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot, and do not withdraw early to chase another farm.', 'The $' + capital + ' stays in the position', hold + ' days'],
      ['Claim only from the source', 'Before you claim anything, open the protocol\'s own points or rewards page from its own site and check the wallet there; never follow a claim link from a chat or a search ad.', 'No fee to check, and never pay to claim', '10 minutes'],
      ['Keep a farm log', 'Write the wallet address, the dates and every transaction hash in a farm log, so you can repeat the position, unwind it, or prove what you did.', 'Nothing but the log', '5 minutes']
    ];
  }

  /* ---------- shared panels ---------- */
  function statsHtml() {
    return '<div class="stats">' +
      '<div class="stat"><b>' + D.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + D.watchlist_size + '</b><span>on the watchlist (TVL $50M+, no token recorded)</span></div>' +
      '<div class="stat"><b>' + D.early_size + '</b><span>early rows found below the floor</span></div>' +
      '<div class="stat"><b>' + D.live_size + '</b><span>live-token protocols, compared apart</span></div>' +
      '<div class="stat"><b>' + D.as_of + '</b><span>snapshot date</span></div></div>';
  }
  function modelHtml() {
    var rows = Object.keys(D.category_multiples || {}).map(function (k) {
      return '<tr><td>' + esc(k) + '</td><td>' + D.category_multiples[k].toFixed(3) + 'x</td></tr>';
    }).join('');
    return '<section class="panel" id="model"><h2>How the model works</h2>' +
      '<p>The base multiple is not a house number. Each category is priced off the live-token ' +
      'protocols in this same snapshot: the median market-cap-per-TVL of its live members, pulled ' +
      'toward the global live median (' + D.global_multiple.toFixed(3) + 'x) with a prior of 4 ' +
      'protocols, then clamped to 0.05x–1.50x. A category with no live member takes the global median. ' +
      'No protocol name is ever special-cased.</p>' +
      '<div class="formula">implied = multiple(category) x TVL x (TVL / $1B)^-0.15\n' +
      '        x (1 + 0.30 x sign(g) x ln(1 + |g| / 100))   g = 7-day TVL change, clamped to [-80%, +400%]\n' +
      '        x (0.70 + 0.30 x min(age, 1095) / 1095)      age in days with no token recorded\n' +
      '        x (1 + 0.03 x extra chains, up to 5)</div>' +
      '<p>TVL enters with diminishing returns, so the board is not just TVL order; growth is ' +
      'log-scaled, so one +4,400% week cannot dominate it; older pre-token protocols score a ' +
      'little higher for having run longer with no token.</p>' +
      '<table><thead><tr><th>Category</th><th>Calibrated multiple</th></tr></thead><tbody>' + rows + '</tbody></table></section>';
  }

  /* ---------- board view ---------- */
  var COLS = [
    ['rank', 'Rank'], ['name', 'Protocol'], ['category', 'Category'], ['chains', 'Chains'],
    ['tvl_usd', 'TVL'], ['change_7d', '7d'], ['age_days', 'Age'], ['implied_value_usd', 'Implied value']
  ];
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return D.rows.filter(function (r) {
      if (state.scope === 'watch' && !WATCH[r.slug]) return false;
      if (state.scope === 'early' && WATCH[r.slug]) return false;
      if (state.cat && catName(r.category) !== state.cat) return false;
      if (state.chain && !(r.chains || []).some(function (c) { return c === state.chain; })) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function sortedRows(rows) {
    var k = state.sort, d = state.dir;
    return rows.slice().sort(function (a, b) {
      var x = a[k], y = b[k];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === 'string') return d * (x < y ? -1 : x > y ? 1 : 0);
      return d * (x - y);
    });
  }
  function boardHtml() {
    var cats = [], chains = [];
    D.rows.forEach(function (r) {
      if (cats.indexOf(catName(r.category)) < 0) cats.push(catName(r.category));
      (r.chains || []).forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
    });
    cats.sort(); chains.sort();
    var opt = function (v, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v || 'All') + '</option>'; };
    var rows = sortedRows(filteredRows());
    var head = COLS.map(function (c) {
      var cls = state.sort === c[0] ? ' class="sorted' + (state.dir < 0 ? ' desc' : '') + '"' : '';
      return '<th' + cls + '><button data-sort="' + c[0] + '">' + c[1] + '</button></th>';
    }).join('');
    var body = rows.map(function (r) {
      var tag = WATCH[r.slug] ? '<span class="tag">watchlist</span>' : '<span class="tag early">early</span>';
      return '<tr data-slug="' + esc(r.slug) + '"><td class="num">' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + ' ' + tag + '</span></td>' +
        '<td>' + esc(catName(r.category)) + '</td>' +
        '<td>' + esc((r.chains || []).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="val">' + money(r.implied_value_usd) + '</td></tr>';
    }).join('');
    return statsHtml() +
      '<div class="controls">' +
      '<label>Search<input type="search" id="q" placeholder="Protocol name or slug" value="' + esc(state.q) + '"></label>' +
      '<label>Category<select id="cat"><option value="">All categories</option>' + cats.map(function (c) { return opt(c, state.cat); }).join('') + '</select></label>' +
      '<label>Chain<select id="chain"><option value="">All chains</option>' + chains.map(function (c) { return opt(c, state.chain); }).join('') + '</select></label>' +
      '<label>Scope<select id="scope">' +
      '<option value="all"' + (state.scope === 'all' ? ' selected' : '') + '>All rows</option>' +
      '<option value="watch"' + (state.scope === 'watch' ? ' selected' : '') + '>Watchlist only</option>' +
      '<option value="early"' + (state.scope === 'early' ? ' selected' : '') + '>Early only</option>' +
      '</select></label>' +
      '</div>' +
      '<p class="count">Showing <b>' + rows.length + '</b> of ' + D.board_size + ' ranked protocols. Click a column to sort; click a row for the detail view and farm plan.</p>' +
      (rows.length ? '<table class="board"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table>'
        : '<p class="empty">No protocol matches these filters.</p>') +
      modelHtml();
  }
  function bindBoard() {
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; rerender(false); });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; rerender(false); });
    var chain = document.getElementById('chain');
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; rerender(false); });
    var scope = document.getElementById('scope');
    if (scope) scope.addEventListener('change', function () { state.scope = scope.value; rerender(false); });
    view.querySelectorAll('[data-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sort');
        if (state.sort === k) { state.dir = -state.dir; }
        else {
          state.sort = k;
          // Numbers sort high-first, names and ranks low-first.
          state.dir = (k === 'tvl_usd' || k === 'change_7d' || k === 'age_days' || k === 'implied_value_usd') ? -1 : 1;
        }
        rerender(false);
      });
    });
    view.querySelectorAll('tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { location.hash = '#detail/' + tr.getAttribute('data-slug'); });
    });
  }

  /* ---------- detail view ---------- */
  function detailHtml(slug) {
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) return '<p class="empty">No ranked protocol with slug ' + esc(slug) + '.</p><p><a class="back" href="#board">&larr; Back to the board</a></p>';
    var steps = farmSteps(r).map(function (s) {
      return '<li><b>' + esc(s[0]) + '</b>' + esc(s[1]) + '<br><span>Cost: ' + esc(s[2]) + '. Time: ' + esc(s[3]) + '.</span></li>';
    }).join('');
    return '<div class="detail"><a class="back" href="#board">&larr; Back to the board</a>' +
      '<h2>#' + r.rank + ' &nbsp;' + esc(r.name) + '</h2>' +
      '<p class="sub">' + esc(catName(r.category)) + ' &middot; ' + esc((r.chains || []).join(', ') || 'no chain listed') +
      ' &middot; ' + (WATCH[r.slug] ? 'on the watchlist' : 'early row, below the $50M floor') + '</p>' +
      '<div class="facts">' +
      '<div class="fact"><span>Implied value</span><b class="amber">' + money(r.implied_value_usd) + '</b></div>' +
      '<div class="fact"><span>TVL</span><b>' + money(r.tvl_usd) + '</b></div>' +
      '<div class="fact"><span>7-day TVL change</span><b>' + (r.change_7d == null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</b></div>' +
      '<div class="fact"><span>Age with no token</span><b>' + age(r.age_days) + '</b></div>' +
      '<div class="fact"><span>Base multiple (' + esc(catName(r.category)) + ')</span><b>' + r.base_multiple.toFixed(3) + 'x</b></div>' +
      '<div class="fact"><span>Growth multiplier</span><b>' + r.growth_multiplier.toFixed(3) + 'x</b></div>' +
      '<div class="fact"><span>Maturity multiplier</span><b>' + r.maturity_multiplier.toFixed(3) + 'x</b></div>' +
      '<div class="fact"><span>Chain multiplier</span><b>' + r.chain_multiplier.toFixed(3) + 'x</b></div>' +
      '</div>' +
      '<p class="note">Implied value = ' + r.base_multiple.toFixed(3) + 'x multiple &times; TVL with diminishing ' +
      'returns &times; ' + r.growth_multiplier.toFixed(3) + 'x growth &times; ' + r.maturity_multiplier.toFixed(3) +
      'x maturity &times; ' + r.chain_multiplier.toFixed(3) + 'x chains. The multiple is calibrated from the ' +
      'live-token protocols in this snapshot, in the same category; see “How the model works” on the board.</p>' +
      '<h2>Farm plan</h2><ol class="steps">' + steps + '</ol>' +
      '<p class="note">This protocol records no token in the snapshot. The plan costs the capital and gas ' +
      'shown; it promises no airdrop and no reward.</p></div>';
  }

  /* ---------- live-token view ---------- */
  function liveHtml() {
    var body = D.live.map(function (p, i) {
      return '<tr><td class="num">' + (i + 1) + '</td>' +
        '<td class="name"><b>' + esc(p.name) + '</b><span>' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(catName(p.category)) + '</td>' +
        '<td class="num">' + money(p.mcap_usd) + '</td>' +
        '<td class="num">' + money(p.tvl_usd) + '</td>' +
        '<td class="num">' + (p.mcap_per_tvl == null ? '—' : p.mcap_per_tvl.toFixed(3) + 'x') + '</td>' +
        '<td class="num">' + pct(p.change_7d) + '</td></tr>';
    }).join('');
    return statsHtml() +
      '<section class="panel"><h2>Live tokens, compared apart</h2>' +
      '<p>These protocols already trade, so the board shows the market\'s own value for them — never a ' +
      'model\'s number. They are also the calibration set: the median market-cap-per-TVL in each category ' +
      'is what prices the pre-token board. The global live median is ' + D.global_multiple.toFixed(3) + 'x.</p></section>' +
      '<table class="board"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Market cap</th><th>TVL</th><th>Mcap / TVL</th><th>7d</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table>' +
      '<p class="count">Top ' + D.live_size + ' live-token protocols by market cap, exchanges excluded.</p>' +
      modelHtml();
  }

  /* ---------- routing ---------- */
  function rerender(keepScroll) {
    var y = window.scrollY;
    render();
    if (keepScroll === false) window.scrollTo(0, 0);
    else window.scrollTo(0, y);
  }
  function render() {
    var h = location.hash || '#board';
    if (h.indexOf('#detail/') === 0) {
      view.innerHTML = detailHtml(decodeURIComponent(h.slice(8)));
    } else if (h.indexOf('#filter/') === 0) {
      state.cat = decodeURIComponent(h.slice(8));
      view.innerHTML = boardHtml();
      bindBoard();
    } else if (h === '#live') {
      view.innerHTML = liveHtml();
    } else {
      view.innerHTML = boardHtml();
      bindBoard();
    }
    var m = document.getElementById('model');
    if (h === '#model' && m) m.scrollIntoView();
  }
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
  render();
})();
