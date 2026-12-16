/* AURUM community accounts and shared coin directory. */
(() => {
  'use strict';
  const db = window.supabase.createClient(
    'https://cqvjdspcahblvpiqugcv.supabase.co',
    'sb_publishable_zvphrXMmni27BQHJ5JZk5Q_ABNr7SvD',
    { auth: { persistSession: true, autoRefreshToken: true } }
  );
  const DOMAIN = 'users.aurum.exchange';
  const GLYPHS = { coin:'◉', diamond:'◆', rocket:'➤', star:'✦', flame:'♨', bolt:'ϟ' };
  const COLORS = ['#F5C542','#2BD9A2','#7B8CF5','#FF7A9C','#FF8A4C','#B99CFF','#47D7EA'];
  let user = null, profile = null, busy = false, channel = null, coins = [], announcedUserId = null;
  // WHY: every community token gets its own visible market sparkline, including tokens owned by other players.
  const communitySparkCharts = new Map();
  const communitySparkHistory = new Map();
  let communitySparkLastFetch = 0, communitySparkFetch = null;
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const emailFor = name => name.toLowerCase() + '@' + DOMAIN;
  const notify = (title, message, type) => {
    if (typeof window.toast === 'function') window.toast(title, message, type || 'info', 'users');
    else console.log(title, message);
  };
  const modal = html => window.openModal ? window.openModal(html, false) : null;
  const close = () => window.closeModal && window.closeModal();

  function mount() {
    const header = document.querySelector('.header-row');
    const level = header && header.querySelector('.level-box');
    const levelHead = level && level.querySelector('.level-head');
    if (levelHead && !$('aurumAccountButton')) {
      const b = document.createElement('button');
      b.id = 'aurumAccountButton'; b.type = 'button';
      b.className = 'btn btn-ghost btn-xs'; b.style.cssText = 'flex:none;white-space:nowrap;padding:2px 6px;min-height:20px;font-size:9px;line-height:1';
      b.textContent = 'Войти'; b.addEventListener('click', account);
      levelHead.append(b);
    }
    const market = $('marketGrid') && $('marketGrid').closest('.section-block');
    if (market && !$('aurumCommunitySection')) {
      const section = document.createElement('section');
      section.id = 'aurumCommunitySection'; section.className = 'section-block';
      // WHY: community coins are rendered inside the main market grid; keep this compact host for creation and the shared order book.
      section.innerHTML = '<div class="section-head"><div class="section-title"><span style="color:var(--gold);margin-right:7px">✦</span>Монеты сообщества</div><div style="display:flex;gap:9px;align-items:center;flex-wrap:wrap"><span class="section-note" id="aurumCommunityCount">0 токенов</span><button class="btn btn-soft-gold btn-sm" id="aurumCreateCoin">＋ Создать монету</button></div></div><div class="market-grid" id="aurumCommunityGrid" style="display:none" aria-hidden="true"></div>';
      market.insertAdjacentElement('afterend', section);
      $('aurumCreateCoin').addEventListener('click', createCoinDialog);
    }
  }

  function setButton() {
    const b = $('aurumAccountButton');
    if (!b) return;
    b.textContent = user ? ((profile && profile.username) || 'Аккаунт') : 'Войти';
    b.classList.toggle('btn-soft-gold', !!user);
  }

  async function loadProfile() {
    if (!user) { profile = null; setButton(); return; }
    const r = await db.from('aurum_profiles').select('user_id,username').eq('user_id', user.id).maybeSingle();
    profile = r.data || { user_id:user.id, username:(user.user_metadata && user.user_metadata.username) || 'Игрок' };
    if (r.error) console.warn('AURUM profile:', r.error.message);
    setButton();
  }

  function authDialog(mode, message) {
    const register = mode !== 'login';
    modal('<div class="modal-icon">'+(register?'✦':'◉')+'</div><h3 id="modalTitle">'+(register?'Создать аккаунт':'Войти в AURUM')+'</h3><p>Имя пользователя и пароль. Email вводить не нужно.</p>'+
      '<form id="aurumAuthForm" autocomplete="on"><div style="margin:14px 0"><label class="form-label" for="aurumUsername">Имя пользователя</label><input class="text-input" id="aurumUsername" minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" autocomplete="username" placeholder="trader_01" required></div>'+
      '<div style="margin:14px 0"><label class="form-label" for="aurumPassword">Пароль</label><input class="text-input" id="aurumPassword" type="password" minlength="8" autocomplete="'+(register?'new-password':'current-password')+'" placeholder="Минимум 8 символов" required></div>'+
      (message?'<div class="info-note" style="margin:10px 0;color:var(--red)">'+esc(message)+'</div>':'')+
      '<div class="modal-actions"><button class="btn btn-gold" type="submit" id="aurumAuthSubmit">'+(register?'Зарегистрироваться':'Войти')+'</button><button class="btn btn-ghost" type="button" id="aurumAuthToggle">'+(register?'Уже есть аккаунт':'Создать аккаунт')+'</button></div></form>'+
      '<p class="hint-line" style="margin-top:12px">Для режима «имя + пароль» в Supabase нужно выключить Auth → Providers → Email → Confirm email. Внутренний email используется только как технический идентификатор.</p>');
    $('aurumAuthToggle').onclick = () => authDialog(register?'login':'register');
    $('aurumAuthForm').onsubmit = e => submitAuth(e, register?'register':'login');
    $('aurumUsername').focus();
  }

  function account() {
    if (!user) return authDialog('register');
    modal('<div class="modal-icon">◉</div><h3 id="modalTitle">Аккаунт AURUM</h3><p>Вы вошли как <strong class="gold">'+esc(profile && profile.username)+'</strong>.</p><div class="info-note">Ваши монеты публикуются в общем каталоге и видны всем игрокам.</div><div class="modal-actions"><button class="btn btn-ghost" id="aurumSignOut" type="button">Выйти</button><button class="btn btn-gold" id="aurumAccountClose" type="button">Закрыть</button></div>');
    $('aurumSignOut').onclick = async () => {
      const button = $('aurumSignOut');
      if (button) { button.disabled = true; button.textContent = 'Сохраняем…'; }
      let cloudSaved = true;
      try {
        if (window.AurumGameBridge && window.AurumGameBridge.prepareSignOut) {
          const result = await window.AurumGameBridge.prepareSignOut();
          cloudSaved = !!(result.progressSaved && result.balanceSaved);
        } else if (window.AurumGameBridge && window.AurumGameBridge.saveLocalProgress) {
          window.AurumGameBridge.saveLocalProgress();
        }
      } catch (error) {
        cloudSaved = false;
        console.warn('AURUM sign-out save:', error && error.message || error);
      }
      // WHY: sign-out must not be held hostage by a temporary cloud/network failure; a per-account local recovery copy is kept first.
      const r = await db.auth.signOut({ scope: 'local' });
      if (r.error) {
        if (button) { button.disabled = false; button.textContent = 'Выйти'; }
        notify('Ошибка выхода',r.error.message,'error');
      } else {
        close();
        notify(cloudSaved ? 'Вы вышли' : 'Вы вышли · локальная копия сохранена',
          cloudSaved ? 'Сессия завершена, облачный прогресс синхронизирован.' : 'Сессия завершена. Несинхронизированные изменения сохранены на этом устройстве и будут восстановлены при следующем входе.',
          cloudSaved ? 'success' : 'info');
      }
    };
    $('aurumAccountClose').onclick = close;
  }

  async function submitAuth(event, mode) {
    event.preventDefault();
    if (busy) return;
    const name = $('aurumUsername').value.trim().toLowerCase();
    const password = $('aurumPassword').value;
    if (!/^[a-z0-9_]{3,20}$/.test(name)) return authDialog(mode,'Имя: 3–20 символов, латинские буквы, цифры и _.');
    if (password.length < 8) return authDialog(mode,'Пароль должен содержать не менее 8 символов.');
    busy = true;
    const button = $('aurumAuthSubmit'); button.disabled = true; button.textContent = 'Подождите…';
    try {
      let result;
      if (mode === 'register') {
        const exists = await db.from('aurum_profiles').select('user_id').eq('username',name).maybeSingle();
        if (exists.error) throw exists.error;
        if (exists.data) throw new Error('Это имя уже занято.');
        result = await db.auth.signUp({ email:emailFor(name), password, options:{ data:{ username:name } } });
        if (result.error) throw result.error;
        if (!result.data.session) {
          authDialog('register','Supabase сейчас требует подтверждение email. Сначала выключите Auth → Providers → Email → Confirm email. Если эта попытка уже создала неподтверждённого пользователя, удалите его в Auth → Users и затем зарегистрируйтесь снова.');
          return;
        }
        user = result.data.user;
        const p = await db.from('aurum_profiles').upsert({user_id:user.id,username:name},{onConflict:'user_id'});
        if (p.error) throw p.error;
      } else {
        result = await db.auth.signInWithPassword({email:emailFor(name),password});
        if (result.error) throw result.error;
        user = result.data.user;
      }
      await loadProfile(); close(); await refresh();
      notify(mode==='register'?'Аккаунт создан':'Вход выполнен','Добро пожаловать, '+name+'.','success');
    } catch (error) {
      authDialog(mode,error.message || 'Не удалось выполнить запрос.');
    } finally { busy = false; }
  }

  function createCoinDialog() {
    if (!user) return authDialog('register','Чтобы публиковать монеты, сначала создайте аккаунт или войдите.');
    modal('<div class="modal-icon">✦</div><h3 id="modalTitle">Новая монета</h3><p>Монета сразу появится в общем каталоге AURUM. Создатель получает 1 000 000 стартовых монет для продажи на общем рынке.</p><form id="aurumCoinForm" autocomplete="off">'+
      '<div style="margin:14px 0"><label class="form-label" for="aurumCoinName">Название</label><input class="text-input" id="aurumCoinName" minlength="2" maxlength="32" placeholder="Aurum Gold" required></div>'+
      '<div style="margin:14px 0"><label class="form-label" for="aurumCoinTicker">Тикер (3–5 символов)</label><input class="text-input" id="aurumCoinTicker" minlength="3" maxlength="5" pattern="[A-Za-z0-9]{3,5}" placeholder="AUR" style="text-transform:uppercase" required></div>'+
      '<div style="margin:14px 0"><label class="form-label" for="aurumCoinGlyph">Знак</label><select class="text-input" id="aurumCoinGlyph">'+Object.keys(GLYPHS).map(k=>'<option value="'+k+'">'+GLYPHS[k]+' '+k+'</option>').join('')+'</select></div>'+
      '<div style="margin:14px 0"><label class="form-label" for="aurumCoinColor">Цвет</label><select class="text-input" id="aurumCoinColor">'+COLORS.map(c=>'<option value="'+c+'">'+c+'</option>').join('')+'</select></div>'+
      '<div class="modal-actions"><button class="btn btn-gold" type="submit" id="aurumCoinSubmit">Опубликовать · $0.10</button><button class="btn btn-ghost" type="button" id="aurumCoinCancel">Отмена</button></div></form>');
    $('aurumCoinCancel').onclick = close;
    $('aurumCoinForm').onsubmit = submitCoin;
  }

  async function submitCoin(event) {
    event.preventDefault();
    if (busy || !user) return;
    const name=$('aurumCoinName').value.trim(), ticker=$('aurumCoinTicker').value.trim().toUpperCase();
    const glyph=$('aurumCoinGlyph').value, color=$('aurumCoinColor').value;
    if (name.length<2 || name.length>32 || !/^[A-Z0-9]{3,5}$/.test(ticker)) return;
    busy=true; $('aurumCoinSubmit').disabled=true; $('aurumCoinSubmit').textContent='Публикация…';
    try {
      const r=await db.from('aurum_coins').insert({owner_id:user.id,name,ticker,glyph,color})
        .select('id,price,total_supply').single();
      if(r.error) throw r.error;
      // WHY: list the creator's initial supply for sale so other players can actually buy the newly published token.
      const seedOrder=await db.rpc('aurum_place_order',{
        p_coin_id:r.data.id,p_side:'sell',p_limit_price:Number(r.data.price)||0.10,
        p_quantity:Number(r.data.total_supply)||1000000,p_request_id:crypto.randomUUID()
      });
      await refresh(); close();
      if(seedOrder.error) {
        console.warn('AURUM initial community liquidity:',seedOrder.error.message);
        notify('Монета опубликована','Стартовая заявка продавца не выставилась: '+seedOrder.error.message,'error');
      } else {
        notify('Монета опубликована',name+' ('+ticker+') добавлена в общий рынок. Стартовая ликвидность выставлена.','success');
      }
    } catch(error) {
      $('aurumCoinSubmit').disabled=false; $('aurumCoinSubmit').textContent='Опубликовать · $0.10';
      notify('Не удалось создать монету',error.message || 'Проверьте данные.','error');
    } finally { busy=false; }
  }

  // WHY: simulator-created tokens must be published once to the shared Supabase directory, not kept only in one player's local save.
  async function publishLocalCoin(details) {
    if (!user) throw new Error('Войдите в аккаунт, чтобы опубликовать монету в общем каталоге.');
    const name=String(details.name||'').trim();
    const ticker=String(details.ticker||'').trim().toUpperCase();
    const glyph=GLYPHS[details.glyph] ? details.glyph : 'coin';
    const color=/^#[0-9A-Fa-f]{6}$/.test(details.color||'') ? details.color : '#F5C542';
    if(name.length<2 || name.length>32 || !/^[A-Z0-9]{3,5}$/.test(ticker)) throw new Error('Проверьте название и тикер монеты.');
    let existing=await db.from('aurum_coins').select('id,price,total_supply,owner_id,name,ticker').eq('owner_id',user.id).eq('ticker',ticker).maybeSingle();
    if(existing.error) throw existing.error;
    let coin=existing.data;
    if(!coin) {
      const created=await db.from('aurum_coins').insert({owner_id:user.id,name,ticker,glyph,color})
        .select('id,price,total_supply,owner_id,name,ticker').single();
      if(created.error) throw created.error;
      coin=created.data;
    }
    // WHY: the initial supply must have a shared sell order so other players can buy the token immediately.
    const openOrder=await db.from('aurum_orders').select('id').eq('coin_id',coin.id).eq('user_id',user.id).eq('side','sell').eq('status','open').gt('remaining',0).limit(1);
    if(openOrder.error) throw openOrder.error;
    let liquidityError=null;
    if(!openOrder.data || !openOrder.data.length) {
      const seeded=await db.rpc('aurum_place_order',{
        p_coin_id:coin.id,p_side:'sell',p_limit_price:Number(coin.price)||0.10,
        p_quantity:Number(coin.total_supply)||1000000,p_request_id:crypto.randomUUID()
      });
      if(seeded.error) liquidityError=seeded.error;
    }
    await refresh();
    return {coin,liquidityError};
  }

  async function refresh() {
    // WHY: do not depend on the optional community-section mount; the unified market grid is the source of truth.
    const communityGrid=$('aurumCommunityGrid');
    const results=await Promise.all([
      db.from('aurum_coins').select('id,owner_id,name,ticker,glyph,color,price,change_24,created_at').order('created_at',{ascending:false}),
      db.from('aurum_profiles').select('user_id,username')
    ]);
    const r=results[0], p=results[1];
    if(r.error) {
      console.error('AURUM community coin query failed:',r.error.message);
      if(communityGrid) communityGrid.innerHTML='<div class="glass" style="padding:18px;color:var(--red)">'+esc(r.error.message)+'</div>';
      return;
    }
    const names=new Map((p.data||[]).map(x=>[x.user_id,x.username]));
    coins=(r.data||[]).map(c=>Object.assign({},c,{owner_name:names.get(c.owner_id)||'Игрок AURUM'}));
    const count=$('aurumCommunityCount');
    if(count) count.textContent=coins.length+' токенов';
    if(communityGrid) communityGrid.innerHTML=coins.length?coins.map(c=>{
      const change=Number(c.change_24)||0, direction=change>0?'up':change<0?'down':'flat';
      return '<article class="coin-card" style="--c:'+esc(c.color)+'" data-community-coin="'+esc(c.id)+'"><div class="coin-card-head"><div class="coin-id"><div class="asset-avatar sm" style="--c:'+esc(c.color)+'"><span style="font-size:19px;color:var(--text)">'+(GLYPHS[c.glyph]||'◉')+'</span></div><div class="coin-id-text"><div class="coin-title">'+esc(c.name)+'</div><span class="ticker-pill">'+esc(c.ticker)+'</span></div></div><span class="change '+direction+'">'+(change>=0?'+':'')+change.toFixed(2)+'%</span></div><div class="coin-card-price">'+Number(c.price).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:6})+'</div><div class="coin-card-bottom"><span class="volume-label">создатель · '+esc(c.owner_name)+'</span><span class="volume-label">'+new Date(c.created_at).toLocaleDateString('ru-RU')+'</span></div><div class="coin-card-actions"><span class="badge green">ОБЩИЙ ЛИСТИНГ</span>'+(user&&user.id===c.owner_id?'<span class="badge gold">ВАША</span>':'')+'<button class="btn btn-ghost btn-xs" type="button" data-shared-trade="'+esc(c.id)+'">Торговать</button></div></article>';
    }).join(''):'<div class="glass" style="padding:20px;color:var(--muted);grid-column:1/-1">Пока нет пользовательских монет. Создайте первую — она появится здесь у всех игроков.</div>';
    renderExchangeCoins();
  }

  function renderCommunitySparklines() {
    if(!window.Chart) return;
    communitySparkCharts.forEach(chart=>chart.destroy());
    communitySparkCharts.clear();
    coins.forEach(c=>{
      const canvas=$('community-spark-'+c.id);
      if(!canvas) return;
      const history=communitySparkHistory.get(c.id)||[];
      const points=history.slice(-48).map(row=>({price:Number(row.price),time:row.recorded_at})).filter(row=>Number.isFinite(row.price)&&row.price>0);
      if(!points.length) points.push({price:Number(c.price)||0.1,time:c.created_at||new Date().toISOString()});
      const last=points[points.length-1];
      if(Math.abs(last.price-Number(c.price))>1e-12) points.push({price:Number(c.price)||0.1,time:new Date().toISOString()});
      const color=/^#[0-9A-Fa-f]{6}$/.test(c.color||'')?c.color:'#F5C542';
      const chart=new Chart(canvas.getContext('2d'),{
        type:'line',
        data:{
          labels:points.map(point=>new Date(point.time).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})),
          datasets:[{label:c.ticker,data:points.map(point=>point.price),borderColor:color,backgroundColor:color+'20',borderWidth:2,pointRadius:points.length===1?2:0,pointHoverRadius:3,tension:.32,fill:true}]
        },
        options:{
          responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},
          plugins:{legend:{display:false},tooltip:{displayColors:false,callbacks:{label:function(context){return Number(context.parsed.y).toFixed(8)+' '+c.ticker;}}}},
          scales:{x:{display:false},y:{display:false}}
        }
      });
      communitySparkCharts.set(c.id,chart);
    });
  }

  async function loadCommunitySparkHistory(force) {
    if(!coins.length || !window.Chart) return;
    if(communitySparkFetch) return communitySparkFetch;
    if(!force && Date.now()-communitySparkLastFetch<20000) return;
    const snapshot=coins.map(c=>({id:c.id}));
    communitySparkFetch=(async()=>{
      try{
        const result=await db.from('aurum_price_history').select('coin_id,price,recorded_at')
          .in('coin_id',snapshot.map(c=>c.id)).order('recorded_at',{ascending:true}).limit(2000);
        if(result.error) throw result.error;
        const grouped=new Map();
        (result.data||[]).forEach(row=>{
          if(!grouped.has(row.coin_id)) grouped.set(row.coin_id,[]);
          grouped.get(row.coin_id).push(row);
        });
        snapshot.forEach(c=>communitySparkHistory.set(c.id,grouped.get(c.id)||[]));
        communitySparkLastFetch=Date.now();
        renderCommunitySparklines();
      }catch(error){
        console.warn('AURUM community coin charts:',error.message||error);
      }finally{communitySparkFetch=null;}
    })();
    return communitySparkFetch;
  }

  function renderExchangeCoins() {
    const grid=$('marketGrid');
    if(!grid) return;
    communitySparkCharts.forEach(chart=>chart.destroy());
    communitySparkCharts.clear();
    grid.querySelectorAll('[data-community-exchange-coin]').forEach(node=>node.remove());
    if(!coins.length) return;
    coins.forEach(c=>{
      const change=Number(c.change_24)||0;
      const direction=change>0?'up':change<0?'down':'flat';
      const coinPrice=Number(c.price)||0;
      const owner=user&&user.id===c.owner_id;
      const card=document.createElement('div');
      card.className='coin-card community-market-card';
      card.dataset.communityExchangeCoin=c.id;
      card.style.setProperty('--c',c.color||'#F5C542');
      card.innerHTML=
        '<div class="coin-card-head"><div class="coin-id"><div class="asset-avatar sm" style="--c:'+esc(c.color||'#F5C542')+'"><span style="font-size:19px;color:var(--text)">'+(GLYPHS[c.glyph]||'◉')+'</span></div><div class="coin-id-text"><div class="coin-title">'+esc(c.name)+'</div><span class="ticker-pill">'+esc(c.ticker)+'</span></div></div><span class="change '+direction+'">'+(change>=0?'+':'')+change.toFixed(2)+'%</span></div>' +
        '<div class="coin-card-price">'+coinPrice.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:8})+'</div>' +
        '<div class="spark-wrap" aria-label="График '+esc(c.name)+'"><canvas id="community-spark-'+esc(c.id)+'" role="img" aria-label="История цены '+esc(c.ticker)+'"></canvas></div>' +
        '<div class="coin-card-bottom"><span class="volume-label">создатель · '+esc(c.owner_name||'Игрок AURUM')+'</span><span class="volume-label">общий рынок</span></div>' +
        '<div class="coin-card-actions">'+(owner?'<span class="badge gold">ВАША</span>':'<span class="badge green">СООБЩЕСТВО</span>') +
        '<button class="btn btn-ghost btn-xs" type="button" data-shared-chart="'+esc(c.id)+'">График</button>' +
        (owner?'':'<button class="btn btn-green btn-xs" type="button" data-shared-trade="'+esc(c.id)+'" data-sm-request-side="buy">Купить</button>') +
        '<button class="btn btn-red btn-xs" type="button" data-shared-trade="'+esc(c.id)+'" data-sm-request-side="sell">Продать</button></div>';
      grid.appendChild(card);
    });
    const count=$('marketCount');
    if(count) count.textContent=grid.querySelectorAll('.coin-card').length+' активов';
    // WHY: show a mini price chart on every community asset card, regardless of who created it.
    renderCommunitySparklines();
    loadCommunitySparkHistory(false);
  }
  function announceAuthChange() {
    const id=user ? user.id : null;
    if(id===announcedUserId)return;
    announcedUserId=id;
    window.dispatchEvent(new CustomEvent('aurum-auth-change',{detail:{user}}));
  }

  async function init() {
    mount();
    const r=await db.auth.getSession(); user=r.data.session ? r.data.session.user : null;
    await loadProfile(); await refresh();
    // WHY: the shared directory must recover even when a browser misses a Realtime event.
    channel=db.channel('aurum-community-coins')
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_coins'},refresh)
      .subscribe((status,error)=>{
        if(status==='SUBSCRIBED') refresh();
        else if(error || status==='CHANNEL_ERROR' || status==='TIMED_OUT') console.warn('AURUM community realtime:',error||status);
      });
    announceAuthChange();
    db.auth.onAuthStateChange((_event,session)=>{
      user=session ? session.user : null;
      setTimeout(async()=>{await loadProfile(); await refresh(); announceAuthChange();},0);
    });
    // WHY: polling and focus refresh keep player-created coins visible across accounts if realtime delivery is delayed.
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh();});
    setInterval(()=>{if(!document.hidden) refresh();},10000);
    window.addEventListener('load',()=>refresh(),{once:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
  window.AurumCommunity={refresh,openAccount:account,openCreateCoin:createCoinDialog,renderExchangeCoins,publishLocalCoin,db,getUser:()=>user};
})();+Number(context.parsed.y).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:8})+' · '+c.ticker}}},scales:{x:{display:false},y:{display:false}},elements:{line:{capBezierPoints:true}}}
      });
      communitySparkCharts.set(c.id,chart);
    });
  }

  async function loadCommunitySparkHistory(force) {
    if(!coins.length || !window.Chart) return;
    if(communitySparkFetch) return communitySparkFetch;
    if(!force && Date.now()-communitySparkLastFetch<20000) return;
    const snapshot=coins.map(c=>({id:c.id}));
    communitySparkFetch=(async()=>{
      try{
        const ids=snapshot.map(c=>c.id);
        const result=await db.from('aurum_price_history').select('coin_id,price,recorded_at')
          .in('coin_id',ids).order('recorded_at',{ascending:true}).limit(2000);
        if(result.error) throw result.error;
        const grouped=new Map();
        (result.data||[]).forEach(row=>{
          if(!grouped.has(row.coin_id)) grouped.set(row.coin_id,[]);
          grouped.get(row.coin_id).push(row);
        });
        snapshot.forEach(c=>communitySparkHistory.set(c.id,grouped.get(c.id)||[]));
        communitySparkLastFetch=Date.now();
        renderCommunitySparklines();
      }catch(error){
        console.warn('AURUM community coin charts:',error.message||error);
      }finally{communitySparkFetch=null;}
    })();
    return communitySparkFetch;
  }

  function renderExchangeCoins() {
    const grid=$('marketGrid');
    if(!grid) return;
    communitySparkCharts.forEach(chart=>chart.destroy());
    communitySparkCharts.clear();
    grid.querySelectorAll('[data-community-exchange-coin]').forEach(node=>node.remove());
    if(!coins.length) return;
    coins.forEach(c=>{
      const change=Number(c.change_24)||0;
      const direction=change>0?'up':change<0?'down':'flat';
      const price=Number(c.price)||0;
      const owner=user&&user.id===c.owner_id;
      const card=document.createElement('div');
      card.className='coin-card community-market-card';
      card.dataset.communityExchangeCoin=c.id;
      card.style.setProperty('--c',c.color||'#F5C542');
      card.innerHTML=
        '<div class="coin-card-head"><div class="coin-id"><div class="asset-avatar sm" style="--c:'+esc(c.color||'#F5C542')+'"><span style="font-size:19px;color:var(--text)">'+(GLYPHS[c.glyph]||'◉')+'</span></div><div class="coin-id-text"><div class="coin-title">'+esc(c.name)+'</div><span class="ticker-pill">'+esc(c.ticker)+'</span></div></div><span class="change '+direction+'">'+(change>=0?'+':'')+change.toFixed(2)+'%</span></div>'+
        '<div class="coin-card-price">'+price.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:8})+'</div>'+
        '<div class="coin-card-bottom"><span class="volume-label">создатель · '+esc(c.owner_name||'Игрок AURUM')+'</span><span class="volume-label">общий рынок</span></div>'+
        '<div class="coin-card-actions">'+(owner?'<span class="badge gold">ВАША</span>':'<span class="badge green">СООБЩЕСТВО</span>')+
        '<button class="btn btn-ghost btn-xs" type="button" data-shared-chart="'+esc(c.id)+'">График</button>'+
        (owner?'':'<button class="btn btn-green btn-xs" type="button" data-shared-trade="'+esc(c.id)+'" data-sm-request-side="buy">Купить</button>')+
        '<button class="btn btn-red btn-xs" type="button" data-shared-trade="'+esc(c.id)+'" data-sm-request-side="sell">Продать</button></div>';
      grid.appendChild(card);
    });
    const count=$('marketCount');
    if(count) count.textContent=grid.querySelectorAll('.coin-card').length+' активов';
  }

  function announceAuthChange() {
    const id=user ? user.id : null;
    if(id===announcedUserId)return;
    announcedUserId=id;
    window.dispatchEvent(new CustomEvent('aurum-auth-change',{detail:{user}}));
  }

  async function init() {
    mount();
    const r=await db.auth.getSession(); user=r.data.session ? r.data.session.user : null;
    await loadProfile(); await refresh();
    // WHY: the shared directory must recover even when a browser misses a Realtime event.
    channel=db.channel('aurum-community-coins')
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_coins'},refresh)
      .subscribe((status,error)=>{
        if(status==='SUBSCRIBED') refresh();
        else if(error || status==='CHANNEL_ERROR' || status==='TIMED_OUT') console.warn('AURUM community realtime:',error||status);
      });
    announceAuthChange();
    db.auth.onAuthStateChange((_event,session)=>{
      user=session ? session.user : null;
      setTimeout(async()=>{await loadProfile(); await refresh(); announceAuthChange();},0);
    });
    // WHY: polling and focus refresh keep player-created coins visible across accounts if realtime delivery is delayed.
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh();});
    setInterval(()=>{if(!document.hidden) refresh();},10000);
    window.addEventListener('load',()=>refresh(),{once:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
  window.AurumCommunity={refresh,openAccount:account,openCreateCoin:createCoinDialog,renderExchangeCoins,publishLocalCoin,db,getUser:()=>user};
})();