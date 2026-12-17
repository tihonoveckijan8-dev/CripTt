/* AURUM shared user-to-user limit order book. */
(() => {
  'use strict';
  const api = () => window.AurumCommunity;
  let db = null, user = null, coins = [], selectedCoinId = null;
  let orders = [], trades = [], profiles = new Map(), wallet = null, positions = [];
  let channel = null, refreshTimer = null, busy = false, side = 'buy';
  let priceChart = null, chartRange = '24h', chartRequest = 0;
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => '$' + Number(value || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6});
  const qty = value => Number(value || 0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:8});
  const price = value => '$' + Number(value || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:8});
  const notify = (title,message,type) => {
    if (typeof window.toast === 'function') window.toast(title,message,type || 'info','exchange');
  };
  function injectStyles() {
    if ($('aurumSharedMarketStyles')) return;
    const style=document.createElement('style');
    style.id='aurumSharedMarketStyles';
    style.textContent=[
      '.aurum-sm-wrap{margin-top:18px;display:grid;gap:12px}',
      '.aurum-sm-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}',
      '.aurum-sm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '.aurum-sm-top{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:12px}',
      '.aurum-sm-card{padding:16px;min-width:0}',
      '.aurum-sm-card-title{font-size:12px;font-weight:800;letter-spacing:.04em;margin-bottom:12px}',
      '.aurum-sm-wallet{font:700 24px var(--font-mono);color:var(--gold);margin:5px 0}',
      '.aurum-sm-muted{color:var(--muted);font-size:10px}',
      '.aurum-sm-formgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
      '.aurum-sm-formgrid .full{grid-column:1/-1}',
      '.aurum-sm-sides{display:flex;gap:7px}',
      '.aurum-sm-sides button{flex:1}',
      '.aurum-sm-book{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.aurum-sm-bookcol{min-width:0}',
      '.aurum-sm-bookhead{font-size:10px;font-weight:800;color:var(--muted);margin-bottom:7px}',
      '.aurum-sm-row{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.045);font:500 10px var(--font-mono);cursor:pointer}',
      '.aurum-sm-row:hover{background:rgba(255,255,255,.035)}',
      '.aurum-sm-ask{color:var(--red)} .aurum-sm-bid{color:var(--green)}',
      '.aurum-sm-list{display:grid;gap:7px}',
      '.aurum-sm-item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.045);font-size:10px}',
      '.aurum-sm-item-main{min-width:0;display:grid;gap:3px}',
      '.aurum-sm-scroll{max-height:290px;overflow:auto}',
      '.aurum-sm-empty{padding:12px 0;color:var(--muted);font-size:11px}',
      '.aurum-sm-balance-line{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:10px}',
      '.aurum-sm-positions{display:grid;gap:6px;margin-top:12px}',
      '.aurum-sm-chip{display:inline-flex;align-items:center;gap:5px;border-radius:99px;padding:4px 8px;background:rgba(255,255,255,.05);font-size:9px;color:var(--muted)}',
      '.aurum-sm-chart-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}',
      '.aurum-sm-chart-ranges{display:flex;gap:5px;flex-wrap:wrap}',
      '.aurum-sm-chart-ranges button{border:0;border-radius:7px;padding:6px 9px;background:rgba(255,255,255,.055);color:var(--muted);font:700 9px var(--font-body);cursor:pointer}',
      '.aurum-sm-chart-ranges button.active{background:rgba(245,197,66,.16);color:var(--gold)}',
      '.aurum-sm-chart-wrap{height:220px;position:relative;margin-top:14px}',
      '.aurum-sm-chart-meta{font:700 18px var(--font-mono);margin-top:10px}',
      '.aurum-sm-card-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
      '@media(max-width:760px){.aurum-sm-chart-wrap{height:190px}}',
      '@media(max-width:760px){.aurum-sm-top,.aurum-sm-grid{grid-template-columns:1fr}.aurum-sm-card{padding:13px}.aurum-sm-book{gap:8px}}',
      '@media(max-width:420px){.aurum-sm-formgrid{grid-template-columns:1fr}.aurum-sm-formgrid .full{grid-column:auto}}'
    ].join('');
    document.head.appendChild(style);
  }
  function mount() {
    const section=$('aurumCommunitySection');
    if(!section || $('aurumSharedMarket')) return;
    injectStyles();
    const wrap=document.createElement('div');
    wrap.id='aurumSharedMarket';
    wrap.className='aurum-sm-wrap';
    wrap.innerHTML=
      '<div class="aurum-sm-heading"><div><div class="section-title">Общий торговый терминал</div><div class="section-note">Лимитные заявки · исполнение между игроками · единая цена</div></div><span class="badge green" id="aurumSmStatus">ПОДКЛЮЧЕНИЕ</span></div>'+
      '<div class="aurum-sm-top">'+
        '<div class="glass aurum-sm-card"><div class="aurum-sm-card-title">ЕДИНЫЙ КОШЕЛЁК AURUM</div><div class="aurum-sm-muted">Баланс совпадает с основным симулятором и торговым терминалом.</div><div class="aurum-sm-wallet" id="aurumSmCash">—</div><div class="aurum-sm-muted" id="aurumSmLocked">Зарезервировано: —</div><div class="aurum-sm-balance-line"><span>Активных позиций</span><strong id="aurumSmPositionCount">0</strong></div><div class="aurum-sm-positions" id="aurumSmPositions"><div class="aurum-sm-empty">Войдите, чтобы открыть кошелёк.</div></div></div>'+
        '<form class="glass aurum-sm-card" id="aurumSmOrderForm"><div class="aurum-sm-card-title">НОВАЯ ЛИМИТНАЯ ЗАЯВКА</div>'+
          '<div class="aurum-sm-formgrid">'+
            '<div class="full"><label class="form-label" for="aurumSmCoin">Монета</label><select class="text-input" id="aurumSmCoin" required></select></div>'+
            '<div class="full"><span class="form-label">Сторона сделки</span><div class="aurum-sm-sides"><button class="btn btn-green btn-sm" type="button" data-sm-side="buy">Купить</button><button class="btn btn-ghost btn-sm" type="button" data-sm-side="sell">Продать</button></div></div>'+
            '<div><label class="form-label" for="aurumSmPrice">Цена за монету · USD</label><input class="text-input" id="aurumSmPrice" type="number" min="0.00000001" step="any" required placeholder="0.10"></div>'+
            '<div><label class="form-label" for="aurumSmQty">Количество</label><input class="text-input" id="aurumSmQty" type="number" min="0.00000001" step="any" required placeholder="100"></div>'+
            '<div class="full"><div class="aurum-sm-balance-line"><span>Объём заявки</span><strong id="aurumSmEstimate">—</strong></div><div class="aurum-sm-muted" id="aurumSmHint">Заявка исполнится по цене встречной заявки. Неисполненный остаток останется в стакане.</div></div>'+
            '<div class="full"><button class="btn btn-gold btn-block" type="submit" id="aurumSmSubmit">Разместить заявку</button></div>'+
          '</div></form>'+
      '</div>'+
      '<div class="glass aurum-sm-card" id="aurumSharedChartCard">'+
        '<div class="aurum-sm-chart-head"><div><div class="aurum-sm-card-title" style="margin-bottom:4px">ГРАФИК ЦЕНЫ <span class="aurum-sm-muted" id="aurumSmChartCoin"></span></div><div class="aurum-sm-muted">История реальных сделок на общем рынке</div></div>'+
          '<div class="aurum-sm-chart-ranges" id="aurumSmChartRanges"><button type="button" data-sm-chart-range="1h">1ч</button><button type="button" data-sm-chart-range="24h" class="active">24ч</button><button type="button" data-sm-chart-range="7d">7д</button><button type="button" data-sm-chart-range="all">Всё</button></div></div>'+
        '<div class="aurum-sm-chart-meta" id="aurumSmChartPrice">—</div><div class="aurum-sm-chart-wrap"><canvas id="aurumSmChart" aria-label="График цены выбранной пользовательской монеты"></canvas></div>'+
        '<div class="aurum-sm-muted" id="aurumSmChartNote" aria-live="polite">Выберите монету в списке или нажмите «График» на карточке актива.</div>'+
      '</div>'+
      '<div class="aurum-sm-grid">'+
        '<div class="glass aurum-sm-card"><div class="aurum-sm-card-title">СТАКАН ЗАЯВОК <span class="aurum-sm-muted" id="aurumSmBookCoin"></span></div><div class="aurum-sm-book"><div class="aurum-sm-bookcol"><div class="aurum-sm-bookhead">ПРОДАЖА · ASK</div><div id="aurumSmAsks" class="aurum-sm-scroll"></div></div><div class="aurum-sm-bookcol"><div class="aurum-sm-bookhead">ПОКУПКА · BID</div><div id="aurumSmBids" class="aurum-sm-scroll"></div></div></div><div class="aurum-sm-balance-line"><span>Последняя цена</span><strong id="aurumSmLastPrice">—</strong></div></div>'+
        '<div class="glass aurum-sm-card"><div class="aurum-sm-card-title">ПОСЛЕДНИЕ СДЕЛКИ</div><div id="aurumSmTrades" class="aurum-sm-list aurum-sm-scroll"><div class="aurum-sm-empty">Пока сделок нет.</div></div></div>'+
      '</div>'+
      '<div class="glass aurum-sm-card"><div class="aurum-sm-card-title">МОИ ОТКРЫТЫЕ ЗАЯВКИ</div><div id="aurumSmMyOrders" class="aurum-sm-list"><div class="aurum-sm-empty">Войдите, чтобы видеть свои заявки.</div></div></div>';
    section.appendChild(wrap);
    // WHY: community coin cards live in the main market grid, outside this terminal wrapper.
    document.addEventListener('click',onClick);
    $('aurumSmOrderForm').addEventListener('submit',submitOrder);
    $('aurumSmCoin').addEventListener('change',()=>{selectedCoinId=$('aurumSmCoin').value;syncPrice(true);refreshData();});
    ['aurumSmPrice','aurumSmQty'].forEach(id=>$(id).addEventListener('input',updateEstimate));
    renderSide();
  }
  function selectedCoin(){return coins.find(c=>c.id===selectedCoinId)||coins[0]||null;}
  function renderCoinSelect(){
    const select=$('aurumSmCoin'); if(!select)return;
    const old=selectedCoinId;
    select.innerHTML=coins.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.ticker)+'</option>').join('');
    if(coins.some(c=>c.id===old))selectedCoinId=old;
    else selectedCoinId=coins[0]&&coins[0].id||null;
    select.value=selectedCoinId||'';
    const c=selectedCoin();
    if(c){$('aurumSmBookCoin').textContent='· '+c.ticker;$('aurumSmLastPrice').textContent=price(c.price);}
    syncPrice();
  }
  function syncPrice(force){
    const c=selectedCoin(); if(!c)return;
    if(force || !$('aurumSmPrice').value || Number($('aurumSmPrice').value)<=0)$('aurumSmPrice').value=Number(c.price).toPrecision(7).replace(/0+$/,'').replace(/\.$/,'');
    $('aurumSmBookCoin').textContent='· '+c.ticker;
    $('aurumSmLastPrice').textContent=price(c.price);
    updateEstimate();
  }
  async function loadPriceChart(coin){
    const canvas=$('aurumSmChart');
    if(!canvas || !coin)return;
    const request=++chartRequest;
    const labels=$('aurumSmChartCoin'), last=$('aurumSmChartPrice'), note=$('aurumSmChartNote');
    if(labels)labels.textContent='· '+coin.ticker;
    if(last)last.textContent=price(coin.price);
    if(!window.Chart){if(note)note.textContent='Библиотека графиков ещё не загружена.';return;}
    if(note)note.textContent='Загрузка истории…';
    try{
      let query=db.from('aurum_price_history').select('price,recorded_at').eq('coin_id',coin.id).order('recorded_at',{ascending:true}).limit(1000);
      const ranges={'1h':3600000,'24h':86400000,'7d':604800000,'all':0};
      if(ranges[chartRange])query=query.gte('recorded_at',new Date(Date.now()-ranges[chartRange]).toISOString());
      const result=await query;
      if(request!==chartRequest || selectedCoinId!==coin.id)return;
      if(result.error)throw result.error;
      const rows=(result.data||[]).map(row=>({price:Number(row.price),time:row.recorded_at})).filter(row=>Number.isFinite(row.price)&&row.price>0);
      const currentQuoteFallback=!rows.length;
      if(currentQuoteFallback){
        const start=chartRange==='all'?(coin.created_at||new Date(Date.now()-3600000).toISOString()):new Date(Date.now()-(ranges[chartRange]||3600000)).toISOString();
        rows.push({price:Number(coin.price)||0.1,time:start});
      }
      const lastPoint=rows[rows.length-1];
      if(Math.abs(lastPoint.price-Number(coin.price))>1e-12)rows.push({price:Number(coin.price),time:new Date().toISOString()});
      if(rows.length===1)rows.push({price:rows[0].price,time:new Date().toISOString()});
      if(priceChart){priceChart.destroy();priceChart=null;}
      const color=/^#[0-9A-Fa-f]{6}$/.test(coin.color||'')?coin.color:'#F5C542';
      priceChart=new Chart(canvas.getContext('2d'),{
        type:'line',
        data:{labels:rows.map(row=>new Date(row.time).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})),datasets:[{label:coin.ticker,data:rows.map(row=>row.price),borderColor:color,backgroundColor:color+'24',borderWidth:2,pointRadius:rows.length===1?3:0,pointHoverRadius:4,tension:.28,fill:true}]},
        options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>price(ctx.parsed.y)+' · '+coin.ticker}}},scales:{x:{grid:{display:false},ticks:{color:'rgba(255,255,255,.42)',maxTicksLimit:6,maxRotation:0}},y:{grid:{color:'rgba(255,255,255,.07)'},ticks:{color:'rgba(255,255,255,.5)',callback:value=>price(value)}}}}
      });
      if(note)note.textContent=currentQuoteFallback?(chartRange==='all'?'Показана стартовая цена листинга. История будет пополняться после реальных сделок.':'За выбранный период сделок не было. Показана текущая цена.'):(rows.length===1?'Показана стартовая цена листинга. История будет пополняться после реальных сделок.':'Точек истории: '+rows.length+' · данные по исполненным сделкам.');
      document.querySelectorAll('[data-sm-chart-range]').forEach(button=>button.classList.toggle('active',button.dataset.smChartRange===chartRange));
    }catch(error){
      if(request===chartRequest && note)note.textContent='Не удалось загрузить график: '+(error.message||'ошибка запроса');
    }
  }
  function renderSide(){
    document.querySelectorAll('[data-sm-side]').forEach(b=>{
      const active=b.dataset.smSide===side;
      b.classList.toggle('btn-green',active&&side==='buy');
      b.classList.toggle('btn-red',active&&side==='sell');
      b.classList.toggle('btn-ghost',!active);
    });
    const submit=$('aurumSmSubmit');
    const title=$('aurumSmOrderForm')&&$('aurumSmOrderForm').querySelector('.aurum-sm-card-title');
    const priceField=$('aurumSmPrice')&&$('aurumSmPrice').parentElement;
    const quantityField=$('aurumSmQty')&&$('aurumSmQty').parentElement;
    if(title)title.textContent=side==='buy'?'ПОКУПКА ПО РЫНКУ':'ЛИМИТНАЯ ЗАЯВКА НА ПРОДАЖУ';
    if(priceField)priceField.style.display=side==='buy'?'none':'';
    if(quantityField)quantityField.style.gridColumn=side==='buy'?'1 / -1':'';
    if(submit){
      submit.textContent=side==='buy'?'Купить сейчас':'Разместить заявку на продажу';
      submit.classList.toggle('btn-green',side==='buy');
      submit.classList.toggle('btn-red',side==='sell');
    }
    updateEstimate();
  }
  function updateEstimate(){
    const p=Number($('aurumSmPrice')&&$('aurumSmPrice').value),q=Number($('aurumSmQty')&&$('aurumSmQty').value);
    const estimateLabel=$('aurumSmEstimate')&&$('aurumSmEstimate').previousElementSibling;
    if(estimateLabel)estimateLabel.textContent=side==='buy'?'Оценка покупки':'Объём заявки';
    if(side==='buy'){
      const c=selectedCoin();
      let remaining=q>0?q:0, estimated=0, available=0;
      if(c&&remaining>0){
        const asks=orders.filter(o=>o.side==='sell'&&o.status==='open'&&Number(o.remaining)>0&&(!user||o.user_id!==user.id))
          .slice().sort((a,b)=>Number(a.limit_price)-Number(b.limit_price));
        for(const ask of asks){
          if(remaining<=0)break;
          const fill=Math.min(remaining,Number(ask.remaining)||0);
          estimated+=fill*Number(ask.limit_price);
          available+=fill;
          remaining-=fill;
        }
      }
      $('aurumSmEstimate').textContent=q>0&&available>0?money(estimated)+(remaining>1e-8?' · доступно '+qty(available):''):q>0?'Нет продавцов':'—';
      $('aurumSmHint').textContent='Покупка проходит сразу по лучшим доступным ценам. Неисполненный остаток отменяется автоматически; списывается только стоимость купленных монет.';
      return;
    }
    $('aurumSmEstimate').textContent=p>0&&q>0?money(p*q):'—';
    $('aurumSmHint').textContent='Лимитная заявка на продажу. Монеты резервируются до исполнения или отмены. Комиссия продавца — 0,1%.';
  }
  async function refreshBuiltinData(){
    if(!user || !window.AurumGameBridge || !window.AurumGameBridge.isCloudReady())return;
    try{await window.AurumGameBridge.refreshCloudBuiltinMarket();}
    catch(error){console.warn('AURUM built-in market refresh:',error.message||error);}
  }
  async function refreshData(){
    if(!db || !$('aurumSharedMarket'))return;
    const userNow=api()&&api().getUser?api().getUser():null;
    user=userNow;
    await refreshBuiltinData();
    const coinResult=await db.from('aurum_coins').select('id,owner_id,name,ticker,glyph,color,price,change_24,traded_volume,created_at').order('created_at',{ascending:false});
    if(coinResult.error){$('aurumSmStatus').textContent='ОШИБКА';$('aurumSmStatus').className='badge red';return;}
    coins=coinResult.data||[];
    if(!coins.length){$('aurumSmStatus').textContent='НЕТ МОНЕТ';renderCoinSelect();if(priceChart){priceChart.destroy();priceChart=null;}if($('aurumSmChartNote'))$('aurumSmChartNote').textContent='В общем каталоге пока нет пользовательских монет.';return;}
    renderCoinSelect();
    const c=selectedCoin();
    const jobs=[
      db.from('aurum_orders').select('id,user_id,coin_id,side,limit_price,quantity,remaining,status,created_at').eq('coin_id',c.id).eq('status','open').gt('remaining',0).order('created_at',{ascending:true}).limit(150),
      db.from('aurum_trades').select('id,coin_id,buyer_id,seller_id,price,quantity,total,fee,created_at').eq('coin_id',c.id).order('created_at',{ascending:false}).limit(20),
      db.from('aurum_profiles').select('user_id,username')
    ];
    if(user){
      // Wait for the simulator's initial wallet seed; otherwise a default $2,000 read
      // could race the first-login migration of the local saved balance.
      if(window.AurumGameBridge && window.AurumGameBridge.isCloudReady()){
        jobs.push(db.rpc('aurum_get_wallet'));
      }else{
        jobs.push(Promise.resolve({data:null,error:null}));
      }
      jobs.push(db.from('aurum_positions').select('coin_id,quantity,locked_quantity,avg_price').eq('user_id',user.id));
    }else{
      jobs.push(Promise.resolve({data:null,error:null}));
      jobs.push(Promise.resolve({data:[],error:null}));
    }
    const results=await Promise.all(jobs);
    if(results[0].error||results[1].error){$('aurumSmStatus').textContent='ОШИБКА ДАННЫХ';$('aurumSmStatus').className='badge red';return;}
    orders=results[0].data||[];
    trades=results[1].data||[];
    profiles=new Map((results[2].data||[]).map(p=>[p.user_id,p.username]));
    wallet=results[3].data||null;
    positions=results[4].data||[];
    if(results[3].error){wallet=null;console.warn('AURUM wallet:',results[3].error.message);}
    else if(user && wallet && window.AurumGameBridge){
      // The terminal and the simulator display the same server-side cash balance.
      window.AurumGameBridge.setRemoteBalance(wallet.cash);
    }
    if(results[4].error){positions=[];console.warn('AURUM positions:',results[4].error.message);}
    $('aurumSmStatus').textContent='ОБЩИЙ РЫНОК · LIVE';
    $('aurumSmStatus').className='badge green';
    renderWallet();renderBook();renderTrades();renderMyOrders();
    updateEstimate();
    await loadPriceChart(c);
  }
  function renderWallet(){
    if(!user){
      $('aurumSmCash').textContent='Войдите в аккаунт';
      $('aurumSmLocked').textContent='Кошелёк доступен после входа.';
      $('aurumSmPositionCount').textContent='—';
      $('aurumSmPositions').innerHTML='<div class="aurum-sm-empty">Нажмите «Войти» в шапке AURUM.</div>';
      $('aurumSmSubmit').disabled=true;return;
    }
    $('aurumSmSubmit').disabled=false;
    $('aurumSmCash').textContent=wallet?money(wallet.cash):'Загрузка…';
    $('aurumSmLocked').textContent='Зарезервировано в заявках: '+money(wallet&&wallet.locked_cash);
    $('aurumSmPositionCount').textContent=String(positions.filter(p=>Number(p.quantity)>0).length);
    const active=positions.filter(p=>Number(p.quantity)>0);
    $('aurumSmPositions').innerHTML=active.length?active.map(p=>{
      const c=coins.find(x=>x.id===p.coin_id);
      return '<div class="aurum-sm-balance-line"><span>'+esc(c?c.ticker:'TOKEN')+' · '+qty(p.quantity)+(Number(p.locked_quantity)>0?' <span class="aurum-sm-muted">('+qty(p.locked_quantity)+' в заявках)</span>':'')+'</span><strong>'+money(Number(p.quantity)*Number(c&&c.price||0))+'</strong></div>';
    }).join(''):'<div class="aurum-sm-empty">Пока нет купленных монет.</div>';
  }
  function bookRows(list,kind){
    if(!list.length)return '<div class="aurum-sm-empty">Пусто</div>';
    return list.slice(0,8).map(o=>{
      const name=profiles.get(o.user_id)||'Игрок';
      return '<div class="aurum-sm-row '+(kind==='ask'?'aurum-sm-ask':'aurum-sm-bid')+'" data-sm-price="'+Number(o.limit_price)+'"><span>'+price(o.limit_price)+'</span><span>'+qty(o.remaining)+'</span><span class="aurum-sm-muted">'+(user&&o.user_id===user.id?'Вы':esc(name))+'</span></div>';
    }).join('');
  }
  function renderBook(){
    const asks=orders.filter(o=>o.side==='sell').sort((a,b)=>Number(a.limit_price)-Number(b.limit_price));
    const bids=orders.filter(o=>o.side==='buy').sort((a,b)=>Number(b.limit_price)-Number(a.limit_price));
    $('aurumSmAsks').innerHTML=bookRows(asks,'ask');
    $('aurumSmBids').innerHTML=bookRows(bids,'bid');
    const c=selectedCoin();if(c)$('aurumSmLastPrice').textContent=price(c.price);
  }
  function renderTrades(){
    $('aurumSmTrades').innerHTML=trades.length?trades.map(t=>{
      const buyer=profiles.get(t.buyer_id)||'Покупатель';
      const seller=profiles.get(t.seller_id)||'Продавец';
      return '<div class="aurum-sm-item"><div class="aurum-sm-item-main"><strong>'+price(t.price)+' · '+qty(t.quantity)+' '+esc(selectedCoin()&&selectedCoin().ticker||'')+'</strong><span class="aurum-sm-muted">'+esc(buyer)+' купил у '+esc(seller)+'</span></div><span class="aurum-sm-muted">'+new Date(t.created_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'</span></div>';
    }).join(''):'<div class="aurum-sm-empty">Сделок пока нет. Первые встречные заявки создадут историю.</div>';
  }
  function renderMyOrders(){
    if(!user){$('aurumSmMyOrders').innerHTML='<div class="aurum-sm-empty">Войдите, чтобы размещать и отменять заявки.</div>';return;}
    const own=orders.filter(o=>o.user_id===user.id&&o.status==='open');
    $('aurumSmMyOrders').innerHTML=own.length?own.map(o=>{
      return '<div class="aurum-sm-item"><div class="aurum-sm-item-main"><strong>'+(o.side==='buy'?'ПОКУПКА':'ПРОДАЖА')+' · '+price(o.limit_price)+'</strong><span class="aurum-sm-muted">'+qty(o.remaining)+' / '+qty(o.quantity)+' · '+esc(selectedCoin()&&selectedCoin().ticker||'')+'</span></div><button class="btn btn-ghost btn-xs" type="button" data-sm-cancel="'+esc(o.id)+'">Отменить</button></div>';
    }).join(''):'<div class="aurum-sm-empty">Нет открытых заявок по выбранной монете.</div>';
  }
  async function submitOrder(event){
    event.preventDefault();
    if(busy)return;
    if(!user){notify('Нужен аккаунт','Войдите, чтобы торговать на общем рынке.','error');return;}
    const c=selectedCoin(),p=Number($('aurumSmPrice').value),q=Number($('aurumSmQty').value);
    if(!c||!Number.isFinite(q)||q<=0||(side==='sell'&&(!Number.isFinite(p)||p<=0))){
      notify('Проверьте количество','Укажите корректное количество монет.','error');return;
    }
    busy=true;$('aurumSmSubmit').disabled=true;$('aurumSmSubmit').textContent=side==='buy'?'Покупка…':'Отправка…';
    try{
      if(window.AurumGameBridge && window.AurumGameBridge.flushBalanceSync){
        const synced=await window.AurumGameBridge.flushBalanceSync();
        if(!synced)throw new Error('Сначала дождитесь синхронизации общего баланса.');
      }
      if(side==='buy'){
        // WHY: use the current free wallet balance as the maximum execution budget, then cancel any unfilled remainder.
        const walletResult=await db.rpc('aurum_get_wallet');
        if(walletResult.error)throw walletResult.error;
        const availableCash=Number(walletResult.data&&walletResult.data.cash);
        if(!Number.isFinite(availableCash)||availableCash<=0)throw new Error('Недостаточно свободных средств для покупки.');
        const maxPrice=Math.min(1000000000000,availableCash/q);
        if(!Number.isFinite(maxPrice)||maxPrice<=0)throw new Error('Сумма покупки слишком мала.');
        const result=await db.rpc('aurum_place_order',{
          p_coin_id:c.id,p_side:'buy',p_limit_price:maxPrice,p_quantity:q,p_request_id:crypto.randomUUID()
        });
        if(result.error)throw result.error;
        const order=result.data||{};
        if(!order.order_id)throw new Error('Торговый сервер не вернул идентификатор сделки.');
        const remaining=Math.max(0,Number(order.remaining)||0);
        if(order.status!=='filled'&&remaining>1e-10){
          let cancel=await db.rpc('aurum_cancel_order',{p_order_id:order.order_id});
          if(cancel.error)cancel=await db.rpc('aurum_cancel_order',{p_order_id:order.order_id});
          if(cancel.error)throw new Error('Покупка прошла не полностью, но остаток заявки не удалось автоматически отменить: '+cancel.error.message);
        }
        const fills=await db.from('aurum_trades').select('quantity,total').eq('buy_order_id',order.order_id).eq('buyer_id',user.id);
        let bought=Math.max(0,q-remaining),spent=0;
        if(!fills.error){
          bought=(fills.data||[]).reduce((sum,row)=>sum+Number(row.quantity||0),0);
          spent=(fills.data||[]).reduce((sum,row)=>sum+Number(row.total||0),0);
        }else{
          console.warn('AURUM purchase receipt:',fills.error.message);
        }
        if(bought>0){
          notify('Покупка исполнена', 'Куплено '+qty(bought)+' '+c.ticker+' за '+money(spent)+'.'+(remaining>1e-10?' Неисполненный остаток отменён.':''),'success');
        }else{
          notify('Нет доступных продавцов','Сейчас нет предложений по цене, которую позволяет ваш баланс. Средства возвращены.','error');
        }
      }else{
        const result=await db.rpc('aurum_place_order',{
          p_coin_id:c.id,p_side:'sell',p_limit_price:p,p_quantity:q,p_request_id:crypto.randomUUID()
        });
        if(result.error)throw result.error;
        const order=result.data||{};
        notify(order.status==='filled'?'Сделка исполнена':'Заявка размещена',order.status==='filled'?'Ордер исполнен полностью.':('В стакане осталось '+qty(order.remaining)+' монет.'),'success');
      }
      $('aurumSmQty').value='';
      await refreshData();
    }catch(error){
      notify(side==='buy'?'Не удалось купить монету':'Не удалось разместить заявку',error.message||'Ошибка торгового сервера.','error');
    }finally{
      busy=false;$('aurumSmSubmit').disabled=!user;renderSide();
    }
  }
  async function cancelOrder(id){
    if(!user)return;
    try{
      const r=await db.rpc('aurum_cancel_order',{p_order_id:id});
      if(r.error)throw r.error;
      notify('Заявка отменена','Резерв средств или монет возвращён.','success');
      await refreshData();
    }catch(error){notify('Не удалось отменить заявку',error.message||'Ошибка торгового сервера.','error');}
  }
  function onClick(event){
    const chartButton=event.target.closest('[data-shared-chart]');
    if(chartButton){
      selectedCoinId=chartButton.dataset.sharedChart;
      $('aurumSmCoin').value=selectedCoinId;
      syncPrice(true);
      refreshData();
      $('aurumSharedChartCard').scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    const rangeButton=event.target.closest('[data-sm-chart-range]');
    if(rangeButton){chartRange=rangeButton.dataset.smChartRange;document.querySelectorAll('[data-sm-chart-range]').forEach(b=>b.classList.toggle('active',b===rangeButton));loadPriceChart(selectedCoin());return;}
    const sideButton=event.target.closest('[data-sm-side]');
    if(sideButton){side=sideButton.dataset.smSide;renderSide();return;}
    const cancel=event.target.closest('[data-sm-cancel]');
    if(cancel){cancelOrder(cancel.dataset.smCancel);return;}
    const bookPrice=event.target.closest('[data-sm-price]');
    if(bookPrice){$('aurumSmPrice').value=bookPrice.dataset.smPrice;updateEstimate();return;}
    const tradeCoin=event.target.closest('[data-shared-trade]');
    if(tradeCoin){
      selectedCoinId=tradeCoin.dataset.sharedTrade;
      $('aurumSmCoin').value=selectedCoinId;
      const requestedSide=tradeCoin.dataset.smRequestSide;
      if(requestedSide==='buy'||requestedSide==='sell') side=requestedSide;
      syncPrice(true);
      if(!$('aurumSmQty').value) $('aurumSmQty').value='100';
      renderSide();
      refreshData();
      $('aurumSharedMarket').scrollIntoView({behavior:'smooth',block:'center'});
    }
  }
  function scheduleRefresh(){
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(refreshData,220);
  }
  async function init(){
    const community=api();
    if(!community){setTimeout(init,100);return;}
    db=community.db;
    user=community.getUser();
    mount();
    // Register before the first await so an early Supabase session event cannot be missed.
    window.addEventListener('aurum-auth-change',()=>{user=community.getUser();refreshData();refreshBuiltinData();});
    window.addEventListener('aurum-wallet-ready',()=>{refreshData();refreshBuiltinData();});
    await refreshData();
    channel=db.channel('aurum-shared-market')
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_orders'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_trades'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_coins'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_price_history'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_wallets'},scheduleRefresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_market_assets'},()=>refreshBuiltinData())
      .on('postgres_changes',{event:'*',schema:'public',table:'aurum_asset_positions'},()=>refreshBuiltinData())
      .subscribe();
    setInterval(()=>{
      if(user && window.AurumGameBridge && window.AurumGameBridge.isCloudReady()){
        window.AurumGameBridge.tickCloudBuiltinMarket().catch(error=>console.warn('AURUM market tick:',error.message||error));
      }
    },2000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  window.AurumSharedMarket={refresh:refreshData};
})();