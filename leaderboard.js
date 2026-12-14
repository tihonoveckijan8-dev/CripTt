/* AURUM leaderboard — public aggregate only; private wallets never reach the browser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => '$' + Number(value || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  let loading = false;
  let enabled = false;
  let lastRows = [];
  let realtimeChannel = null;
  let refreshTimer = null;
  let lastRealtimeRefresh = 0;
  let refreshQueued = false;

  function leaderboardIsActive() {
    const panel = $('panel-leaderboard');
    return !!panel && panel.classList.contains('active') && !document.hidden;
  }

  function scheduleRealtimeRefresh() {
    refreshQueued = true;
    if (!leaderboardIsActive() || refreshTimer) return;
    const wait = Math.max(0, 5000 - (Date.now() - lastRealtimeRefresh));
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      if (!leaderboardIsActive()) return;
      if (loading) {
        refreshTimer = setTimeout(() => {
          refreshTimer = null;
          scheduleRealtimeRefresh();
        }, 500);
        return;
      }
      refreshQueued = false;
      lastRealtimeRefresh = Date.now();
      render();
    }, wait);
  }

  function connectRealtime(db) {
    if (realtimeChannel || !db || typeof db.channel !== 'function') return;
    // Subscribe only to tables that affect the public aggregate: built-in prices,
    // positions, wallets and completed trades. Never stream private row contents to the UI.
    realtimeChannel = db.channel('aurum-leaderboard-live')
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_market_assets'}, scheduleRealtimeRefresh)
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_asset_positions'}, scheduleRealtimeRefresh)
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_asset_trades'}, scheduleRealtimeRefresh)
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_wallets'}, scheduleRealtimeRefresh)
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_trades'}, scheduleRealtimeRefresh)
      .on('postgres_changes', {event:'*', schema:'public', table:'aurum_coins'}, scheduleRealtimeRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') scheduleRealtimeRefresh();
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('AURUM leaderboard Realtime:', status);
        }
      });
  }

  function styles() {
    if ($('aurumLeaderboardStyles')) return;
    const style = document.createElement('style');
    style.id = 'aurumLeaderboardStyles';
    style.textContent = [
      '.aurum-lb-list{display:grid;gap:0}',
      '.aurum-lb-row{display:grid;grid-template-columns:44px minmax(0,1fr) minmax(112px,auto) minmax(70px,auto);align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--line);min-width:0}',
      '.aurum-lb-row:last-child{border-bottom:0}',
      '.aurum-lb-own-result{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}',
      '.aurum-lb-row.is-me{background:rgba(245,197,66,.055);border-radius:10px;padding-left:9px;padding-right:9px}',
      '.aurum-lb-place{font:700 14px var(--font-mono);color:var(--muted)}',
      '.aurum-lb-place.top{color:var(--gold)}',
      '.aurum-lb-name{font-size:12px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.aurum-lb-sub{font-size:9px;color:var(--muted);margin-top:3px;letter-spacing:.06em;text-transform:uppercase}',
      '.aurum-lb-value{text-align:right;font:600 12px var(--font-mono);white-space:nowrap}',
      '.aurum-lb-count{text-align:right;font:600 11px var(--font-mono);white-space:nowrap;color:#C7D2E0}',
      '.aurum-lb-label{display:block;font:700 8px var(--font-body);letter-spacing:.08em;color:var(--muted);margin-top:3px}',
      '.aurum-lb-empty{padding:22px 10px;text-align:center;color:var(--muted);font-size:12px;line-height:1.7}',
      '@media(max-width:520px){.aurum-lb-row{grid-template-columns:30px minmax(0,1fr) minmax(90px,auto);gap:8px}.aurum-lb-count{display:none}.aurum-lb-value{font-size:11px}}'
    ].join('');
    document.head.appendChild(style);
  }

  function message(html) {
    const root = $('aurumLeaderboardRows');
    if (root) root.innerHTML = html;
  }

  function setSummary(rows, myRow) {
    const topRows = rows.filter(row => Number(row.rank_position) <= 50);
    $('aurumLbCount').textContent = String(topRows.length);
    $('aurumLbMyRank').textContent = myRow ? '#' + Number(myRow.rank_position).toLocaleString('ru-RU') : '—';
    $('aurumLbMyWorth').textContent = myRow ? money(myRow.net_worth) : '—';
    $('aurumLbTrades').textContent = topRows.reduce((sum, row) => sum + (Number(row.trade_count) || 0), 0).toLocaleString('ru-RU');
  }

  function renderRows(rows, myRow) {
    const topRows = rows.filter(row => Number(row.rank_position) <= 50);
    const myRank = myRow ? Number(myRow.rank_position) || 0 : 0;
    const ownOutsideTop = !!myRow && myRank > 50;
    if (!topRows.length && !ownOutsideTop) {
      message('<div class="aurum-lb-empty">Пока никто не включил публичное участие.<br>Станьте первым игроком в рейтинге AURUM.</div>');
      return;
    }
    const rowHtml = row => {
      const rank = Number(row.rank_position) || 0;
      const own = !!myRow && row.username === myRow.username;
      return '<div class="aurum-lb-row' + (own ? ' is-me' : '') + '">' +
        '<div class="aurum-lb-place' + (rank <= 3 ? ' top' : '') + '">#' + rank + '</div>' +
        '<div><div class="aurum-lb-name">' + esc(row.username) + '</div><div class="aurum-lb-sub">' + (own ? 'Ваш профиль' : 'Игрок AURUM') + '</div></div>' +
        '<div class="aurum-lb-value">' + money(row.net_worth) + '<span class="aurum-lb-label">КАПИТАЛ</span></div>' +
        '<div class="aurum-lb-count">' + (Number(row.trade_count) || 0).toLocaleString('ru-RU') + '<span class="aurum-lb-label">СДЕЛКИ</span></div>' +
      '</div>';
    };
    const topHtml = topRows.length
      ? '<div class="aurum-lb-list">' + topRows.map(rowHtml).join('') + '</div>'
      : '';
    const ownHtml = ownOutsideTop
      ? '<div class="aurum-lb-own-result"><div class="aurum-lb-sub" style="font-weight:800;margin-bottom:8px">ВАШ РЕЗУЛЬТАТ</div>' + rowHtml(myRow) + '</div>'
      : '';
    message(topHtml + ownHtml);
  }

  async function render() {
    const root = $('aurumLeaderboardRows');
    if (!root || loading) return;
    refreshQueued = false;
    lastRealtimeRefresh = Date.now();
    const community = window.AurumCommunity;
    if (!community || !community.db) {
      message('<div class="aurum-lb-empty">Сервис аккаунтов ещё загружается. Повторите попытку через несколько секунд.</div>');
      return;
    }
    const user = community.getUser();
    if (!user) {
      enabled = false;
      $('aurumLeaderboardToggle').disabled = true;
      $('aurumLeaderboardToggle').textContent = 'Войти в аккаунт';
      $('aurumLbPrivacyNote').textContent = 'Для участия в рейтинге необходимо войти в аккаунт.';
      $('aurumLbCount').textContent = '—';
      $('aurumLbMyRank').textContent = '—';
      $('aurumLbMyWorth').textContent = '—';
      $('aurumLbTrades').textContent = '—';
      message('<div class="aurum-lb-empty">Войдите в AURUM, чтобы просматривать рейтинг и управлять публичностью профиля.<br><button class="btn btn-soft-gold btn-sm" id="aurumLbLogin" type="button" style="margin-top:12px">Войти / создать аккаунт</button></div>');
      const login = $('aurumLbLogin');
      if (login) login.addEventListener('click', () => community.openAccount());
      return;
    }

    loading = true;
    $('aurumLeaderboardToggle').disabled = true;
    $('aurumLeaderboardRefresh').disabled = true;
    $('aurumLeaderboardRefresh').textContent = 'Загрузка…';
    try {
      const [profileResult, leaderboardResult] = await Promise.all([
        community.db.from('aurum_profiles').select('username,leaderboard_public').eq('user_id', user.id).maybeSingle(),
        community.db.rpc('aurum_get_leaderboard', {p_limit:50})
      ]);
      if (profileResult.error) throw profileResult.error;
      if (leaderboardResult.error) throw leaderboardResult.error;
      const profile = profileResult.data || {};
      enabled = profile.leaderboard_public === true;
      lastRows = leaderboardResult.data || [];
      const myRow = enabled ? lastRows.find(row => row.username === profile.username) || null : null;
      $('aurumLeaderboardToggle').textContent = enabled ? 'Скрыть профиль из рейтинга' : 'Участвовать в рейтинге';
      $('aurumLeaderboardToggle').className = enabled ? 'btn btn-ghost btn-sm' : 'btn btn-soft-gold btn-sm';
      $('aurumLbPrivacyNote').textContent = enabled
        ? 'Ваш ник, общий капитал и количество сделок видны участникам. Портфель и баланс по отдельности скрыты.'
        : 'Участие выключено. Ник и агрегированный капитал не показываются в публичном рейтинге.';
      setSummary(lastRows, myRow);
      renderRows(lastRows, myRow);
      const status = $('aurumLeaderboardUpdated');
      if (status) status.textContent = 'Обновлено ' + new Date().toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'});
    } catch (error) {
      message('<div class="aurum-lb-empty">Не удалось загрузить рейтинг: ' + esc(error && error.message || 'ошибка сервера') + '</div>');
    } finally {
      loading = false;
      $('aurumLeaderboardToggle').disabled = false;
      $('aurumLeaderboardRefresh').disabled = false;
      $('aurumLeaderboardRefresh').textContent = 'Обновить';
      if (refreshQueued && leaderboardIsActive()) scheduleRealtimeRefresh();
    }
  }

  async function toggle() {
    const community = window.AurumCommunity;
    const user = community && community.getUser();
    if (!user || loading) return;
    loading = true;
    $('aurumLeaderboardToggle').disabled = true;
    try {
      const result = await community.db.from('aurum_profiles')
        .update({leaderboard_public: !enabled})
        .eq('user_id', user.id)
        .select('leaderboard_public')
        .single();
      if (result.error) throw result.error;
      enabled = result.data.leaderboard_public === true;
      if (typeof window.toast === 'function') {
        window.toast(enabled ? 'Публичный профиль включён' : 'Профиль скрыт', enabled ? 'Вы появились в рейтинге AURUM.' : 'Ваш профиль больше не отображается в рейтинге.', 'success', 'users');
      }
    } catch (error) {
      if (typeof window.toast === 'function') window.toast('Не удалось изменить настройки', String(error && error.message || error), 'error', 'warn');
    } finally {
      loading = false;
      await render();
    }
  }

  function init() {
    styles();
    const toggleButton = $('aurumLeaderboardToggle');
    const refreshButton = $('aurumLeaderboardRefresh');
    if (toggleButton) toggleButton.addEventListener('click', toggle);
    if (refreshButton) refreshButton.addEventListener('click', render);
    const community = window.AurumCommunity;
    if (community && community.db) connectRealtime(community.db);
    window.addEventListener('aurum-auth-change', () => {
      if (community && community.db) connectRealtime(community.db);
      if ($('panel-leaderboard') && $('panel-leaderboard').classList.contains('active')) render();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && leaderboardIsActive() && (refreshQueued || Date.now() - lastRealtimeRefresh > 15000)) {
        refreshQueued = false;
        lastRealtimeRefresh = Date.now();
        render();
      }
    });
    window.addEventListener('focus', () => {
      if (leaderboardIsActive() && Date.now() - lastRealtimeRefresh > 15000) {
        lastRealtimeRefresh = Date.now();
        render();
      }
    });
    if ($('panel-leaderboard') && $('panel-leaderboard').classList.contains('active')) render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
  window.AurumLeaderboard = {render};
})();