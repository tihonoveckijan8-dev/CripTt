'use strict';
/* ============================================================
   AURUM — игровая логика (файл 3 из 3)
   Экономика: пассивный доход капает с личного капитала.
   Фермы без капитала простаивают. Долг → банкротство.
   ============================================================ */
const SAVE_KEY = 'aurum_crypto_game_v2';
const START_BALANCE = 2000;
const COIN_CREATION_COST = 500;
const CAPITAL_RATE = 0.004;      // 0.4% в минуту от чистой стоимости
const FARM_CAPITAL_FULL = 25000; // капитал, при котором фермы выходят на 100% КПД
const TAX_BASE = 12;
const DEBT_INTEREST = 0.01;      // 1% в минуту на остаток долга
const BANKRUPTCY_LIMIT = 5000;
const LEVELS = [
  { min: 0, name: 'Новичок' },
  { min: 5000, name: 'Трейдер' },
  { min: 25000, name: 'Инвестор' },
  { min: 100000, name: 'Магнат' },
  { min: 1000000, name: 'Крипто-Король' }
];

const COIN_DEFS = [
  { id: 'bitcoin', name: 'Bitcoin', ticker: 'BTC', color: '#F7931A', base: 67000, volume: '38.4 млрд' },
  { id: 'ethereum', name: 'Ethereum', ticker: 'ETH', color: '#7B8CF5', base: 3500, volume: '19.1 млрд' },
  { id: 'solana', name: 'Solana', ticker: 'SOL', color: '#2BD9A2', base: 140, volume: '4.6 млрд' },
  { id: 'dogecoin', name: 'Dogecoin', ticker: 'DOGE', color: '#D6B24A', base: 0.15, volume: '1.8 млрд' },
  { id: 'pepe', name: 'Pepe', ticker: 'PEPE', color: '#51C97E', base: 0.000012, volume: '840 млн' }
];

const UPGRADE_DEFS = [
  { id: 'farms', name: 'Майнинг-фермы', desc: 'Четыре стойки ASIC в арендованном ангаре. КПД зависит от личного капитала: без подушки фермы простаивают.', income: 12, baseCost: 450, tag: 'ДОХОД' },
  { id: 'cloud', name: 'Облачные серверы', desc: 'Мощности в трёх ЦОДах, оплата за аптайм. Стабильный прирост без железа.', income: 22, baseCost: 850, tag: 'ДОХОД' },
  { id: 'ai', name: 'ИИ-трейдер', desc: 'Бот торгует внутри дня. Каждый уровень добавляет +0.025% к доходности портфеля.', income: 40, baseCost: 1600, tag: 'ДОХОД' },
  { id: 'marketing', name: 'Маркетинговые кампании', desc: 'Посевы, интеграции, AMA в комьюнити. Разгоняет вашу монету и приводит холдеров.', income: 55, baseCost: 2800, tag: 'РОСТ' },
  { id: 'staking', name: 'Стейкинг-пулы', desc: 'Ликвидность под блокировку. Доходность фиксированная, риск — ваш.', income: 110, baseCost: 5000, tag: 'ДОХОД' },
  { id: 'premium', name: 'Премиальная биржа', desc: 'VIP-листинги и комиссии институционалов. Дорого, зато маржа.', income: 220, baseCost: 9000, tag: 'ДОХОД' }
];

const COMPANY_DEFS = [
  { id: 'mining', name: 'Майнинговая ферма', desc: 'Промышленная площадка на 144 ASIC, электричество по ночному тарифу.', cost: 2500, income: 25, tag: 'HASH' },
  { id: 'nft', name: 'NFT-студия', desc: 'Шесть художников, коллекции и дропы. Роялти 7.5% с каждой перепродажи.', cost: 5000, income: 65, tag: 'NFT' },
  { id: 'defi', name: 'DeFi-протокол', desc: 'Форк AMM со своей ликвидностью. Комиссия свапа 0.3% идёт вам.', cost: 15000, income: 210, tag: 'DEFI' },
  { id: 'exchange', name: 'Обменник', desc: 'Спотовая площадка. 0.1% с каждой сделки мимо вас не проходит.', cost: 40000, income: 560, tag: 'CEX' }
];

const EMPLOYEE_DEFS = [
  { id: 'programmer', name: 'Программист', desc: 'Пишет контракты и CI/CD. +5% к доходу за уровень, токен растёт быстрее.', hireCost: 300, salary: 0.6, bonus: 5, bonusType: 'income', special: '+5%/ур. к доходу' },
  { id: 'economist', name: 'Экономист', desc: 'Держит юнит-экономику и прогноз денежного потока. +3% к доходу за уровень.', hireCost: 400, salary: 0.75, bonus: 3, bonusType: 'income', special: '+3%/ур. к доходу' },
  { id: 'accountant', name: 'Бухгалтер', desc: 'Закрывает счета и спорит с налоговой. −2% к ставке за уровень.', hireCost: 450, salary: 0.6, bonus: 2, bonusType: 'tax', special: '−2%/ур. к налогу' },
  { id: 'marketer', name: 'Маркетолог', desc: 'Запускает кампании и шиллит в меру. +4% к доходу, холдеры идут.', hireCost: 500, salary: 0.8, bonus: 4, bonusType: 'income', special: '+4%/ур. к доходу' }
];

const TAX_ITEM_DEFS = [
  { id: 'offshore', name: 'Оффшорный счёт', desc: 'Холдинг на БВО, счета в двух юрисдикциях.', reduction: 2, cost: 2500 },
  { id: 'lawyer', name: 'Налоговый юрист', desc: 'Штатный советник: вычеты, льготы, споры.', reduction: 3, cost: 6000 },
  { id: 'automation', name: 'Автоматизация бухгалтерии', desc: 'Софт сводит отчётность сам — ошибки и штрафы уходят.', reduction: 2, cost: 9000 },
  { id: 'connections', name: 'Государственные связи', desc: 'Особый режим для системообразующих. Почти легально.', reduction: 3, cost: 18000 }
];

const GLYPH_CHOICES = ['coin', 'diamond', 'rocket', 'flame', 'moon', 'bull', 'bolt', 'star', 'crown', 'wave'];
const COLORS = ['#F5C542', '#2BD9A2', '#7B8CF5', '#FF7A9C', '#FF8A4C', '#B99CFF', '#47D7EA'];

/* ---------- авторский набор знаков (линейная графика AURUM) ---------- */
const COIN_GLYPHS = {
  bitcoin: '<circle cx="12" cy="12" r="8.6"/><path d="M9.8 7.6h3.3a2.15 2.15 0 0 1 .5 4.25 2.25 2.25 0 0 1-.5 4.45H9.8V7.6Zm0 4.35h3.5"/><path d="M10.9 5.3v2.3m2.3-2.3v2.3m-2.3 10.9v2.3m2.3-2.3v2.3"/>',
  ethereum: '<path d="M12 2.9 6.9 11.9 12 15l5.1-3.1L12 2.9Z"/><path d="m6.9 13.8 5.1 7.3 5.1-7.3-5.1 3-5.1-3Z"/>',
  solana: '<path d="M7.4 5.5h11l-3.3 3.3H4.1l3.3-3.3Z"/><path d="M4.1 10.35h11l3.3 3.3H7.4l-3.3-3.3Z"/><path d="M7.4 15.2h11l-3.3 3.3H4.1l3.3-3.3Z"/>',
  dogecoin: '<circle cx="12" cy="12" r="8.6"/><path d="M9.5 7.8h2.9a4.2 4.2 0 0 1 0 8.4H9.5V7.8Z"/><path d="M7.4 12h5.4"/>',
  pepe: '<path d="M4.7 11.3c0-1.9 1.5-3.5 3.4-3.5.8 0 1.6.3 2.2.8a6 6 0 0 1 3.4 0c.6-.5 1.4-.8 2.2-.8 1.9 0 3.4 1.6 3.4 3.5 0 .9-.4 1.8-1 2.4-.5 2.9-3 5.1-6.3 5.1s-5.8-2.2-6.3-5.1c-.6-.6-1-1.5-1-2.4Z"/><circle cx="8.7" cy="10.7" r=".9"/><circle cx="15.3" cy="10.7" r=".9"/><path d="M9.2 14.5c.8.7 1.8 1.1 2.8 1.1s2-.4 2.8-1.1"/>'
};
const CUSTOM_ICONS = {
  coin: '<circle cx="12" cy="12" r="8.6"/><path d="M14.8 9.3c-.6-.9-1.6-1.4-2.8-1.4-1.7 0-2.8.8-2.8 2s1 1.8 2.9 2c2.1.3 3 .9 3 2.2 0 1.3-1.2 2.1-3 2.1-1.4 0-2.5-.5-3.1-1.5M12 6v12"/>',
  diamond: '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.2" transform="rotate(45 12 12)"/><path d="M12 3.8v16.4M3.8 12h16.4"/>',
  rocket: '<path d="M12 2.8c2.9 1.7 4.6 4.8 4.6 8.6 0 1.5-.3 3-.8 4.3l-3.8 1.5-3.8-1.5c-.5-1.3-.8-2.8-.8-4.3 0-3.8 1.7-6.9 4.6-8.6Z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M8.2 14.5 6 19l3.4-1.2m4.4-3.3L16 19l-3.4-1.2M12 17.5v3.7"/>',
  flame: '<path d="M12 21.2c-3.6 0-6.2-2.4-6.2-5.9 0-2.5 1.4-4.3 2.7-5.9 1.1-1.3 2.2-2.6 2.6-4.6 2 1.3 3 3 2.8 5.2 1-.3 1.7-1 2-2.2 1.6 1.7 2.3 3.9 2.3 5.9 0 4.1-2.6 7.5-6.2 7.5Z"/><path d="M12 21.2c-1.7 0-2.9-1.3-2.9-3 0-1.4 1-2.4 1.9-3.5.4-.5.8-1 1-1.6.9.8 2.9 2.6 2.9 5.1 0 1.7-1.2 3-2.9 3Z"/>',
  moon: '<path d="M19.5 14.2A8.1 8.1 0 0 1 9.8 4.5a8.1 8.1 0 1 0 9.7 9.7Z"/><path d="M15.5 4.5h.01M18.5 8h.01"/>',
  bull: '<path d="M4 5c.5 2.5 2 4 4.5 4.5L7 13c-.3 2.9 2 5.5 5 5.5s5.3-2.6 5-5.5l-1.5-3.5C18 9 19.5 7.5 20 5c-2 .4-3.6 1.3-4.7 2.7C14.4 6.6 13.3 6 12 6s-2.4.6-3.3 1.7C7.6 6.3 6 5.4 4 5Z"/><path d="M9.7 12.2h.01m4.6 0h.01"/>',
  bolt: '<path d="M13.2 2.8 5.6 13.4h5l-1.8 7.8 7.6-10.6h-5l1.8-7.8Z"/>',
  star: '<path d="m12 3 2.2 5.6 6 .4-4.6 3.9 1.5 5.8L12 15.5l-5.1 3.2 1.5-5.8L3.8 9l6-.4L12 3Z"/>',
  crown: '<path d="m3.8 7.8 4.4 3.6L12 4.9l3.8 6.5 4.4-3.6-1.7 10.7H5.5L3.8 7.8Z"/><path d="M8.5 15h7"/>',
  wave: '<path d="M3 15.5c2-2.3 4-2.3 6 0s4 2.3 6 0 4-2.3 6 0"/><path d="M3 10.5c2-2.3 4-2.3 6 0s4 2.3 6 0 4-2.3 6 0"/>',
  spark: '<path d="M12 3.5 13.8 9l5.7 1.9-5.7 1.8L12 18.5l-1.8-5.8-5.7-1.8L10.2 9 12 3.5Z"/><path d="m19 15.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',
  cart: '<circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/><path d="M3.5 4.5h2.4l2.3 10.6h9.6l2-7.6H7"/>',
  cash: '<rect x="2.8" y="6.5" width="18.4" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.2 9.7h.01M17.8 14.3h.01"/>',
  sack: '<path d="M9.2 6.3 7.6 3.8h8.8L14.8 6.3"/><path d="M9.2 6.3c-2.9 1.5-4.9 4.5-4.9 7.9 0 3.7 2.8 6.4 7.7 6.4s7.7-2.7 7.7-6.4c0-3.4-2-6.4-4.9-7.9H9.2Z"/><path d="M12 11v5m-2.2-3.4h4.4"/>',
  trophy: '<path d="M8 4h8v5.3a4 4 0 0 1-8 0V4Z"/><path d="M8 5.5H4.6v1.7A3.4 3.4 0 0 0 8 10.6m8-5.1h3.4v1.7A3.4 3.4 0 0 1 16 10.6M12 13.3v3.2m-3.5 3.5h7M10 20l.5-3.5h3L14 20"/>',
  skull: '<path d="M12 3.5a7.2 7.2 0 0 0-7.2 7.2c0 2.5 1.2 4.3 3 5.5v2.6a2 2 0 0 0 2 2h4.4a2 2 0 0 0 2-2v-2.6c1.8-1.2 3-3 3-5.5A7.2 7.2 0 0 0 12 3.5Z"/><circle cx="9.2" cy="10.5" r="1.3"/><circle cx="14.8" cy="10.5" r="1.3"/><path d="M10.5 15.8v2m3-2v2"/>',
  warn: '<path d="M12 3.2 2.9 19.8h18.2L12 3.2Z"/><path d="M12 9.5v4.4m0 3h.01"/>',
  flag: '<path d="M5.5 21V3.5"/><path d="M5.5 4.5h12l-2.6 3.7 2.6 3.8h-12"/>',
  farms: '<rect x="5" y="8" width="14" height="9" rx="2"/><path d="M8.5 8V4.5m3.5 3.5V4.5m3.5 3.5V4.5M8.5 17v3.5M15.5 17v3.5M3 12.5H1.5m21 0H21M9 12.5h6M9 15.5h3"/>',
  cloud: '<path d="M7.2 18.5h9.6a3.6 3.6 0 0 0 .5-7.2A5.2 5.2 0 0 0 7.5 9.7 4.4 4.4 0 0 0 7.2 18.5Z"/><path d="M10 13.5h4m-4 3h2.5M12 7V4m0 0 2 1.5M12 4 10 5.5"/>',
  ai: '<rect x="5.5" y="5.5" width="13" height="13" rx="3"/><path d="M12 1.8v3m0 14.4v3M1.8 12h3m14.4 0h3"/><circle cx="12" cy="12" r="2.3"/><path d="M9.5 9.5 8 8m6.5 1.5L16 8M9.5 14.5 8 16m6.5-1.5L16 16"/>',
  marketing: '<path d="M3.5 10v4h3.2l7.3 4V6L6.7 10H3.5Z"/><path d="M17 9.5a4 4 0 0 1 0 5M19.8 7a7.4 7.4 0 0 1 0 10"/><path d="M6.7 14v3.8a1.7 1.7 0 0 0 3.4 0v-2.3"/>',
  staking: '<rect x="4.5" y="10" width="15" height="10.5" rx="2.6"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v3"/><path d="M4.5 6.8 12 3l7.5 3.8M8 6.2V4.5m8 1.7V4.5"/>',
  premium: '<path d="m4 8.5 4-4.5h8l4 4.5-8 12L4 8.5Z"/><path d="M4 8.5h16M8 4l4 4.5L16 4M8 8.5l4 12 4-12"/>',
  mining: '<path d="M3 20.5h18M5 20.5V10l4.5 3.2V8.5L14 11V7l5 3.5v10"/><path d="M16.5 3h3.5v3.5M8 20.5v-4m8 4v-4"/>',
  nft: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.8"/><path d="m4 16 5-5 3.6 3.6 2.2-2.2 5.2 5.2"/><circle cx="9.2" cy="8.4" r="1.4"/><path d="M14.5 17.5h4"/>',
  defi: '<circle cx="12" cy="12" r="8.7"/><path d="M3.3 12h17.4M12 3.3c2.6 2.5 4 5.4 4 8.7s-1.4 6.2-4 8.7c-2.6-2.5-4-5.4-4-8.7s1.4-6.2 4-8.7Z"/><path d="M6.2 8.4c2.4 1.2 4.2 1.8 5.8 1.8s3.4-.6 5.8-1.8"/>',
  exchange: '<path d="m2.8 9.5 9.2-6 9.2 6M5.5 9.5v8.2m4.3-8.2v8.2m4.4-8.2v8.2m4.3-8.2v8.2M3 21.5h18M3 9.5h18"/>',
  programmer: '<rect x="3" y="4.5" width="18" height="15" rx="2.8"/><path d="m8 10-2.5 2L8 14m8-4 2.5 2L16 14M12.5 8.2 11 15.8"/>',
  economist: '<path d="M4 20.5V3.5m0 17h16"/><path d="m7 15 4-4.2 3 2.6 6-6.4"/><path d="M15.5 7h4.5v4.5"/>',
  accountant: '<rect x="4.5" y="3" width="15" height="18" rx="2.8"/><path d="M8 7.5h8M8 12h2.2m3.4 0h2.4M8 16.5h2.2m3.4 0h2.4"/>',
  marketer: '<path d="M12.6 3.4c3-1.5 6.1-.6 7.6.1.7 1.5 1.6 4.6.1 7.6l-4.6 6.5-6.3-6.3 3.2-7.9Z"/><path d="M8.4 12.6 4 14.2l3 3 3 3 1.6-4.4M6 18.5c-1.5 1.5-2 4-2 4s2.5-.5 4-2"/><circle cx="16.6" cy="7.4" r="1.7"/>',
  offshore: '<circle cx="12" cy="12" r="8.7"/><path d="M12 3.3c-2 2.1-3 5.2-3 8.7s1 6.6 3 8.7c2-2.1 3-5.2 3-8.7s-1-6.6-3-8.7Z"/><path d="M3.6 10.5h16.8"/><path d="M7.5 20c1.2-.6 2.4-.9 3.4-.9 1.3 0 2.5.4 3.6 1.1"/>',
  lawyer: '<path d="M12 3v18M7.5 21h9M3.5 6.5h17"/><path d="M12 6.5H5L2.5 13a3.6 3.6 0 0 0 7 0L7 6.5m5 0h7l2.5 6.5a3.6 3.6 0 0 1-7 0L17 6.5"/>',
  automation: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.2v3.2m0 13.2v3.2M2.2 12h3.2m13.2 0h3.2M5.1 5.1l2.3 2.3m9.2 9.2 2.3 2.3m0-13.8-2.3 2.3M7.4 16.6l-2.3 2.3"/><rect x="9.8" y="9.8" width="4.4" height="4.4" rx="1"/>',
  connections: '<circle cx="12" cy="12" r="2.2"/><circle cx="4.6" cy="6" r="2.1"/><circle cx="19.4" cy="6" r="2.1"/><circle cx="4.6" cy="18" r="2.1"/><circle cx="19.4" cy="18" r="2.1"/><path d="M6.4 7.2 10.2 10.5m3.6 0 3.8-3.3M6.4 16.8l3.8-3.3m3.6 0 3.8 3.3"/>'
};
function iconGlyph(key, cls = '') {
  const path = CUSTOM_ICONS[key] || CUSTOM_ICONS.spark;
  return `<svg class="glyph ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
function coinGlyphHTML(coin) {
  const key = coin.id === 'own' ? (coin.glyph || 'coin') : coin.id;
  const path = COIN_GLYPHS[key] || CUSTOM_ICONS[key] || CUSTOM_ICONS.coin;
  return `<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
function avatarHTML(coin, cls = '') {
  const own = coin.id === 'own' ? '<span class="own-dot">★</span>' : '';
  return `<div class="asset-avatar ${cls}" style="--c:${coin.color}">${coinGlyphHTML(coin)}${own}</div>`;
}
function investorMonogram(name) {
  const clean = String(name || '?').replace(/[’']/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const letters = parts.length > 1 && parts[0].length <= 2 ? parts[0] + parts[1] : parts[0].slice(0, 2);
  return esc(letters.toUpperCase().slice(0, 2));
}

let state;

/* Единый облачный денежный баланс. Локальная игра остаётся доступной офлайн,
   но после входа Supabase становится источником истины для cash. */
const CLOUD_PROGRESS_KEY = 'aurum_game_owner';
const cloudProgressSync = { db: null, userId: null, ready: false, timer: null, inflight: null, queued: false };
function cloudProgressSnapshot() {
  const snapshot = JSON.parse(JSON.stringify(state));
  // WHY: cash and built-in positions have transactional server ledgers; never overwrite them with a stale game snapshot.
  delete snapshot.balance;
  COIN_DEFS.forEach(def => { delete snapshot.holdings[def.id]; });
  delete snapshot._quiet;
  return snapshot;
}
function scheduleCloudProgressSync(delay = 2500) {
  if (!cloudProgressSync.ready || !cloudProgressSync.db || !cloudProgressSync.userId) return;
  cloudProgressSync.queued = true;
  if (cloudProgressSync.timer) return;
  cloudProgressSync.timer = setTimeout(() => {
    cloudProgressSync.timer = null;
    flushCloudProgressSync();
  }, delay);
}
async function flushCloudProgressSync() {
  clearTimeout(cloudProgressSync.timer);
  cloudProgressSync.timer = null;
  if (!cloudProgressSync.ready || !cloudProgressSync.db || !cloudProgressSync.userId) return false;
  if (cloudProgressSync.inflight) { const active = await cloudProgressSync.inflight; return cloudProgressSync.queued ? flushCloudProgressSync() : active; }
  if (!cloudProgressSync.queued) return true;
  cloudProgressSync.queued = false;
  const payload = cloudProgressSnapshot();
  cloudProgressSync.inflight = (async () => {
    try {
      const result = await cloudProgressSync.db.from('aurum_game_saves').upsert({
        user_id: cloudProgressSync.userId,
        save_data: payload,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
      if (result.error) throw result.error;
      const status = document.getElementById('saveStatus');
      if (status) status.textContent = 'облачный прогресс сохранён';
      return true;
    } catch (error) {
      console.warn('AURUM cloud progress sync:', error && error.message || error);
      cloudProgressSync.queued = true;
      const status = document.getElementById('saveStatus');
      if (status) status.textContent = 'ошибка облачного сохранения';
      return false;
    } finally {
      cloudProgressSync.inflight = null;
      if (cloudProgressSync.queued) scheduleCloudProgressSync(4000);
    }
  })();
  return cloudProgressSync.inflight;
}
async function loadCloudProgress(db, userId, cloudCash) {
  const result = await db.from('aurum_game_saves').select('save_data,updated_at').eq('user_id', userId).maybeSingle();
  if (result.error) throw result.error;
  const localOwner = localStorage.getItem(CLOUD_PROGRESS_KEY);
  let localBackup = null;
  try {
    if (localOwner === userId) {
      const rawBackup = localStorage.getItem('aurum_game_save_' + userId);
      if (rawBackup) localBackup = hydrate(JSON.parse(rawBackup));
    }
  } catch (error) { console.warn('AURUM local recovery:', error); }
  const cloudSave = result.data && result.data.save_data ? hydrate(result.data.save_data) : null;
  const useLocalBackup = localBackup && (!cloudSave || Number(localBackup.lastSaved) > Number(cloudSave.lastSaved));
  if (cloudSave || useLocalBackup) {
    state = useLocalBackup ? localBackup : cloudSave;
    installBalanceObserver();
    setBalanceFromCloud(cloudCash, false);
    // WHY: state was replaced after initial rendering; rebuild every panel from the chosen newest copy.
    renderAllPanels();
    updateTabUI(state.tab || 'exchange');
    initCoinForm();
    localStorage.setItem(CLOUD_PROGRESS_KEY, userId);
    cloudProgressSync.queued = !!useLocalBackup;
    return useLocalBackup ? 'recovered-local' : 'restored';
  }
  // A browser save can be imported once by its first account, never by a different account.
  if (localOwner && localOwner !== userId) {
    state = createInitialState();
    installBalanceObserver();
    setBalanceFromCloud(cloudCash, false);
  } else {
    setBalanceFromCloud(cloudCash, false);
  }
  cloudProgressSync.db = db;
  cloudProgressSync.userId = userId;
  cloudProgressSync.ready = true;
  cloudProgressSync.queued = true;
  await flushCloudProgressSync();
  localStorage.setItem(CLOUD_PROGRESS_KEY, userId);
  return 'created';
}

// WHY: coins created before the shared market existed remain inside saved game progress.
// Publish that legacy token once when its owner reconnects, without resetting their game state.
async function publishSavedPersonalCoin(community, userId) {
  const savedCoin = state && state.myCoin;
  if (!savedCoin || savedCoin.cloudCoinId || savedCoin.cloudPublished) return;
  if (!community || typeof community.publishLocalCoin !== 'function') return;
  const published = await community.publishLocalCoin({
    name: savedCoin.name,
    ticker: savedCoin.ticker,
    glyph: savedCoin.glyph,
    color: savedCoin.color
  });
  // WHY: an account switch during publication must never attach the previous user's coin to the new save.
  if (!community.getUser || !community.getUser() || community.getUser().id !== userId) return;
  savedCoin.cloudCoinId = published.coin.id;
  savedCoin.cloudPublished = true;
  saveGame(true);
  if (typeof renderMarketCards === 'function') renderMarketCards(false);
  if (published.liquidityError) {
    console.warn('AURUM legacy coin liquidity:', published.liquidityError.message);
    toast('Монета добавлена в общий каталог', 'Стартовую заявку на продажу не удалось выставить: ' + published.liquidityError.message, 'error', 'warn');
  } else {
    toast('Личная монета опубликована', savedCoin.name + ' (' + savedCoin.ticker + ') теперь видна другим игрокам.', 'success', 'rocket');
  }
}
const walletSync = {
  db: null, userId: null, ready: false, suppress: false,
  pending: 0, retryDelta: null, retryId: null,
  timer: null, inflight: null, lastCloudCash: null
};
function installBalanceObserver() {
  if (!state || Object.getOwnPropertyDescriptor(state, 'balance')?.get) return;
  let current = Number(state.balance) || 0;
  Object.defineProperty(state, 'balance', {
    configurable: true, enumerable: true,
    get() { return current; },
    set(next) {
      const value = Number(next);
      const normalized = Number.isFinite(value) ? value : 0;
      const delta = normalized - current;
      current = normalized;
      if (!walletSync.suppress && walletSync.ready && Math.abs(delta) > 1e-9) {
        walletSync.pending += delta;
        scheduleWalletSync();
      }
    }
  });
}
function scheduleWalletSync(delay = 5000) {
  if (!walletSync.ready || walletSync.timer) return;
  // Throttle rather than debounce: passive income changes the balance every second.
  walletSync.timer = setTimeout(() => {
    walletSync.timer = null;
    flushWalletSync();
  }, delay);
}
function setBalanceFromCloud(value, preservePending = true) {
  const cash = Math.max(0, Number(value) || 0);
  const pending = preservePending && walletSync.ready ? walletSync.pending : 0;
  walletSync.lastCloudCash = cash;
  walletSync.suppress = true;
  if (!preservePending) walletSync.pending = 0;
  if (state) {
    state.balance = cash + pending;
    renderHeader();
    if (typeof renderTradePanel === 'function') renderTradePanel();
    if (typeof renderMarketMetrics === 'function') renderMarketMetrics();
  }
  walletSync.suppress = false;
}
async function flushWalletSync() {
  clearTimeout(walletSync.timer);
  walletSync.timer = null;
  if (!walletSync.ready || !walletSync.db || !walletSync.userId) return false;
  if (walletSync.inflight) return walletSync.inflight;
  if (walletSync.retryDelta == null) {
    if (Math.abs(walletSync.pending) < 1e-8) return true;
    walletSync.retryDelta = walletSync.pending;
    walletSync.pending = 0;
    walletSync.retryId = crypto.randomUUID();
  }
  const delta = walletSync.retryDelta;
  const requestId = walletSync.retryId;
  if (walletSync.userId) localStorage.setItem('aurum_pending_wallet_' + walletSync.userId, JSON.stringify({ retryDelta: delta, retryId: requestId, pending: walletSync.pending }));
  walletSync.inflight = (async () => {
    try {
      const result = await walletSync.db.rpc('aurum_adjust_wallet', {
        p_delta: Number(delta.toFixed(10)),
        p_reason: 'game_balance_change',
        p_request_id: requestId
      });
      if (result.error) throw result.error;
      const cloudCash = Number(result.data && result.data.cash);
      walletSync.lastCloudCash = Number.isFinite(cloudCash) ? cloudCash : walletSync.lastCloudCash;
      // The idempotency key stays fixed until the server confirms this exact batch.
      walletSync.retryDelta = null;
      walletSync.retryId = null;
      if (walletSync.userId) localStorage.removeItem('aurum_pending_wallet_' + walletSync.userId);
      const queued = walletSync.pending;
      if (Number.isFinite(cloudCash)) setBalanceFromCloud(cloudCash + queued, false);
      walletSync.pending = queued;
      return true;
    } catch (error) {
      const message = String(error && error.message || error);
      if (/недостаточно средств|insufficient funds/i.test(message)) {
        walletSync.retryDelta = null;
        walletSync.retryId = null;
        walletSync.pending = 0;
        try {
          const current = await walletSync.db.rpc('aurum_get_wallet');
          if (!current.error) setBalanceFromCloud(current.data.cash, false);
        } catch (_) {}
        toast('Баланс обновлён', 'Доступные средства изменились на другом устройстве. Показан баланс сервера.', 'info', 'cash');
        return false;
      }
      // Retry the same request ID so a timed-out successful request cannot be applied twice.
      console.warn('AURUM cloud balance sync:', message);
      scheduleWalletSync(4000);
      return false;
    } finally {
      walletSync.inflight = null;
      if (walletSync.retryDelta != null || Math.abs(walletSync.pending) >= 1e-8) scheduleWalletSync(5000);
    }
  })();
  return walletSync.inflight;
}
function clearCloudBuiltinHoldings() {
  if (!state) return;
  COIN_DEFS.forEach(def => { delete state.holdings[def.id]; });
  renderPortfolio();
  renderMarketMetrics();
}
async function connectCloudWallet(detail) {
  const community = window.AurumCommunity;
  const user = detail && detail.user || (community && community.getUser && community.getUser());
  if (!user || !community || !community.db) {
    if (cloudProgressSync.ready) await flushCloudProgressSync();
    cloudProgressSync.ready = false;
    cloudProgressSync.userId = null;
    cloudProgressSync.db = null;
    cloudProgressSync.queued = false;
    clearTimeout(cloudProgressSync.timer);
    cloudProgressSync.timer = null;
    if (walletSync.userId) clearCloudBuiltinHoldings();
    walletSync.ready = false;
    walletSync.userId = null;
    walletSync.pending = 0;
    walletSync.retryDelta = null;
    walletSync.retryId = null;
    clearTimeout(walletSync.timer);
    walletSync.timer = null;
    return;
  }
  // Token refreshes and INITIAL_SESSION callbacks must not reset a live sync queue.
  if (walletSync.userId === user.id && walletSync.ready) return;
  if (walletSync.userId && walletSync.userId !== user.id) {
    const progressSynced = await flushCloudProgressSync();
    const synced = await flushWalletSync();
    if (!progressSynced || !synced) {
      toast('Смена аккаунта приостановлена', 'Сначала синхронизируйте баланс предыдущего аккаунта.', 'error', 'warn');
      return;
    }
    walletSync.pending = 0;
    walletSync.retryDelta = null;
    walletSync.retryId = null;
    clearCloudBuiltinHoldings();
  }
  walletSync.db = community.db;
  walletSync.userId = user.id;
  walletSync.ready = false;
  try {
    const pendingRaw = localStorage.getItem('aurum_pending_wallet_' + user.id);
    if (pendingRaw) {
      const pending = JSON.parse(pendingRaw);
      walletSync.retryDelta = Number.isFinite(Number(pending.retryDelta)) ? Number(pending.retryDelta) : null;
      walletSync.retryId = pending.retryId || null;
      walletSync.pending = Number(pending.pending) || 0;
    }
  } catch (error) { console.warn('AURUM pending wallet recovery:', error); }
  cloudProgressSync.ready = false;
  clearTimeout(cloudProgressSync.timer);
  cloudProgressSync.timer = null;
  cloudProgressSync.db = community.db;
  cloudProgressSync.userId = user.id;
  cloudProgressSync.queued = false;
  try {
    const localOwner = localStorage.getItem(CLOUD_PROGRESS_KEY);
    const initialCash = localOwner && localOwner !== user.id ? START_BALANCE : state.balance;
    const result = await walletSync.db.rpc('aurum_get_wallet', {
      p_initial_cash: Math.max(0, Math.min(Number(initialCash) || START_BALANCE, 1000000000000))
    });
    if (result.error) throw result.error;
    if (!community.getUser || !community.getUser() || community.getUser().id !== user.id) return;
    setBalanceFromCloud(result.data.cash, false);
    const progressStatus = await loadCloudProgress(walletSync.db, user.id, Number(result.data.cash));
    if (!community.getUser || !community.getUser() || community.getUser().id !== user.id) return;
    walletSync.ready = true;
    cloudProgressSync.ready = true;
    // WHY: migrate a pre-existing personal token only after the correct account's cloud save is restored.
    try {
      await publishSavedPersonalCoin(community, user.id);
    } catch (coinError) {
      console.warn('AURUM saved coin publication:', coinError.message || coinError);
      toast('Не удалось опубликовать личную монету', coinError.message || 'Проверьте соединение и повторите вход.', 'error', 'warn');
    }
    if (walletSync.retryDelta != null || Math.abs(walletSync.pending) >= 1e-8) flushWalletSync();
    const status = document.getElementById('saveStatus');
    if (status) status.textContent = 'облачный прогресс загружен';
    window.dispatchEvent(new CustomEvent('aurum-wallet-ready', { detail: { cash: Number(result.data.cash), progress: progressStatus } }));
    saveGame(true);
  } catch (error) {
    walletSync.ready = false;
    cloudProgressSync.ready = false;
    console.warn('AURUM wallet connection:', error.message || error);
    toast('Облачный баланс недоступен', 'Игра продолжает работать с локальным сохранением. Проверьте соединение и войдите снова.', 'error', 'warn');
  }
}
window.AurumGameBridge = {
  setRemoteBalance: setBalanceFromCloud,
  flushBalanceSync: flushWalletSync,
  flushProgressSync: flushCloudProgressSync,
  saveLocalProgress: () => saveGame(true),
  async prepareSignOut() {
    saveGame(true);
    const timed = promise => Promise.race([promise, new Promise(resolve => setTimeout(() => resolve(false), 3500))]);
    const progressSaved = await timed(flushCloudProgressSync());
    const balanceSaved = await timed(flushWalletSync());
    if (!balanceSaved && walletSync.userId) {
      localStorage.setItem('aurum_pending_wallet_' + walletSync.userId, JSON.stringify({
        retryDelta: walletSync.retryDelta, retryId: walletSync.retryId, pending: walletSync.pending
      }));
    }
    return { progressSaved, balanceSaved };
  },
  getBalance: () => Number(state && state.balance || 0),
  isCloudReady: () => walletSync.ready,
  applyCloudBuiltinMarket(assets, positions) {
    if (!state) return;
    const builtinIds = new Set(COIN_DEFS.map(d => d.id));
    (assets || []).forEach(asset => {
      const m = state.market[asset.id];
      if (!m || !builtinIds.has(asset.id)) return;
      const next = Number(asset.price);
      if (Number.isFinite(next) && next > 0) {
        m.tickDir = next >= Number(m.price) ? 1 : -1;
        m.price = next;
      }
      m.open24 = Number(asset.open_24) || m.open24;
      m.change24 = Number(asset.change_24) || 0;
      m.history = Array.isArray(asset.history) && asset.history.length
        ? asset.history.map(Number).filter(v => Number.isFinite(v) && v > 0)
        : [m.price];
      m.volume = asset.volume_label || m.volume;
    });
    Object.keys(state.holdings).forEach(id => {
      if (builtinIds.has(id)) delete state.holdings[id];
    });
    (positions || []).forEach(position => {
      const qty = Number(position.quantity) || 0;
      if (builtinIds.has(position.asset_id) && qty > 1e-10) {
        state.holdings[position.asset_id] = { qty, avg: Number(position.avg_price) || 0 };
      }
    });
    renderPriceNodes(false);
    updateMainChange();
    renderHeader();
    renderPortfolio();
    renderMarketMetrics();
    if (state.tab === 'exchange') renderMarketCards(false);
    saveGame(true);
    if (typeof updateMainChart === 'function') updateMainChart();
    if (typeof updateSparkCharts === 'function') updateSparkCharts();
  },
  async refreshCloudBuiltinMarket() {
    if (!walletSync.ready || !walletSync.db || !walletSync.userId) return false;
    // Import this browser's old local portfolio once for its first linked account.
    // Do not copy one account's local holdings into a different account on shared devices.
    const localOwner = localStorage.getItem('aurum_cloud_owner');
    if (!localOwner) {
      const legacy = COIN_DEFS.map(def => {
        const holding = state.holdings[def.id];
        return holding && Number(holding.qty) > 1e-10
          ? { asset_id: def.id, quantity: Number(holding.qty), avg_price: Number(holding.avg) || def.base }
          : null;
      }).filter(Boolean);
      const imported = await walletSync.db.rpc('aurum_import_legacy_positions', { p_positions: legacy });
      if (imported.error) throw imported.error;
      localStorage.setItem('aurum_cloud_owner', walletSync.userId);
    }
    const [assets, positions] = await Promise.all([
      walletSync.db.from('aurum_market_assets').select('id,price,open_24,change_24,history,volume_label,updated_at'),
      walletSync.db.from('aurum_asset_positions').select('asset_id,quantity,avg_price').eq('user_id', walletSync.userId)
    ]);
    if (assets.error) throw assets.error;
    if (positions.error) throw positions.error;
    this.applyCloudBuiltinMarket(assets.data || [], positions.data || []);
    return true;
  },
  async tickCloudBuiltinMarket() {
    if (!walletSync.ready || !walletSync.db) return false;
    const result = await walletSync.db.rpc('aurum_tick_builtin_assets');
    if (result.error) throw result.error;
    return true;
  },
  async tradeBuiltinAsset(assetId, side, amount) {
    if (!walletSync.ready || !walletSync.db) throw new Error('Войдите в аккаунт и дождитесь синхронизации кошелька.');
    const synced = await flushWalletSync();
    if (!synced) throw new Error('Сначала дождитесь синхронизации общего баланса.');
    const result = await walletSync.db.rpc('aurum_trade_builtin_asset', {
      p_asset_id: assetId, p_side: side, p_amount: Number(amount), p_request_id: crypto.randomUUID()
    });
    if (result.error) throw result.error;
    const receipt = result.data || {};
    if (Number.isFinite(Number(receipt.cash))) setBalanceFromCloud(receipt.cash, false);
    await this.refreshCloudBuiltinMarket();
    return receipt;
  }
};
window.addEventListener('aurum-auth-change', event => {
  connectCloudWallet(event.detail || {});
});

const charts = { main: null, own: null, sparks: {} };
const ui = { coinGlyph: 'coin', coinColor: COLORS[0] };

/* ---------- утилиты ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const byId = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function usd(v, digits = 2) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '$0.00';
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function compactUsd(v) {
  const n = Number(v) || 0;
  const sign = n < 0 ? '−' : '';
  const a = Math.abs(n);
  if (a >= 1e9) return sign + '$' + (a / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
  if (a >= 1e6) return sign + '$' + (a / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
  if (a >= 100000) return sign + '$' + Math.round(a).toLocaleString('en-US');
  return (n < 0 ? '−' : '') + usd(a);
}
function priceFmt(v) {
  const n = Number(v) || 0;
  let d = 2;
  if (n > 0 && n < 0.01) d = 8;
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function qtyFmt(v) {
  const n = Number(v) || 0;
  if (n === 0) return '0';
  if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}
function pct(v, digits = 1) {
  const n = Number(v) || 0;
  return (n > 0 ? '+' : '') + n.toFixed(digits) + '%';
}
function timeShort(ts = Date.now()) {
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function mmss(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function hexToRgba(hex, alpha) {
  let h = String(hex || '#F5C542').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const num = parseInt(h, 16);
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
}
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/* ============================================================
   СОСТОЯНИЕ И ЭКОНОМИКА
   ============================================================ */
function seedHistory(price, points = 72, drift = 0.0015) {
  const arr = [];
  let p = price * rnd(0.91, 1.06);
  for (let i = 0; i < points - 1; i++) {
    p = Math.max(price * 0.22, p * (1 + rnd(-0.021, 0.021) + drift));
    arr.push(p);
  }
  arr.push(price);
  return arr;
}
function makeMarketEntry(def) {
  const history = seedHistory(def.base);
  const open24 = history[0];
  return { price: def.base, open24, change24: ((def.base - open24) / open24) * 100, history, volume: def.volume };
}
function createInitialState() {
  const market = {};
  COIN_DEFS.forEach(d => { market[d.id] = makeMarketEntry(d); });
  return {
    version: 2,
    highestNetWorth: START_BALANCE,
    balance: START_BALANCE,
    holdings: {},
    market,
    myCoin: null,
    selectedCoin: 'bitcoin',
    tradeMode: 'buy',
    chartRange: 48,
    tab: 'exchange',
    sort: 'change',
    upgrades: Object.fromEntries(UPGRADE_DEFS.map(u => [u.id, 0])),
    companies: Object.fromEntries(COMPANY_DEFS.map(c => [c.id, 0])),
    employees: Object.fromEntries(EMPLOYEE_DEFS.map(e => [e.id, 0])),
    taxItems: Object.fromEntries(TAX_ITEM_DEFS.map(t => [t.id, false])),
    taxPaid: 0,
    totalEarned: 0,
    taxHistory: [],
    investors: [],
    offers: [],
    offersRefresh: 120,
    reputationBonus: 0,
    timer: 0,
    boostCount: 0,
    debt: 0,
    debtStage: 0,
    debtWarned: false,
    bankruptcies: 0,
    minuteBucket: { income: 0, tax: 0, salary: 0, investor: 0 },
    createdAt: Date.now(),
    lastSaved: Date.now()
  };
}
function hydrate(saved) {
  const base = createInitialState();
  if (!saved || typeof saved !== 'object') return base;
  const s = { ...base, ...saved };
  s.market = { ...base.market, ...(saved.market || {}) };
  s.upgrades = { ...base.upgrades, ...(saved.upgrades || {}) };
  s.companies = { ...base.companies, ...(saved.companies || {}) };
  s.employees = { ...base.employees, ...(saved.employees || {}) };
  s.taxItems = { ...base.taxItems, ...(saved.taxItems || {}) };
  s.holdings = saved.holdings && typeof saved.holdings === 'object' ? saved.holdings : {};
  s.investors = Array.isArray(saved.investors) ? saved.investors : [];
  s.offers = Array.isArray(saved.offers) ? saved.offers : [];
  s.taxHistory = Array.isArray(saved.taxHistory) ? saved.taxHistory : [];
  s.reputationBonus = Number(saved.reputationBonus) || 0;
  const legacyLevel = clamp(Number(saved._levelIdx) || 0, 0, LEVELS.length - 1);
  s.highestNetWorth = Math.max(LEVELS[legacyLevel].min, START_BALANCE, Number(saved.highestNetWorth) || 0);
  s.boostCount = Number(saved.boostCount) || 0;
  s.debt = Math.max(0, Number(saved.debt) || 0);
  s.debtStage = Number(saved.debtStage) || 0;
  s.bankruptcies = Number(saved.bankruptcies) || 0;
  s.minuteBucket = { income: 0, tax: 0, salary: 0, investor: 0, ...(saved.minuteBucket || {}) };
  const ids = new Set([...COIN_DEFS.map(d => d.id), 'own']);
  Object.keys(s.holdings).forEach(id => { if (!ids.has(id)) delete s.holdings[id]; });
  COIN_DEFS.forEach(d => {
    const m = s.market[d.id];
    if (!m || !Number.isFinite(Number(m.price)) || !Array.isArray(m.history)) s.market[d.id] = makeMarketEntry(d);
    else if (!Number.isFinite(Number(m.open24))) m.open24 = d.base;
  });
  if (s.myCoin) {
    s.myCoin.holders = Number.isFinite(Number(s.myCoin.holders)) ? Number(s.myCoin.holders) : 420;
    if (!s.myCoin.glyph) s.myCoin.glyph = 'coin';
    if (!s.market.own || !Array.isArray(s.market.own.history)) {
      s.market.own = { price: 0.1, open24: 0.1, change24: 0, history: seedHistory(0.1), volume: '—' };
    }
    if (!Number.isFinite(Number(s.market.own.open24)) || Number(s.market.own.open24) <= 0) s.market.own.open24 = Number(s.market.own.price) || 0.1;
    if (!Number.isFinite(Number(s.market.own.price)) || Number(s.market.own.price) <= 0) s.market.own.price = 0.1;
  } else {
    delete s.holdings.own;
    delete s.market.own;
  }
  s.balance = Math.max(0, Number(s.balance) || 0);
  s.timer = clamp(Number(s.timer) || 0, 0, 60);
  s.chartRange = [24, 48, 72].includes(Number(s.chartRange)) ? Number(s.chartRange) : 48;
  if (!['exchange', 'coin', 'upgrades', 'companies', 'employees', 'investors', 'taxes', 'leaderboard'].includes(s.tab)) s.tab = 'exchange';
  return s;
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? hydrate(JSON.parse(raw)) : createInitialState();
  } catch (err) {
    console.warn('Не удалось загрузить сохранение', err);
    return createInitialState();
  }
}
function saveGame(silent = true) {
  try {
    state.lastSaved = Date.now();
    const localSnapshot = JSON.stringify(state);
    localStorage.setItem(SAVE_KEY, localSnapshot);
    if (cloudProgressSync.userId) localStorage.setItem('aurum_game_save_' + cloudProgressSync.userId, localSnapshot);
    scheduleCloudProgressSync();
    const el = byId('saveStatus');
    if (el) el.textContent = cloudProgressSync.ready ? 'синхронизация с облаком…' : 'сохранено в ' + timeShort(state.lastSaved);
    if (!silent) toast('Прогресс записан', cloudProgressSync.ready ? 'Состояние отправляется в облако AURUM.' : 'Состояние сохранено локально.', 'success', 'automation');
    return true;
  } catch (err) {
    console.warn(err);
    if (!silent) toast('Ошибка сохранения', 'Браузер не разрешил запись в localStorage.', 'error', 'warn');
    return false;
  }
}
function coinMeta(id) {
  if (id === 'own') {
    if (!state.myCoin) return null;
    return { ...state.myCoin, base: 0.1, volume: 'ваша биржа' };
  }
  return COIN_DEFS.find(c => c.id === id) || null;
}
function getCoin(id) {
  const meta = coinMeta(id);
  if (!meta || !state.market[id]) return null;
  return { ...meta, ...state.market[id] };
}
function allCoins() {
  const arr = COIN_DEFS.map(d => getCoin(d.id)).filter(Boolean);
  if (state.myCoin && state.market.own) arr.push(getCoin('own'));
  return arr;
}
function portfolioValue() {
  return Object.entries(state.holdings).reduce((sum, [id, h]) => {
    const c = getCoin(id);
    return sum + (c ? (Number(h.qty) || 0) * c.price : 0);
  }, 0);
}
function portfolioCost() {
  return Object.entries(state.holdings).reduce((sum, [id, h]) => sum + (Number(h.qty) || 0) * (Number(h.avg) || 0), 0);
}
function netWorth() { return state.balance + portfolioValue(); }
function companyCount() { return COMPANY_DEFS.filter(c => (state.companies[c.id] || 0) > 0).length; }
function totalUpgradeLevels() { return Object.values(state.upgrades).reduce((a, b) => a + (Number(b) || 0), 0); }
function staffLevels() { return Object.values(state.employees).reduce((a, b) => a + (Number(b) || 0), 0); }
function levelInfo() {
  const nw = netWorth();
  // WHY: player rank is a milestone; spending cash must not erase a previously reached level.
  state.highestNetWorth = Math.max(Number(state.highestNetWorth) || START_BALANCE, nw);
  let idx = 0;
  LEVELS.forEach((l, i) => { if (state.highestNetWorth >= l.min) idx = i; });
  state._levelIdx = idx;
  const current = LEVELS[idx];
  const next = LEVELS[idx + 1] || null;
  const progress = next ? clamp((state.highestNetWorth - current.min) / (next.min - current.min) * 100, 0, 100) : 100;
  return { idx, name: current.name, next, progress, netWorth: nw, highestNetWorth: state.highestNetWorth };
}
function taxRateValue() {
  const accountant = state.employees.accountant || 0;
  const purchased = TAX_ITEM_DEFS.reduce((sum, t) => sum + (state.taxItems[t.id] ? t.reduction : 0), 0);
  return clamp(TAX_BASE - accountant * 2 - purchased, 2, TAX_BASE);
}
function reputation() {
  const lvl = levelInfo().idx;
  return Math.floor(10 + lvl * 24 + companyCount() * 9 + totalUpgradeLevels() * 1.5 + staffLevels() * 5 + state.taxPaid / 750 + state.reputationBonus);
}
function farmFactor() { return clamp(netWorth() / FARM_CAPITAL_FULL, 0.05, 1.5); }
function companyIncome() {
  return COMPANY_DEFS.reduce((sum, c) => {
    const lvl = state.companies[c.id] || 0;
    return lvl > 0 ? sum + c.income * (1 + 0.55 * (lvl - 1)) : sum;
  }, 0);
}
function upgradeIncomeRaw() {
  return UPGRADE_DEFS.reduce((sum, u) => sum + (state.upgrades[u.id] || 0) * u.income, 0);
}
function upgradeIncomeEffective() {
  const farmsRaw = (state.upgrades.farms || 0) * 12;
  return upgradeIncomeRaw() - farmsRaw + farmsRaw * farmFactor();
}
function ownCoinIncome() {
  if (!state.myCoin || !state.market.own) return 0;
  return state.market.own.price * (Number(state.myCoin.holders) || 0) * 0.05;
}
/* Пассивный доход = доход с личного капитала + портфель + инфраструктура.
   Чистый доход может быть отрицательным — тогда растёт долг. */
function finance() {
  const nw = netWorth();
  const capitalYield = nw * CAPITAL_RATE;
  const portfolio = portfolioValue();
  const aiLvl = state.upgrades.ai || 0;
  const portfolioRate = 0.002 + aiLvl * 0.00025;
  const portfolioYield = portfolio * portfolioRate;
  const upgrades = upgradeIncomeEffective();
  const companies = companyIncome();
  const own = ownCoinIncome();
  const holdingsBonus = companyCount() >= 3 ? 1.2 : 1;
  const employeeBonus = (state.employees.programmer || 0) * 0.05 + (state.employees.economist || 0) * 0.03 + (state.employees.marketer || 0) * 0.04;
  const gross = (capitalYield + portfolioYield + upgrades + companies + own) * holdingsBonus * (1 + employeeBonus);
  const salary = EMPLOYEE_DEFS.reduce((sum, e) => {
    const lvl = state.employees[e.id] || 0;
    return sum + (lvl > 0 ? e.salary * (1 + 0.45 * (lvl - 1)) : 0);
  }, 0);
  const investorPct = state.investors.reduce((sum, i) => sum + (Number(i.percent) || 0), 0);
  const investorShare = gross * investorPct / 100;
  const taxRate = taxRateValue();
  const taxableRaw = gross - salary - investorShare;
  const tax = Math.max(0, taxableRaw) * taxRate / 100;
  const net = taxableRaw - tax;
  return {
    nw, capitalYield, portfolio, portfolioRate, portfolioYield,
    upgrades, companies, own, holdingsBonus, employeeBonus,
    gross, salary, investorPct, investorShare,
    taxRate, taxable: Math.max(0, taxableRaw), tax, net
  };
}

/* ============================================================
   УВЕДОМЛЕНИЯ И МОДАЛКИ
   ============================================================ */
function toast(title, text = '', type = 'gold', icon = 'spark') {
  if (state && state._quiet) return;
  const root = byId('toastRoot');
  if (!root) return;
  while (root.children.length >= 4) root.removeChild(root.firstElementChild);
  const el = document.createElement('div');
  el.className = 'toast ' + (type === 'gold' ? '' : type);
  el.innerHTML = `<div class="toast-icon">${iconGlyph(icon)}</div><div class="toast-content"><div class="toast-title">${esc(title)}</div>${text ? `<div class="toast-text">${esc(text)}</div>` : ''}</div><button class="toast-close" aria-label="Закрыть">×</button>`;
  root.appendChild(el);
  const close = () => {
    if (!el.isConnected) return;
    el.classList.add('hide');
    setTimeout(() => el.remove(), 260);
  };
  // WHY: the whole notification is a dismissal target, not only the small close icon.
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', 'Закрыть уведомление: ' + title);
  el.style.cursor = 'pointer';
  el.addEventListener('click', close);
  el.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      close();
    }
  });
  setTimeout(close, 4200);
}
function openModal(html, danger = false) {
  const card = byId('modalCard');
  card.className = 'modal-card' + (danger ? ' danger' : '');
  card.innerHTML = html;
  byId('modalRoot').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  byId('modalRoot').classList.remove('open');
  document.body.style.overflow = '';
}

/* ============================================================
   ГРАФИКИ
   ============================================================ */
function chartLabels(n) {
  const labels = [];
  const now = Date.now();
  for (let i = n - 1; i >= 0; i--) labels.push(timeShort(now - i * 2000).slice(0, 5));
  return labels;
}
function setupChartDefaults() {
  if (!window.Chart) return;
  Chart.defaults.font.family = "'Manrope', sans-serif";
  Chart.defaults.font.size = 10;
  Chart.defaults.color = '#7E8CA2';
  Chart.defaults.borderColor = 'rgba(255,255,255,.055)';
  Chart.defaults.animation.duration = 350;
}
function initMainChart() {
  const canvas = byId('mainChart');
  if (!canvas || !window.Chart) return;
  if (charts.main) { charts.main.destroy(); charts.main = null; }
  const coin = getCoin(state.selectedCoin) || allCoins()[0];
  if (!coin) return;
  const n = clamp(state.chartRange, 2, coin.history.length);
  const data = coin.history.slice(-n);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, hexToRgba(coin.color, 0.3));
  grad.addColorStop(1, hexToRgba(coin.color, 0));
  charts.main = new Chart(ctx, {
    type: 'line',
    data: { labels: chartLabels(n), datasets: [{ label: coin.ticker, data, borderColor: coin.color, borderWidth: 2, pointRadius: 0, pointHoverRadius: 3, pointHoverBackgroundColor: '#fff', pointHoverBorderColor: coin.color, tension: 0.32, fill: true, backgroundColor: grad }] },
    options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(16,23,36,.96)', borderColor: 'rgba(255,255,255,.13)', borderWidth: 1,
          titleColor: '#93A1B5', titleFont: { size: 9, weight: '600' }, bodyColor: '#fff', bodyFont: { size: 12, weight: '700', family: "'JetBrains Mono', monospace" },
          padding: 10, displayColors: false, callbacks: { label: (c) => priceFmt(c.parsed.y) }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 7, color: '#617087', font: { size: 9 }, maxRotation: 0 } },
        y: { position: 'right', grid: { color: 'rgba(255,255,255,.045)' }, border: { display: false }, ticks: { maxTicksLimit: 5, color: '#617087', font: { size: 9 }, callback: (v) => priceFmt(v) }, beginAtZero: false }
      }
    }
  });
}
function updateMainChart() {
  if (!charts.main) return;
  const coin = getCoin(state.selectedCoin);
  if (!coin) return;
  const n = clamp(state.chartRange, 2, coin.history.length);
  charts.main.data.labels = chartLabels(n);
  charts.main.data.datasets[0].data = coin.history.slice(-n);
  charts.main.data.datasets[0].label = coin.ticker;
  charts.main.data.datasets[0].borderColor = coin.color;
  charts.main.data.datasets[0].pointHoverBorderColor = coin.color;
  charts.main.update('none');
}
function updateMainChange() {
  const coin = getCoin(state.selectedCoin);
  const ch = byId('mainChange');
  if (!coin || !ch) return;
  ch.className = 'change ' + (coin.change24 >= 0.05 ? 'up' : coin.change24 <= -0.05 ? 'down' : 'flat');
  ch.innerHTML = `<svg class="icon"><use href="#i-trend-${coin.change24 >= 0 ? 'up' : 'down'}"/></svg>${pct(coin.change24)} · 24ч`;
}
function initSparkline(id, coin) {
  const canvas = byId('spark-' + id);
  if (!canvas || !window.Chart) return;
  if (charts.sparks[id]) { charts.sparks[id].destroy(); delete charts.sparks[id]; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c = coin || getCoin(id);
  if (!c) return;
  const data = c.history.slice(-32);
  const up = data.length > 1 && data[data.length - 1] >= data[0];
  const color = up ? '#2BD9A2' : '#FF5C6C';
  const grad = ctx.createLinearGradient(0, 0, 0, 50);
  grad.addColorStop(0, hexToRgba(color, 0.26));
  grad.addColorStop(1, hexToRgba(color, 0));
  const ch = new Chart(ctx, {
    type: 'line', data: { labels: data.map((_, i) => i), datasets: [{ data, borderColor: color, borderWidth: 1.6, pointRadius: 0, tension: 0.35, fill: true, backgroundColor: grad }] },
    options: { responsive: true, maintainAspectRatio: false, animation: { duration: 280 }, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, events: [] }
  });
  charts.sparks[id] = ch;
}
function updateSparklines() {
  allCoins().forEach(c => {
    const chart = charts.sparks[c.id];
    if (!chart) return;
    const data = c.history.slice(-32);
    const up = data.length > 1 && data[data.length - 1] >= data[0];
    const color = up ? '#2BD9A2' : '#FF5C6C';
    chart.data.datasets[0].data = data;
    chart.data.datasets[0].borderColor = color;
    chart.data.datasets[0].backgroundColor = hexToRgba(color, 0.12);
    chart.update('none');
  });
}
function initOwnChart() {
  const canvas = byId('ownMainChart');
  if (!canvas || !window.Chart || !state.myCoin) return;
  if (charts.own) { charts.own.destroy(); charts.own = null; }
  const coin = getCoin('own');
  if (!coin) return;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 200);
  grad.addColorStop(0, hexToRgba(coin.color, 0.38));
  grad.addColorStop(1, hexToRgba(coin.color, 0));
  charts.own = new Chart(ctx, {
    type: 'line',
    data: { labels: chartLabels(Math.min(60, coin.history.length)), datasets: [{ data: coin.history.slice(-60), borderColor: coin.color, borderWidth: 2, pointRadius: 0, tension: 0.35, fill: true, backgroundColor: grad }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(16,23,36,.96)', bodyColor: '#fff', callbacks: { label: c => priceFmt(c.parsed.y) } } }, scales: { x: { display: false }, y: { display: false } } }
  });
}
function updateOwnChart() {
  if (!charts.own || !state.market.own) return;
  const coin = getCoin('own');
  charts.own.data.labels = chartLabels(Math.min(60, coin.history.length));
  charts.own.data.datasets[0].data = coin.history.slice(-60);
  charts.own.update('none');
}

/* ============================================================
   RENDER: ШАПКА
   ============================================================ */
function flashPrice(el, dir) {
  if (!dir || !el) return;
  el.classList.remove('flash-up', 'flash-down');
  void el.offsetWidth;
  el.classList.add(dir > 0 ? 'flash-up' : 'flash-down');
  setTimeout(() => el.classList.remove('flash-up', 'flash-down'), 850);
}
function renderHeader() {
  const f = finance();
  const lvl = levelInfo();
  const balEl = byId('hBalance');
  if (balEl) {
    balEl.textContent = compactUsd(state.balance);
    balEl.title = usd(state.balance) + (walletSync.ready ? ' · единый облачный баланс AURUM' : ' · локальный режим');
  }
  const incEl = byId('hIncome');
  if (incEl) {
    incEl.textContent = (f.net >= 0 ? '+' : '−') + compactUsd(Math.abs(f.net)) + '/мин';
    incEl.style.color = f.net >= 0 ? 'var(--green)' : 'var(--red)';
    incEl.title = `Валовой ${usd(f.gross)}/мин · зарплаты ${usd(f.salary)} · инвесторам ${usd(f.investorShare)} · налог ${usd(f.tax)}`;
  }
  const nwEl = byId('hNetworth');
  if (nwEl) { nwEl.textContent = compactUsd(lvl.netWorth); nwEl.title = usd(lvl.netWorth) + ' (баланс + портфель)'; }
  const taxEl = byId('hTax');
  if (taxEl) { taxEl.textContent = f.taxRate.toFixed(0) + '%'; taxEl.style.color = f.taxRate <= 5 ? 'var(--green)' : 'var(--text)'; taxEl.title = `Списание: ${usd(f.tax)}/мин`; }
  const taxAmount = byId('hTaxAmount');
  if (taxAmount) { taxAmount.textContent = '−' + compactUsd(f.tax) + '/мин'; taxAmount.title = usd(f.tax) + ' в минуту'; }
  /* долг */
  const debtBox = byId('debtBox');
  const topStats = document.querySelector('.top-stats');
  if (debtBox && topStats) {
    const hasDebt = state.debt > 0.005;
    debtBox.classList.toggle('hidden', !hasDebt);
    topStats.classList.toggle('has-debt', hasDebt);
    if (hasDebt) {
      const hv = byId('hDebt'); if (hv) hv.textContent = compactUsd(state.debt);
      const hn = byId('hDebtNote'); if (hn) hn.textContent = '1%/мин · порог ' + compactUsd(BANKRUPTCY_LIMIT);
    }
  }
  const badge = byId('hLevelBadge'); if (badge) badge.textContent = 'УР. ' + (lvl.idx + 1);
  const name = byId('hLevelName'); if (name) name.textContent = lvl.name;
  const bar = byId('hLevelBar'); if (bar) bar.style.width = lvl.progress.toFixed(1) + '%';
  const next = byId('hLevelNext'); if (next) next.textContent = lvl.next ? 'до ранга «' + lvl.next.name + '»' : 'максимальный ранг';
  const pctEl = byId('hLevelPct'); if (pctEl) pctEl.textContent = Math.floor(lvl.progress) + '%';
  const nextPay = byId('incomeNext');
  if (nextPay) {
    nextPay.textContent = (f.net >= 0 ? '+' : '−') + compactUsd(Math.abs(f.net));
    nextPay.classList.toggle('neg', f.net < 0);
    nextPay.title = 'Чистый доход за следующую минуту: ' + usd(f.net);
  }
  const fb = byId('footBankrupt');
  if (fb) {
    fb.classList.toggle('hidden', !state.bankruptcies);
    fb.textContent = 'банкротств: ' + state.bankruptcies;
  }
}
function renderPriceNodes(animate = false) {
  document.querySelectorAll('[data-pid]').forEach(el => {
    const c = getCoin(el.dataset.pid);
    if (!c) return;
    const next = priceFmt(c.price);
    const prev = el.dataset.last;
    el.textContent = next;
    el.title = next;
    el.dataset.last = next;
    if (animate && prev && prev !== next) flashPrice(el, Number(c.tickDir || 0) >= 0 ? 1 : -1);
  });
  document.querySelectorAll('[data-change]').forEach(el => {
    const c = getCoin(el.dataset.change);
    if (!c || el.hasAttribute('data-keepown')) return;
    el.className = 'change ' + (c.change24 >= 0.05 ? 'up' : c.change24 <= -0.05 ? 'down' : 'flat');
    el.innerHTML = `<svg class="icon"><use href="#i-trend-${c.change24 >= 0 ? 'up' : 'down'}"/></svg>${pct(c.change24)}`;
  });
}

/* ============================================================
   RENDER: БИРЖА
   ============================================================ */
function renderCoinStrip() {
  const el = byId('coinStrip');
  if (!el) return;
  el.innerHTML = allCoins().map(c => `
    <button class="coin-chip ${state.selectedCoin === c.id ? 'active' : ''}" data-action="select-coin" data-coin="${c.id}" style="--c:${c.color}">
      <span class="dot" style="background:${c.color}"></span>${esc(c.ticker)}${c.id === 'own' ? ' · моя' : ''}
    </button>`).join('');
  document.querySelectorAll('#chartRanges button').forEach(b => b.classList.toggle('active', Number(b.dataset.range) === Number(state.chartRange)));
}
function renderSelectedHeader() {
  const coin = getCoin(state.selectedCoin) || allCoins()[0];
  if (!coin) return;
  state.selectedCoin = coin.id;
  const meta = byId('mainCoinMeta');
  if (meta) meta.innerHTML = `
    ${avatarHTML(coin)}
    <div style="min-width:0">
      <div class="coin-title">${esc(coin.name)}</div>
      <div class="coin-subline"><span class="ticker-pill">${esc(coin.ticker)}${coin.id === 'own' ? ' · ВАША' : ''}</span><span class="muted" style="font-size:9.5px">${coin.id === 'own' ? 'собственный актив' : 'спот · USD'}</span></div>
    </div>`;
  const p = byId('mainPrice');
  if (p) { p.textContent = priceFmt(coin.price); p.dataset.pid = coin.id; p.title = priceFmt(coin.price); }
  updateMainChange();
  const note = byId('mainChartNote');
  if (note) note.textContent = 'шаг цены каждые 2 сек · ' + (coin.id === 'own' ? 'ваш актив' : 'спот-рынок');
}
function renderTradePanel() {
  const el = byId('tradePanel');
  if (!el) return;
  const coin = getCoin(state.selectedCoin) || allCoins()[0];
  if (!coin) return;
  const holding = state.holdings[coin.id] || { qty: 0, avg: 0 };
  const buy = state.tradeMode !== 'sell';
  el.innerHTML = `
    <div class="trade-head">
      <div><div class="trade-title">Быстрая сделка</div><div class="trade-sub">спот · комиссия 0.1%</div></div>
      <span class="badge green"><span class="live-dot"></span>ОНЛАЙН</span>
    </div>
    <div class="trade-tabs">
      <button class="trade-tab buy ${buy ? 'active' : ''}" data-action="trade-mode" data-mode="buy">Купить</button>
      <button class="trade-tab sell ${!buy ? 'active' : ''}" data-action="trade-mode" data-mode="sell">Продать</button>
    </div>
    <div class="trade-asset">
      <div class="trade-asset-left">${avatarHTML(coin, 'sm')}<div style="min-width:0"><div class="coin-title">${esc(coin.name)}</div><span class="ticker-pill">${esc(coin.ticker)}</span></div></div>
      <span class="price" data-pid="${coin.id}">${priceFmt(coin.price)}</span>
    </div>
    <div class="field-label"><span>${buy ? 'Сумма сделки' : 'Количество монет'}</span><span>${buy ? 'доступно ' + compactUsd(state.balance) : 'в портфеле ' + qtyFmt(holding.qty)}</span></div>
    <div class="input-shell">
      ${buy ? '<span class="prefix">$</span>' : ''}
      <input id="tradeInput" inputmode="decimal" type="text" placeholder="${buy ? '0.00' : '0.0000'}" aria-label="${buy ? 'Сумма в долларах' : 'Количество монет'}">
      <span class="suffix">${buy ? 'USD' : esc(coin.ticker)}</span>
    </div>
    <div class="quick-row">
      <button class="quick-chip" data-action="quick-trade" data-pct="0.1">10%</button>
      <button class="quick-chip" data-action="quick-trade" data-pct="0.25">25%</button>
      <button class="quick-chip" data-action="quick-trade" data-pct="0.5">50%</button>
      <button class="quick-chip" data-action="quick-trade" data-pct="1">МАКС</button>
    </div>
    <div class="trade-summary" id="tradeEstimate"></div>
    <button class="btn ${buy ? 'btn-green' : 'btn-red'} btn-block" data-action="execute-trade">${buy ? 'Купить' : 'Продать'} ${esc(coin.ticker)}</button>
    <div class="trade-balance"><span>${buy ? 'Свободный баланс' : 'Средняя цена входа'}</span><strong>${buy ? usd(state.balance) : (holding.qty > 0 ? priceFmt(holding.avg) : '—')}</strong></div>
    <div class="trade-note">Ордер исполняется в текущую цену, проскальзывания нет — это симулятор.</div>`;
  const input = byId('tradeInput');
  if (input) input.addEventListener('input', () => renderTradeQuote(false));
  renderTradeQuote(false);
}
function renderTradeQuote() {
  const box = byId('tradeEstimate');
  const input = byId('tradeInput');
  if (!box || !input) return;
  const coin = getCoin(state.selectedCoin);
  if (!coin) return;
  const raw = Math.max(0, parseFloat(String(input.value).replace(',', '.')) || 0);
  const buy = state.tradeMode !== 'sell';
  if (buy) {
    const fee = raw * 0.001;
    const qty = coin.price > 0 ? (raw - fee) / coin.price : 0;
    box.innerHTML = `
      <div class="summary-line"><span>Вы получите</span><strong class="green">${qtyFmt(qty)} ${esc(coin.ticker)}</strong></div>
      <div class="summary-line"><span>Комиссия биржи</span><strong>${usd(fee)}</strong></div>
      <div class="summary-line"><span>Списание с баланса</span><strong class="gold">${usd(raw)}</strong></div>`;
  } else {
    const gross = raw * coin.price;
    const fee = gross * 0.001;
    box.innerHTML = `
      <div class="summary-line"><span>Стоимость по рынку</span><strong>${usd(gross)}</strong></div>
      <div class="summary-line"><span>Комиссия биржи</span><strong>${usd(fee)}</strong></div>
      <div class="summary-line"><span>Зачислится на баланс</span><strong class="green">${usd(Math.max(0, gross - fee))}</strong></div>`;
  }
}
function marketCardsHTML(coins) {
  // WHY: creator's local management token is already represented by its shared listing in the same market grid.
  coins = coins.filter(c => c.id !== 'own' || !state.myCoin?.cloudCoinId);
  return coins.map(c => `
    <div class="coin-card ${state.selectedCoin === c.id ? 'selected' : ''}" style="--c:${c.color}" data-action="select-coin" data-coin="${c.id}" tabindex="0" role="button" aria-label="Выбрать ${esc(c.name)}">
      <div class="coin-card-head">
        <div class="coin-id">${avatarHTML(c, 'sm')}<div class="coin-id-text"><div class="coin-title">${esc(c.name)}${c.id === 'own' ? '<span class="own-flag">МОЯ</span>' : ''}</div><span class="ticker-pill">${esc(c.ticker)}</span></div></div>
        <span class="change ${c.change24 >= 0.05 ? 'up' : c.change24 <= -0.05 ? 'down' : 'flat'}" data-change="${c.id}"><svg class="icon"><use href="#i-trend-${c.change24 >= 0 ? 'up' : 'down'}"/></svg>${pct(c.change24)}</span>
      </div>
      <div class="coin-card-price" data-pid="${c.id}" title="${priceFmt(c.price)}">${priceFmt(c.price)}</div>
      <div class="spark-wrap"><canvas id="spark-${c.id}"></canvas></div>
      <div class="coin-card-bottom"><span class="volume-label">${c.id === 'own' ? 'комиссия 5% с оборота' : 'объём 24ч · $' + esc(c.volume)}</span><span class="volume-label">${c.id === 'own' ? 'холдеров ' + (c.holders || 0).toLocaleString('ru-RU') : 'спот'}</span></div>
      <div class="coin-card-actions">
        <button class="btn btn-green btn-xs" data-action="market-trade" data-mode="buy" data-coin="${c.id}"><svg class="icon"><use href="#i-plus"/></svg>Купить</button>
        <button class="btn btn-red btn-xs" data-action="market-trade" data-mode="sell" data-coin="${c.id}"><svg class="icon"><use href="#i-trend-down"/></svg>Продать</button>
      </div>
    </div>`).join('');
}
function renderMarketCards(rebuildCharts = true) {
  const grid = byId('marketGrid');
  if (!grid) return;
  let coins = allCoins();
  if (state.sort === 'price') coins.sort((a, b) => b.price - a.price);
  else coins.sort((a, b) => b.change24 - a.change24);
  Object.keys(charts.sparks).forEach(k => { charts.sparks[k].destroy(); delete charts.sparks[k]; });
  grid.innerHTML = marketCardsHTML(coins);
  const count = byId('marketCount');
  if (count) count.textContent = coins.length + ' ' + plural(coins.length, 'актив', 'актива', 'активов');
  document.querySelectorAll('#marketSort .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.sort === state.sort));
  if (rebuildCharts) coins.forEach(c => initSparkline(c.id, c));
  // WHY: append community assets after rebuilding built-in cards so every player sees one unified market list.
  if (window.AurumCommunity && typeof window.AurumCommunity.renderExchangeCoins === 'function') {
    window.AurumCommunity.renderExchangeCoins();
  }
}
function renderMarketMetrics() {
  const f = finance();
  const coins = allCoins();
  const top = [...coins].sort((a, b) => b.change24 - a.change24)[0];
  const pv = byId('metricPortfolio'); if (pv) { pv.textContent = compactUsd(f.portfolio); pv.title = usd(f.portfolio); }
  const pnl = f.portfolio - portfolioCost();
  const pe = byId('metricPnl');
  if (pe) { pe.textContent = (pnl >= 0 ? '+' : '−') + compactUsd(Math.abs(pnl)); pe.style.color = pnl >= 0 ? 'var(--green)' : 'var(--red)'; pe.title = `Вложено ${usd(portfolioCost())}`; }
  const te = byId('metricTop');
  if (te && top) { te.textContent = `${top.ticker} ${pct(top.change24)}`; te.style.color = top.change24 >= 0 ? 'var(--green)' : 'var(--red)'; }
  const oe = byId('metricOwn');
  if (oe) {
    if (state.myCoin && state.market.own) { oe.textContent = `${esc(state.myCoin.ticker)} ${compactUsd(ownCoinIncome())}/мин`; oe.style.color = 'var(--gold)'; }
    else { oe.textContent = 'не создана'; oe.style.color = 'var(--muted)'; }
  }
  const insight = byId('marketInsight');
  if (insight && top) {
    const worst = [...coins].sort((a, b) => a.change24 - b.change24)[0];
    insight.innerHTML = `За сутки: <strong>${esc(top.ticker)} ${pct(top.change24)}</strong> в лидерах, <strong>${esc(worst.ticker)} ${pct(worst.change24)}</strong> проседает. Личный капитал приносит <strong>0.4%/мин</strong> — портфель добавляет ещё 0.2%.`;
  }
}
function renderPortfolio() {
  const el = byId('portfolioBody');
  if (!el) return;
  const items = Object.entries(state.holdings).filter(([, h]) => h && Number(h.qty) > 1e-10);
  const countEl = byId('portfolioNote');
  if (countEl) countEl.textContent = items.length ? `${items.length} ${plural(items.length, 'актив', 'актива', 'активов')} · стоимость ${usd(portfolioValue())}` : 'активы, которыми вы владеете';
  if (!items.length) {
    el.innerHTML = `<div class="empty-state">
      <div class="empty-icon"><svg class="icon"><use href="#i-wallet"/></svg></div>
      <div class="empty-title">Позиций пока нет</div>
      <div class="empty-text">Первая покупка добавит актив в портфель и 0.2% в минуту к доходу. Доход с личного капитала идёт независимо — 0.4% от чистой стоимости.</div>
      <button class="btn btn-gold btn-sm" data-action="scroll-market"><svg class="icon"><use href="#i-exchange"/></svg>К рынку</button>
    </div>`;
    return;
  }
  const rows = items.map(([id, h]) => {
    const c = getCoin(id);
    if (!c) return '';
    const value = h.qty * c.price;
    const cost = h.qty * h.avg;
    const pnl = value - cost;
    const pnlPct = cost > 0 ? pnl / cost * 100 : 0;
    return `<tr>
      <td><div class="pf-asset">${avatarHTML(c, 'sm')}<div><div class="name">${esc(c.name)}</div><span class="ticker-pill">${esc(c.ticker)}</span></div></div></td>
      <td class="pf-num">${qtyFmt(h.qty)}</td>
      <td class="pf-num">${priceFmt(h.avg)}</td>
      <td class="pf-num" data-pf-price="${c.id}" data-pid="${c.id}">${priceFmt(c.price)}</td>
      <td class="pf-num strong" data-pf-value="${c.id}">${usd(value)}</td>
      <td data-pf-cell="${c.id}"><span class="pf-pnl ${pnl >= 0 ? 'up' : 'down'}">${pnl >= 0 ? '+' : '−'}${usd(Math.abs(pnl))} · ${pct(pnlPct)}</span></td>
      <td><button class="btn btn-ghost btn-xs" data-action="market-trade" data-mode="sell" data-coin="${c.id}">Продать</button></td>
    </tr>`;
  }).join('');
  const cost = portfolioCost();
  const totalPnl = portfolioValue() - cost;
  el.innerHTML = `<div class="table-scroll"><table class="portfolio-table"><thead><tr><th>Актив</th><th>Количество</th><th>Средняя</th><th>Цена</th><th>Стоимость</th><th>P&L</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="portfolio-foot"><span>Вложено: <strong id="pfCost">${usd(cost)}</strong></span><span>Сейчас: <strong id="pfValue">${usd(portfolioValue())}</strong></span><span id="pfPnlWrap" style="color:${totalPnl >= 0 ? 'var(--green)' : 'var(--red)'}">Итог: <strong id="pfPnl" style="color:inherit">${totalPnl >= 0 ? '+' : '−'}${usd(Math.abs(totalPnl))}</strong></span></div>`;
}
/* лёгкое обновление портфеля без пересборки таблицы */
function updatePortfolioPrices() {
  const items = Object.entries(state.holdings).filter(([, h]) => h && Number(h.qty) > 1e-10);
  if (!items.length) return;
  items.forEach(([id, h]) => {
    const c = getCoin(id);
    if (!c) return;
    const value = h.qty * c.price;
    const cost = h.qty * h.avg;
    const pnl = value - cost;
    const pnlPct = cost > 0 ? pnl / cost * 100 : 0;
    const p = document.querySelector(`[data-pf-price="${id}"]`);
    if (p) p.textContent = priceFmt(c.price);
    const v = document.querySelector(`[data-pf-value="${id}"]`);
    if (v) v.textContent = usd(value);
    const cell = document.querySelector(`[data-pf-cell="${id}"]`);
    if (cell) cell.innerHTML = `<span class="pf-pnl ${pnl >= 0 ? 'up' : 'down'}">${pnl >= 0 ? '+' : '−'}${usd(Math.abs(pnl))} · ${pct(pnlPct)}</span>`;
  });
  const cost = portfolioCost();
  const total = portfolioValue();
  const pnl = total - cost;
  const pfCost = byId('pfCost'), pfValue = byId('pfValue'), pfPnl = byId('pfPnl'), pfWrap = byId('pfPnlWrap');
  if (pfCost) pfCost.textContent = usd(cost);
  if (pfValue) pfValue.textContent = usd(total);
  if (pfPnl) pfPnl.textContent = (pnl >= 0 ? '+' : '−') + usd(Math.abs(pnl));
  if (pfWrap) pfWrap.style.color = pnl >= 0 ? 'var(--green)' : 'var(--red)';
}
function renderExchangeAll(rebuildCharts = true) {
  renderCoinStrip();
  renderSelectedHeader();
  renderPriceNodes(false);
  renderMarketCards(rebuildCharts);
  renderTradePanel();
  renderMarketMetrics();
  renderPortfolio();
}
function selectCoin(id, mode) {
  if (!getCoin(id)) return;
  state.selectedCoin = id;
  if (mode === 'buy' || mode === 'sell') state.tradeMode = mode;
  renderCoinStrip();
  renderSelectedHeader();
  renderPriceNodes(false);
  renderTradePanel();
  document.querySelectorAll('#marketGrid .coin-card').forEach(card => card.classList.toggle('selected', card.dataset.coin === id));
  initMainChart();
  saveGame(true);
}
async function executeTrade() {
  const input = byId('tradeInput');
  if (!input) return;
  const coin = getCoin(state.selectedCoin);
  if (!coin) return;
  const raw = Math.max(0, parseFloat(String(input.value).replace(',', '.')) || 0);
  const buy = state.tradeMode !== 'sell';
  if (!raw) { toast('Пустой ордер', buy ? 'Укажите сумму в долларах или возьмите быстрый процент.' : 'Укажите количество монет.', 'error', 'warn'); return; }
  const communityUser = window.AurumCommunity && window.AurumCommunity.getUser ? window.AurumCommunity.getUser() : null;
  if (coin.id !== 'own' && communityUser) {
    if (!walletSync.ready) {
      toast('Общий рынок загружается', 'Дождитесь подключения облачного кошелька и повторите сделку.', 'error', 'warn');
      return;
    }
    const side = buy ? 'buy' : 'sell';
    try {
      const receipt = await window.AurumGameBridge.tradeBuiltinAsset(coin.id, side, raw);
      input.value = '';
      const qty = Number(receipt.quantity) || 0;
      const price = Number(receipt.price) || coin.price;
      toast(side === 'buy' ? `Куплено ${qtyFmt(qty)} ${coin.ticker}` : `Продано ${qtyFmt(raw)} ${coin.ticker}`,
        `Общая цена рынка: ${priceFmt(price)}. Комиссия 0,1%. Баланс синхронизирован.`,
        'success', side === 'buy' ? 'cart' : 'cash');
      renderHeader(); renderTradePanel(); renderPortfolio(); renderMarketMetrics();
    } catch (error) {
      toast('Сделка не выполнена', String(error && error.message || error), 'error', 'warn');
    }
    return;
  }
  if (buy) {
    if (raw > state.balance + 1e-9) { toast('Недостаточно средств', `На счёте ${usd(state.balance)}. Уменьшите сумму.`, 'error', 'warn'); return; }
    const fee = raw * 0.001;
    const qty = (raw - fee) / coin.price;
    if (!Number.isFinite(qty) || qty <= 0) { toast('Ошибка расчёта', 'Цена актива недоступна. Попробуйте на следующем тике.', 'error', 'warn'); return; }
    const old = state.holdings[coin.id] || { qty: 0, avg: 0 };
    const newQty = old.qty + qty;
    state.holdings[coin.id] = { qty: newQty, avg: newQty > 0 ? (old.qty * old.avg + raw) / newQty : coin.price };
    state.balance -= raw;
    toast(`Сделка: ${qtyFmt(qty)} ${coin.ticker}`, `Списано ${usd(raw)}, комиссия ${usd(fee)}. Средняя цена входа ${priceFmt(state.holdings[coin.id].avg)}.`, 'success', 'cart');
  } else {
    const holding = state.holdings[coin.id];
    if (!holding || holding.qty <= 1e-10) { toast('Нет актива', `Сначала купите ${coin.ticker}.`, 'error', 'warn'); return; }
    if (raw > holding.qty + 1e-9) { toast('Недостаточно монет', `В портфеле ${qtyFmt(holding.qty)} ${coin.ticker}.`, 'error', 'warn'); return; }
    const gross = raw * coin.price;
    const fee = gross * 0.001;
    const receive = gross - fee;
    const pnl = (coin.price - holding.avg) * raw;
    state.balance += receive;
    holding.qty -= raw;
    if (holding.qty <= 1e-10) delete state.holdings[coin.id];
    toast(`Продано ${qtyFmt(raw)} ${coin.ticker}`, `Зачислено ${usd(receive)}. Результат позиции: ${pnl >= 0 ? '+' : '−'}${usd(Math.abs(pnl))}.`, pnl >= 0 ? 'success' : 'info', 'cash');
  }
  renderHeader(); renderTradePanel(); renderPortfolio(); renderMarketMetrics(); renderPriceNodes(false);
  saveGame(true);
}
/* ============================================================
   RENDER: МОЯ МОНЕТА
   ============================================================ */
function initCoinForm() {
  const glyphWrap = byId('emojiPicker');
  const colorWrap = byId('colorPicker');
  if (!glyphWrap || !colorWrap) return;
  glyphWrap.innerHTML = GLYPH_CHOICES.map(k => `<button type="button" class="emoji-opt ${ui.coinGlyph === k ? 'active' : ''}" data-action="pick-emoji" data-emoji="${k}" aria-label="Знак ${k}">${iconGlyph(k)}</button>`).join('');
  colorWrap.innerHTML = COLORS.map(c => `<button type="button" class="color-opt ${ui.coinColor === c ? 'active' : ''}" style="--c:${c}" data-action="pick-color" data-color="${c}" aria-label="Цвет ${c}"></button>`).join('');
  const nameInput = byId('coinName');
  const tickerInput = byId('coinTicker');
  if (nameInput && !nameInput.dataset.bound) {
    nameInput.dataset.bound = '1';
    nameInput.addEventListener('input', updateCoinPreview);
    tickerInput.addEventListener('input', () => {
      tickerInput.value = tickerInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      updateCoinPreview();
    });
  }
  updateCoinPreview();
}
function updateCoinPreview() {
  const name = byId('coinName')?.value.trim() || 'Ваша монета';
  const ticker = byId('coinTicker')?.value.trim() || 'TKN';
  const avatar = byId('coinPreviewAvatar');
  const n = byId('coinPreviewName');
  const t = byId('coinPreviewTicker');
  const hint = byId('createBalanceHint');
  if (avatar) {
    avatar.style.setProperty('--c', ui.coinColor);
    avatar.innerHTML = iconGlyph(ui.coinGlyph);
  }
  if (n) n.textContent = name;
  if (t) t.textContent = ticker;
  if (hint) hint.innerHTML = `На счёте: <strong style="color:${state.balance >= COIN_CREATION_COST ? '#2BD9A2' : '#FF5C6C'};font-family:var(--font-mono)">${usd(state.balance)}</strong> · листинг бесплатный`;
}
async function createMyCoin() {
  if (state.myCoin) { toast('Монета уже запущена', 'Управляйте ростом токена в личном кабинете.', 'info', 'spark'); return; }
  const name = (byId('coinName')?.value || '').trim();
  const ticker = (byId('coinTicker')?.value || '').trim().toUpperCase();
  if (name.length < 2) { toast('Нужно название', 'Минимум 2 символа — так токен будет виден в стакане.', 'error', 'warn'); byId('coinName')?.focus(); return; }
  if (!/^[A-Z0-9]{3,5}$/.test(ticker)) { toast('Некорректный тикер', '3–5 латинских букв или цифр, без пробелов.', 'error', 'warn'); byId('coinTicker')?.focus(); return; }
  if (state.balance < COIN_CREATION_COST) { toast('Недостаточно средств', `Запуск стоит ${usd(COIN_CREATION_COST)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  const community=window.AurumCommunity;
  if(!community || typeof community.publishLocalCoin!=='function') {
    toast('Общий рынок недоступен','Не удалось подключиться к каталогу монет. Попробуйте ещё раз.','error','warn'); return;
  }
  const createButton=document.querySelector('#coinForm [data-action="create-coin"]');
  if(createButton) { createButton.disabled=true; createButton.dataset.publishing='1'; }
  try {
    // WHY: publish to the shared directory before charging the player's local game balance.
    const published=await community.publishLocalCoin({name,ticker,glyph:ui.coinGlyph,color:ui.coinColor});
    state.balance -= COIN_CREATION_COST;
    const startPrice = Number(published.coin.price)||0.1;
    state.myCoin = {
      id: 'own', cloudCoinId:published.coin.id, name, ticker, glyph: ui.coinGlyph, color: ui.coinColor,
      holders: 420, createdAt: Date.now(), creator: true, cloudPublished:true
    };
    state.market.own = {
      price: startPrice, open24: startPrice, change24: Number(published.coin.change_24)||0,
      history: seedHistory(startPrice, 72, 0.002), volume: 'общий рынок', tickDir: 1
    };
    toast(`Токен ${name} опубликован`, published.liquidityError
      ? 'Монета видна всем игрокам, но стартовую заявку на продажу не удалось выставить: '+published.liquidityError.message
      : 'Монета добавлена в общий каталог. Все игроки видят один листинг и могут торговать.','success','rocket');
    renderHeader();
    renderMyCoin();
    renderMarketCards(true);
    renderCoinStrip();
    saveGame(true);
    switchTab('coin');
  } catch(error) {
    toast('Не удалось опубликовать монету',error.message||'Проверьте подключение и попробуйте снова.','error','warn');
  } finally {
    if(createButton) { createButton.disabled=false; delete createButton.dataset.publishing; }
  }
}
function holderGrowthPerMin() {
  const mk = state.employees.marketer || 0;
  const campaign = state.upgrades.marketing || 0;
  const companies = companyCount();
  return 0.035 + mk * 0.014 + campaign * 0.01 + companies * 0.012;
}
function renderMyCoin() {
  const createView = byId('coinCreateView');
  const dash = byId('coinDashboardView');
  if (!createView || !dash) return;
  if (!state.myCoin) {
    createView.classList.remove('hidden');
    dash.classList.add('hidden');
    dash.innerHTML = '';
    if (charts.own) { charts.own.destroy(); charts.own = null; }
    initCoinForm();
    return;
  }
  createView.classList.add('hidden');
  dash.classList.remove('hidden');
  const c = getCoin('own');
  if (!c) return;
  const boostCost = Math.round(300 * Math.pow(1.55, state.boostCount));
  const mk = state.employees.marketer || 0;
  const campaign = state.upgrades.marketing || 0;
  const comp = companyCount();
  dash.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow"><span class="live-dot"></span>Личный актив · торгуется на бирже</div>
        <h1 class="page-title">Моя монета</h1>
        <p class="page-sub">Комиссии капают каждую секунду. Маркетинг приводит холдеров, команда ускоряет цену.</p>
      </div>
      <div class="page-actions">
        <span class="badge gold">эмитент · вы</span>
        <button class="btn btn-ghost btn-sm" data-action="go-exchange"><svg class="icon"><use href="#i-exchange"/></svg>Торговать</button>
      </div>
    </div>
    <div class="own-hero" style="--c:${c.color}">
      <div class="own-hero-top">
        <div class="own-identity">
          ${avatarHTML(c, 'lg')}
          <div style="min-width:0"><div class="own-name">${esc(c.name)}</div><div class="own-sub"><span class="ticker-pill">${esc(c.ticker)}</span><span class="badge gold">МОЯ МОНЕТА</span><span class="muted" style="font-size:9.5px">запущена ${new Date(state.myCoin.createdAt).toLocaleDateString('ru-RU')}</span></div></div>
        </div>
        <div style="text-align:right">
          <div class="own-price" data-pid="own">${priceFmt(c.price)}</div>
          <span class="change ${c.change24 >= 0 ? 'up' : 'down'}" data-keepown="1" data-change="own"><svg class="icon"><use href="#i-trend-up"/></svg>${pct(c.change24)} · 24ч</span>
        </div>
      </div>
      <div class="chart-container"><canvas id="ownMainChart" aria-label="График вашей монеты"></canvas></div>
      <div class="own-stats">
        <div class="own-stat"><div class="own-stat-label">Холдеры</div><div class="own-stat-value" data-own-holders>${Number(state.myCoin.holders).toLocaleString('ru-RU')}</div></div>
        <div class="own-stat"><div class="own-stat-label">Комиссии</div><div class="own-stat-value green" data-own-income>${usd(ownCoinIncome())}/мин</div></div>
        <div class="own-stat"><div class="own-stat-label">Капитализация</div><div class="own-stat-value" data-own-mcap>${compactUsd(c.price * 10000000)}</div></div>
        <div class="own-stat"><div class="own-stat-label">Приток холдеров</div><div class="own-stat-value green">+${(holderGrowthPerMin() * 100).toFixed(1)}%/мин</div></div>
      </div>
    </div>
    <div class="create-grid" style="align-items:start">
      <div class="glass" style="padding:16px">
        <div class="section-head" style="margin-bottom:8px"><div class="section-title" style="font-size:15px"><svg class="icon"><use href="#i-rocket"/></svg>Маркетинг и рост</div><span class="badge gold">кампания №${state.boostCount + 1}</span></div>
        <div class="boost-grid">
          <div class="boost-item">
            <h4>Вирусная кампания</h4>
            <p>Разовый вброс: новые холдеры и +4.5% к курсу сразу.</p>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><strong>${usd(boostCost)}</strong><button class="btn btn-gold btn-xs" data-action="boost-coin">Запустить</button></div>
          </div>
          <div class="boost-item">
            <h4>Реферальная программа</h4>
            <p>Холдеры зовут холдеров. Скорость зависит от маркетолога.</p>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><strong>+${(420 * holderGrowthPerMin()).toFixed(0)}/мин</strong><span class="badge green">активно</span></div>
          </div>
        </div>
        <div class="effect-box" style="grid-template-columns:repeat(3,1fr);margin-top:10px">
          <div><div class="effect-label">Маркетолог</div><div class="effect-value">${mk ? 'ур. ' + mk : 'не нанят'}</div></div>
          <div><div class="effect-label">Кампании</div><div class="effect-value">${campaign ? 'ур. ' + campaign : 'нет'}</div></div>
          <div><div class="effect-label">Компании</div><div class="effect-value">${comp} из 4</div></div>
        </div>
      </div>
      <div class="glass" style="padding:16px">
        <div class="section-head" style="margin-bottom:9px"><div class="section-title" style="font-size:15px"><svg class="icon"><use href="#i-chart"/></svg>Экономика токена</div></div>
        <div class="summary-line"><span>Комиссия с оборота</span><strong class="gold">5%</strong></div>
        <div class="summary-line" style="margin-top:7px"><span>Выпуск</span><strong>10 000 000 ${esc(c.ticker)}</strong></div>
        <div class="summary-line" style="margin-top:7px"><span>Комиссии сейчас</span><strong class="green">${usd(ownCoinIncome())}/мин</strong></div>
        <div class="divider" style="margin:11px 0"></div>
        <p class="hint-line" style="margin:0">Цена и аудитория растут от «Маркетинговых кампаний», маркетолога и программиста. Компании тоже тянут курс.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px">
          <button class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="upgrades">Улучшения</button>
          <button class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="employees">Команда</button>
        </div>
      </div>
    </div>`;
  requestAnimationFrame(() => { initOwnChart(); updatePriceNodesForOwn(); });
}
function updatePriceNodesForOwn() {
  const c = getCoin('own');
  if (!c) return;
  document.querySelectorAll('[data-pid="own"]').forEach(el => {
    const val = priceFmt(c.price);
    const prev = el.dataset.last;
    el.textContent = val;
    el.dataset.last = val;
    if (prev && prev !== val) flashPrice(el, c.tickDir || 1);
  });
  document.querySelectorAll('[data-change="own"]').forEach(el => {
    el.className = 'change ' + (c.change24 >= 0 ? 'up' : 'down');
    el.innerHTML = `<svg class="icon"><use href="#i-trend-${c.change24 >= 0 ? 'up' : 'down'}"/></svg>${pct(c.change24)} · 24ч`;
  });
  document.querySelectorAll('[data-own-holders]').forEach(el => { el.textContent = Number(state.myCoin.holders).toLocaleString('ru-RU'); });
  document.querySelectorAll('[data-own-income]').forEach(el => { el.textContent = usd(ownCoinIncome()) + '/мин'; });
  document.querySelectorAll('[data-own-mcap]').forEach(el => { el.textContent = compactUsd(c.price * 10000000); });
}
function boostMyCoin() {
  if (!state.myCoin) return;
  const cost = Math.round(300 * Math.pow(1.55, state.boostCount));
  if (state.balance < cost) { toast('Недостаточно средств', `Кампания стоит ${usd(cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= cost;
  state.boostCount += 1;
  const added = 600 + (state.employees.marketer || 0) * 250;
  state.myCoin.holders += added;
  const c = state.market.own;
  c.price *= 1.045;
  c.change24 = (c.price / c.open24 - 1) * 100;
  c.history.push(c.price);
  if (c.history.length > 90) c.history.shift();
  toast('Кампания отработала', `+${added} холдеров, курс +4.5%. Списано ${usd(cost)}.`, 'success', 'marketing');
  renderHeader(); renderMyCoin(); renderMarketCards(true); renderMarketMetrics();
  updateMainChart(); saveGame(true);
}

/* ============================================================
   RENDER: УЛУЧШЕНИЯ
   ============================================================ */
function upgradeCost(def) { return Math.round(def.baseCost * Math.pow(1.6, state.upgrades[def.id] || 0)); }
function renderUpgrades() {
  const grid = byId('upgradesGrid');
  if (!grid) return;
  const f = finance();
  const badge = byId('upgradesLvlBadge');
  if (badge) badge.textContent = totalUpgradeLevels() + ' / 60 уровней';
  const total = byId('upgradesTotalBonus'); if (total) total.textContent = '+' + usd(upgradeIncomeEffective()) + '/мин';
  const cap = byId('upgradesCapital'); if (cap) cap.textContent = usd(f.capitalYield) + '/мин';
  const eff = byId('upgradesFarmEff');
  if (eff) { eff.textContent = Math.round(farmFactor() * 100) + '%'; eff.style.color = farmFactor() < 0.5 ? '#FF5C6C' : '#2BD9A2'; }
  grid.innerHTML = UPGRADE_DEFS.map(u => {
    const lvl = state.upgrades[u.id] || 0;
    const maxed = lvl >= 10;
    const cost = upgradeCost(u);
    const cur = lvl * u.income;
    const nextInc = (lvl + 1) * u.income;
    const dots = Array.from({ length: 10 }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    const extraNext = u.id === 'ai' ? `+${((lvl + 1) * 0.025).toFixed(3)}% к портфелю` : u.id === 'marketing' ? `+${((lvl + 1) * 1.0).toFixed(0)}% к росту монеты` : '';
    const farmsBlock = u.id === 'farms' ? `
      <div class="farm-eff"><span>КПД от личного капитала</span><strong style="color:${farmFactor() < 0.5 ? '#FF5C6C' : '#2BD9A2'}">${Math.round(farmFactor() * 100)}%</strong></div>
      <div class="hint-line" style="margin-top:0">Множитель растёт вместе с чистой стоимостью и достигает 150% к ${usd(FARM_CAPITAL_FULL, 0)}. Нет капитала — фермы простаивают.</div>` : '';
    return `<div class="panel-card gold-edge">
      <div class="card-headline">
        <div class="card-identity"><div class="role-icon">${iconGlyph(u.id)}</div><div><div class="name">${u.name}</div><div class="tag">${u.tag} · ур. ${lvl}/10</div></div></div>
        <span class="card-top-badge ${maxed ? 'badge gold' : 'badge green'}">${maxed ? 'МАКС' : '+' + usd(u.income) + '/мин'}</span>
      </div>
      <div class="card-desc">${u.desc}</div>
      <div class="level-row"><span class="level-label">Уровень <strong>${lvl}/10</strong></span><span class="muted" style="font-size:9.5px">${lvl ? 'работает' : 'не куплено'}</span></div>
      <div class="level-dots">${dots}</div>
      <div class="effect-box">
        <div><div class="effect-label">Сейчас</div><div class="effect-value">${lvl ? '+' + usd(u.id === 'farms' ? cur * farmFactor() : cur) + '/мин' : '—'}</div></div>
        <div><div class="effect-label">Следующий</div><div class="effect-value next">${maxed ? 'Максимум' : '+' + usd(u.id === 'farms' ? nextInc * farmFactor() : nextInc) + '/мин'}</div>${extraNext && !maxed ? `<div class="effect-value" style="font-size:9.5px;color:#B99CFF">${extraNext}</div>` : ''}</div>
      </div>
      ${farmsBlock}
      <div class="buy-line">
        <div class="price-tag"><small>${maxed ? 'статус' : 'стоимость'}</small>${maxed ? 'Максимальный уровень' : usd(cost)}</div>
        ${maxed ? '<button class="btn btn-ghost btn-sm" disabled>МАКС</button>' : `<button class="btn ${state.balance >= cost ? 'btn-gold' : 'btn-ghost is-locked'} btn-sm" data-action="buy-upgrade" data-id="${u.id}">Прокачать</button>`}
      </div>
    </div>`;
  }).join('');
}
function buyUpgrade(id) {
  const def = UPGRADE_DEFS.find(u => u.id === id);
  if (!def) return;
  const lvl = state.upgrades[id] || 0;
  if (lvl >= 10) { toast('Потолок', `${def.name} уже на 10 уровне.`, 'info', 'premium'); return; }
  const cost = upgradeCost(def);
  if (state.balance < cost) { toast('Недостаточно средств', `Нужно ${usd(cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= cost;
  state.upgrades[id] = lvl + 1;
  toast(`${def.name}: уровень ${lvl + 1}`, `+${usd(def.income)}/мин к пассивному доходу. Списано ${usd(cost)}.`, 'success', def.id);
  renderHeader(); renderUpgrades(); renderCompanies(); renderMarketMetrics(); saveGame(true);
}

/* ============================================================
   RENDER: КОМПАНИИ
   ============================================================ */
function companyNextCost(def) {
  const lvl = state.companies[def.id] || 0;
  return lvl === 0 ? def.cost : Math.round(def.cost * Math.pow(1.55, lvl));
}
function renderCompanies() {
  const grid = byId('companiesGrid');
  const banner = byId('holdingBanner');
  if (!grid || !banner) return;
  const count = companyCount();
  const badge = byId('companiesCount');
  if (badge) badge.textContent = count + ' ' + plural(count, 'компания', 'компании', 'компаний');
  banner.innerHTML = count >= 3
    ? `<div style="display:flex;align-items:center;gap:9px;font-size:11px;font-weight:700;flex-wrap:wrap"><span class="badge green">ХОЛДИНГ СОБРАН</span><span style="color:#C7D4E2">+20% ко всему пассивному доходу уже в расчёте · компаний ${count}/4</span></div>`
    : `<div style="display:flex;align-items:center;gap:9px;color:var(--muted);font-size:11px;flex-wrap:wrap"><span class="badge gold">ДО ХОЛДИНГА · ${count}/3</span><span>Соберите три компании — включится бонус <strong style="color:var(--gold)">+20% к доходу</strong>.</span><div class="level-dots" style="width:100px;margin-left:auto">${Array.from({ length: 3 }, (_, i) => `<i class="${i < count ? 'on' : ''}"></i>`).join('')}</div></div>`;
  grid.innerHTML = COMPANY_DEFS.map(def => {
    const lvl = state.companies[def.id] || 0;
    const owned = lvl > 0;
    const maxed = lvl >= 10;
    const cost = companyNextCost(def);
    const income = owned ? def.income * (1 + 0.55 * (lvl - 1)) : 0;
    const nextIncome = def.income * (1 + 0.55 * lvl);
    const payback = nextIncome > 0 ? Math.round(cost / nextIncome) : 0;
    const dots = Array.from({ length: 10 }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `<div class="panel-card ${owned ? 'gold-edge' : 'locked-card'}">
      <div class="card-headline">
        <div class="card-identity"><div class="role-icon ${owned ? 'green' : ''}">${iconGlyph(def.id)}</div><div><div class="name">${def.name}</div><div class="tag">${owned ? 'уровень ' + lvl + ' / 10' : 'ещё не создана'}</div></div></div>
        <span class="card-top-badge ${owned ? 'badge green' : 'badge gold'}">${owned ? '+' + usd(income) + '/мин' : usd(def.cost, 0)}</span>
      </div>
      <div class="card-desc">${def.desc}</div>
      <div class="level-row"><span class="level-label">Масштаб <strong>${lvl}/10</strong></span><span class="muted" style="font-size:9.5px">${def.tag}</span></div>
      <div class="level-dots">${dots}</div>
      <div class="effect-box">
        <div><div class="effect-label">Прибыль сейчас</div><div class="effect-value">${owned ? '+' + usd(income) + '/мин' : '$0/мин'}</div></div>
        <div><div class="effect-label">${owned ? 'Следующий уровень' : 'После запуска'}</div><div class="effect-value next">+${usd(nextIncome)}/мин</div></div>
      </div>
      <div class="hint-line" style="margin-top:0">Окупаемость вложений: ~${payback} мин чистого дохода.</div>
      <div class="buy-line">
        <div class="price-tag"><small>${maxed ? 'статус' : owned ? 'масштабирование' : 'покупка'}</small>${maxed ? 'Максимальный уровень' : usd(cost)}</div>
        ${maxed ? '<button class="btn btn-ghost btn-sm" disabled>МАКС</button>' : `<button class="btn ${state.balance >= cost ? 'btn-gold' : 'btn-ghost is-locked'} btn-sm" data-action="company-invest" data-id="${def.id}">${owned ? 'Масштабировать' : 'Купить'}</button>`}
      </div>
    </div>`;
  }).join('');
}
function investInCompany(id) {
  const def = COMPANY_DEFS.find(c => c.id === id);
  if (!def) return;
  const lvl = state.companies[id] || 0;
  if (lvl >= 10) { toast('Потолок', `${def.name} уже на 10 уровне.`, 'info', 'premium'); return; }
  const cost = companyNextCost(def);
  if (state.balance < cost) { toast('Недостаточно средств', `Нужно ${usd(cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= cost;
  state.companies[id] = lvl + 1;
  if (lvl === 0) {
    const count = companyCount();
    toast(`${def.name} работает`, `Прибыль ${usd(def.income)}/мин, окупаемость ~${Math.round(cost / def.income)} мин.`, 'success', def.id);
    if (count === 3) setTimeout(() => toast('Холдинг собран', '+20% ко всему пассивному доходу — уже в расчёте.', 'success', 'trophy'), 700);
  } else {
    toast(`${def.name}: уровень ${lvl + 1}`, `Прибыль выросла до ${usd(def.income * (1 + 0.55 * lvl))}/мин.`, 'success', 'economist');
  }
  renderHeader(); renderCompanies(); renderMarketMetrics(); saveGame(true);
}

/* ============================================================
   RENDER: СОТРУДНИКИ
   ============================================================ */
function employeeNextCost(def) {
  const lvl = state.employees[def.id] || 0;
  return Math.round(def.hireCost * Math.pow(1.55, lvl));
}
function employeeSalary(def) {
  const lvl = state.employees[def.id] || 0;
  return lvl > 0 ? def.salary * (1 + 0.45 * (lvl - 1)) : 0;
}
function renderEmployees() {
  const grid = byId('employeesGrid');
  if (!grid) return;
  const hired = EMPLOYEE_DEFS.filter(e => (state.employees[e.id] || 0) > 0).length;
  const badge = byId('staffHiredBadge'); if (badge) badge.textContent = hired + ' в штате';
  const f = finance();
  const bonus = byId('staffBonus'); if (bonus) bonus.textContent = '+' + (f.employeeBonus * 100).toFixed(0) + '%';
  const payroll = byId('staffPayroll'); if (payroll) payroll.textContent = '−' + usd(f.salary) + '/мин';
  const cut = byId('staffTaxCut'); if (cut) cut.textContent = '−' + ((state.employees.accountant || 0) * 2) + '%';
  grid.innerHTML = EMPLOYEE_DEFS.map(def => {
    const lvl = state.employees[def.id] || 0;
    const hiredNow = lvl > 0;
    const maxed = lvl >= 10;
    const cost = employeeNextCost(def);
    const dots = Array.from({ length: 10 }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    const bonusNow = def.bonusType === 'tax' ? `−${def.bonus * lvl}% к налогу` : `+${def.bonus * lvl}% к доходу`;
    const bonusNext = def.bonusType === 'tax' ? `−${def.bonus * (lvl + 1)}% к налогу` : `+${def.bonus * (lvl + 1)}% к доходу`;
    return `<div class="panel-card gold-edge">
      <div class="card-headline">
        <div class="card-identity"><div class="role-icon ${def.id === 'accountant' ? 'violet' : def.id === 'marketer' ? 'green' : def.id === 'economist' ? 'blue' : ''}">${iconGlyph(def.id)}</div><div><div class="name">${def.name}</div><div class="tag">${hiredNow ? 'в штате · ур. ' + lvl + '/10' : 'кандидат'}</div></div></div>
        <span class="card-top-badge ${hiredNow ? 'badge green' : 'badge gold'}">${hiredNow ? usd(employeeSalary(def)) + '/мин' : 'найм'}</span>
      </div>
      <div class="card-desc">${def.desc}</div>
      <div class="level-row"><span class="level-label">Квалификация <strong>${lvl}/10</strong></span><span class="muted" style="font-size:9.5px">${hiredNow ? 'оклад ' + usd(employeeSalary(def)) + '/мин' : 'без оклада'}</span></div>
      <div class="level-dots">${dots}</div>
      <div class="effect-box">
        <div><div class="effect-label">Сейчас</div><div class="effect-value">${hiredNow ? bonusNow : '—'}</div></div>
        <div><div class="effect-label">${hiredNow ? 'После повышения' : 'После найма'}</div><div class="effect-value next">${bonusNext}</div></div>
      </div>
      <div class="buy-line">
        <div class="price-tag"><small>${hiredNow ? 'повышение' : 'найм'}</small>${maxed ? 'Максимальный уровень' : usd(cost)}</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
          ${maxed ? '<button class="btn btn-ghost btn-sm" disabled>МАКС</button>' : `<button class="btn ${state.balance >= cost ? 'btn-gold' : 'btn-ghost is-locked'} btn-sm" data-action="${hiredNow ? 'upgrade-employee' : 'hire-employee'}" data-id="${def.id}">${hiredNow ? 'Повысить' : 'Нанять'}</button>`}
          ${hiredNow ? `<button class="btn btn-red btn-sm" data-action="fire-employee" data-id="${def.id}" title="Уволить сотрудника">Уволить</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('');
}
function hireEmployee(id) {
  const def = EMPLOYEE_DEFS.find(e => e.id === id);
  if (!def) return;
  const lvl = state.employees[id] || 0;
  if (lvl > 0) { upgradeEmployee(id); return; }
  const cost = employeeNextCost(def);
  if (state.balance < cost) { toast('Недостаточно средств', `Найм стоит ${usd(cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= cost;
  state.employees[id] = 1;
  toast(`${def.name} вышел на работу`, `${def.special}. Оклад ${usd(employeeSalary(def))}/мин списывается каждую минуту.`, 'success', def.id);
  renderHeader(); renderEmployees(); renderCompanies(); renderUpgrades(); saveGame(true);
}
function upgradeEmployee(id) {
  const def = EMPLOYEE_DEFS.find(e => e.id === id);
  if (!def) return;
  const lvl = state.employees[id] || 0;
  if (lvl <= 0) { hireEmployee(id); return; }
  if (lvl >= 10) { toast('Потолок', `${def.name} уже на 10 уровне.`, 'info', 'premium'); return; }
  const cost = employeeNextCost(def);
  if (state.balance < cost) { toast('Недостаточно средств', `Повышение стоит ${usd(cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= cost;
  state.employees[id] = lvl + 1;
  toast(`${def.name}: уровень ${lvl + 1}`, `${def.bonusType === 'tax' ? 'Ставка налога снижена ещё на ' + def.bonus + '%' : 'Бонус к доходу теперь +' + def.bonus * (lvl + 1) + '%'} · оклад ${usd(employeeSalary(def))}/мин.`, 'success', def.id);
  renderHeader(); renderEmployees(); renderCompanies(); renderUpgrades(); saveGame(true);
}
function fireEmployee(id) {
  const def = EMPLOYEE_DEFS.find(e => e.id === id);
  if (!def) return;
  const lvl = state.employees[id] || 0;
  if (!lvl) return;
  openModal(`
    <div class="modal-icon"><svg class="icon"><use href="#i-users"/></svg></div>
    <h3 id="modalTitle">Уволить: ${esc(def.name)}?</h3>
    <p>Вся прокачка (${lvl} ур.) сгорает, оклад ${usd(employeeSalary(def))}/мин перестаёт списываться. Выходного пособия нет.</p>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">Отмена</button><button class="btn btn-red" data-action="confirm-fire" data-id="${id}">Уволить</button></div>`, true);
}
function confirmFireEmployee(id) {
  const def = EMPLOYEE_DEFS.find(e => e.id === id);
  if (!def) return;
  state.employees[id] = 0;
  closeModal();
  toast(`${def.name} уволен`, 'Оклад больше не списывается. Место свободно.', 'info', 'flag');
  renderHeader(); renderEmployees(); renderCompanies(); renderUpgrades(); saveGame(true);
}
/* ============================================================
   RENDER: ИНВЕСТОРЫ
   ============================================================ */
const INVESTOR_TEMPLATES = [
  { name: 'Александр Волков', type: 'Бизнес-ангел', icon: 'АВ' },
  { name: 'Мария Соколова', type: 'Бизнес-ангел', icon: 'МС' },
  { name: 'Илья Морозов', type: 'Бизнес-ангел', icon: 'ИМ' },
  { name: 'Роман Демидов', type: 'Бизнес-ангел', icon: 'РД' },
  { name: 'Nebula Capital', type: 'Венчурный фонд', icon: 'NC' },
  { name: 'Orbit Ventures', type: 'Венчурный фонд', icon: 'OV' },
  { name: 'Delta Fund', type: 'Венчурный фонд', icon: 'DF' },
  { name: 'Atlas Partners', type: 'Венчурный фонд', icon: 'AP' },
  { name: 'Whale #04821', type: 'Крипто-кит', icon: 'W4' },
  { name: 'Satoshi’s Cousin', type: 'Крипто-кит', icon: 'SC' },
  { name: '0xWhale', type: 'Крипто-кит', icon: '0W' },
  { name: 'Deep Ocean DAO', type: 'Крипто-кит', icon: 'DO' }
];
const TYPE_NOTES = {
  'Бизнес-ангел': 'Деньги быстрые, вопросов мало.',
  'Венчурный фонд': 'Захотят отчёт раз в месяц и место в совете.',
  'Крипто-кит': 'Заходит одним ордером — и выходит так же.'
};
function generateOffer() {
  const t = INVESTOR_TEMPLATES[Math.floor(Math.random() * INVESTOR_TEMPLATES.length)];
  const lvl = levelInfo().idx;
  const nw = Math.max(2000, netWorth());
  const typeBoost = t.type === 'Крипто-кит' ? 1.3 : t.type === 'Венчурный фонд' ? 1.12 : 0.86;
  const amount = Math.max(450, Math.round((nw * rnd(0.38, 1.12) + 450) * typeBoost * (1 + lvl * 0.14) / 50) * 50);
  const percent = Math.round(rnd(1.6, 5.2) * 10 + lvl * 1.5) / 10;
  const req = Math.max(0, Math.round(lvl * 17 + (t.type === 'Крипто-кит' ? 14 : t.type === 'Венчурный фонд' ? 8 : 0) + rnd(-8, 16)));
  return { id: uid('offer'), name: t.name, type: t.type, icon: t.icon, amount, percent, req };
}
function ensureOffers(force = false) {
  if (!Array.isArray(state.offers)) state.offers = [];
  const active = state.investors.reduce((s, i) => s + i.percent, 0);
  if (!force && state.offers.length === 3) return;
  const wanted = force ? 3 : 3 - state.offers.length;
  for (let i = 0; i < wanted; i++) state.offers.push(generateOffer());
  if (!state.offers.some(o => reputation() >= o.req) && active < 45) {
    state.offers[Math.floor(Math.random() * state.offers.length)].req = Math.max(0, reputation() - 2);
  }
  state.offers = state.offers.slice(0, 3);
  if (!Number.isFinite(state.offersRefresh) || force) state.offersRefresh = 120;
}
function renderInvestors() {
  ensureOffers(false);
  const grid = byId('offersGrid');
  if (!grid) return;
  const rep = reputation();
  const share = state.investors.reduce((s, i) => s + i.percent, 0);
  const repEl = byId('investRep'); if (repEl) repEl.textContent = rep;
  const shareEl = byId('investShare'); if (shareEl) shareEl.textContent = share.toFixed(1) + '%';
  const badge = byId('offersBadge'); if (badge) badge.textContent = state.offers.length + ' / 3';
  const totalEl = byId('activeInvestTotal');
  if (totalEl) totalEl.textContent = 'Привлечено: ' + usd(state.investors.reduce((s, i) => s + i.amount, 0));
  const cd = byId('offersCountdown');
  if (cd) cd.textContent = 'Обновление: ' + mmss(state.offersRefresh);
  grid.innerHTML = state.offers.map(o => {
    const eligible = rep >= o.req && share + o.percent <= 45;
    return `<div class="offer-card">
      <div class="offer-head"><div class="investor-avatar">${investorMonogram(o.name)}</div><div style="min-width:0"><div class="offer-name">${esc(o.name)}</div><span class="type-chip">${esc(o.type)}</span></div><span class="badge gold" style="margin-left:auto">${o.req === 0 ? 'ОТКРЫТ' : 'РЕП ' + o.req}</span></div>
      <div class="offer-amount">${usd(o.amount)}<small>СРАЗУ НА СЧЁТ</small></div>
      <div class="offer-terms">
        <div class="offer-term"><div class="offer-term-label">Доля дохода</div><div class="offer-term-value red">${o.percent.toFixed(1)}%</div></div>
        <div class="offer-term"><div class="offer-term-label">Репутация</div><div class="offer-term-value ${eligible ? 'green' : 'red'}">${o.req}</div></div>
      </div>
      <div class="offer-note">${esc(TYPE_NOTES[o.type] || '')}</div>
      <div class="offer-req ${eligible ? 'ok' : 'bad'}"><svg class="icon"><use href="#i-${eligible ? 'check' : 'lock'}"/></svg>${share + o.percent > 45 ? 'Лимит долей — 45%' : eligible ? 'Условия выполнены' : 'Нужна репутация ' + o.req}</div>
      <div class="offer-actions"><button class="btn ${eligible ? 'btn-gold' : 'btn-ghost is-locked'} btn-sm" data-action="accept-offer" data-id="${o.id}">Принять</button><button class="btn btn-ghost btn-sm" data-action="decline-offer" data-id="${o.id}">Отклонить</button></div>
    </div>`;
  }).join('');
  const activeBox = byId('activeInvestors');
  if (!activeBox) return;
  if (!state.investors.length) {
    activeBox.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon"><use href="#i-briefcase"/></svg></div><div class="empty-title">Партнёров пока нет</div><div class="empty-text">Принятые инвестиции сразу зачисляются на счёт. Взамен инвестор забирает процент пассивного дохода — навсегда.</div></div>`;
    return;
  }
  activeBox.innerHTML = state.investors.map(i => `<div class="active-investor">
    <div class="active-left"><div class="investor-avatar" style="width:28px;height:28px;font-size:9px;border-radius:9px">${investorMonogram(i.name)}</div><div><div class="name">${esc(i.name)}</div><div class="muted" style="font-size:9px;margin-top:2px">${esc(i.type)} · в деле с ${new Date(i.joined).toLocaleDateString('ru-RU')}</div></div></div>
    <div class="active-paid"><span class="badge red">${i.percent.toFixed(1)}% дохода</span><span class="badge">${usd(i.amount)}</span><span class="muted" style="font-size:9.5px">выплачено <strong style="color:#C9D5E2;font-family:var(--font-mono)">${usd(i.paid || 0)}</strong></span></div>
  </div>`).join('');
}
function acceptOffer(id) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return;
  const rep = reputation();
  const share = state.investors.reduce((s, i) => s + i.percent, 0);
  if (rep < o.req) { toast('Недостаточно репутации', `Нужно ${o.req}, у вас ${rep}. Репутацию дают ранг, компании, команда и уплаченные налоги.`, 'error', 'warn'); return; }
  if (share + o.percent > 45) { toast('Лимит долей', 'Суммарно инвесторы не могут забирать больше 45% дохода.', 'error', 'warn'); return; }
  state.balance += o.amount;
  state.investors.push({ id: uid('inv'), name: o.name, type: o.type, icon: o.icon, percent: o.percent, amount: o.amount, paid: 0, joined: Date.now() });
  state.reputationBonus += 4;
  state.offers = state.offers.filter(x => x.id !== id);
  ensureOffers(false);
  toast(`${o.name}: деньги у вас`, `${usd(o.amount)} на счёте. Доля ${o.percent.toFixed(1)}% списывается с дохода каждую минуту.`, 'success', 'connections');
  renderHeader(); renderInvestors(); renderMarketMetrics(); saveGame(true);
}
function declineOffer(id) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return;
  state.offers = state.offers.filter(x => x.id !== id);
  ensureOffers(false);
  toast('Предложение отклонено', `${o.name} остался при своих. На рынке появится замена.`, 'info', 'flag');
  renderInvestors(); saveGame(true);
}
function refreshInvestors(manual = false) {
  state.offers = [];
  ensureOffers(true);
  if (!state._quiet) toast(manual ? 'Стакан обновлён' : 'Новые инвесторы на связи', 'Три свежих предложения ждут решения.', 'info', manual ? 'automation' : 'cash');
  renderInvestors(); saveGame(true);
}

/* ============================================================
   RENDER: НАЛОГИ И ДОЛГ
   ============================================================ */
function taxReductionSum() {
  return TAX_ITEM_DEFS.reduce((sum, t) => sum + (state.taxItems[t.id] ? t.reduction : 0), 0) + (state.employees.accountant || 0) * 2;
}
function renderDebtSection() {
  const wrap = byId('debtSection');
  if (!wrap) return;
  const progress = clamp(state.debt / BANKRUPTCY_LIMIT * 100, 0, 100);
  if (state.debt <= 0.005) {
    wrap.innerHTML = `<div class="debt-card calm">
      <div class="debt-top"><div class="reduction-icon" style="background:rgba(43,217,162,.08);border-color:rgba(43,217,162,.2);color:#4FDFB0">${iconGlyph('cash')}</div><div><div class="reduction-title" style="color:var(--green)">Долгов нет</div><div class="reduction-note">Расходы не превышают доход — кредиторам нечего забирать.</div></div></div>
    </div>`;
    return;
  }
  wrap.innerHTML = `<div class="debt-card">
    <div class="debt-top">
      <div class="reduction-icon" style="background:rgba(255,92,108,.1);border-color:rgba(255,92,108,.3);color:var(--red)">${iconGlyph('skull')}</div>
      <div style="min-width:0"><div class="reduction-title" style="color:var(--red)">Долг перед кредиторами</div><div class="reduction-note">Растёт на 1% в минуту. При ${usd(BANKRUPTCY_LIMIT, 0)} — принудительное банкротство.</div></div>
      <div class="debt-amount" id="debtAmountLive" style="margin-left:auto">${usd(state.debt)}</div>
    </div>
    <div class="tax-progress" style="margin-top:10px"><div class="tax-progress-labels"><span>Путь к банкротству</span><span id="debtPctLive">${Math.floor(progress)}%</span></div><div class="progress-track"><div class="progress-fill red" id="debtBarLive" style="width:${progress.toFixed(1)}%"></div></div></div>
    <div class="debt-actions">
      <button class="btn ${state.balance >= state.debt ? 'btn-gold' : 'btn-ghost is-locked'} btn-sm" data-action="repay-debt" data-part="1">Погасить полностью (${usd(state.debt)})</button>
      <button class="btn btn-ghost btn-sm" data-action="repay-debt" data-part="0.5">Погасить половину</button>
    </div>
  </div>`;
}
function updateDebtLive() {
  const amt = byId('debtAmountLive');
  if (amt) amt.textContent = usd(state.debt);
  const progress = clamp(state.debt / BANKRUPTCY_LIMIT * 100, 0, 100);
  const bar = byId('debtBarLive'); if (bar) bar.style.width = progress.toFixed(1) + '%';
  const pctLive = byId('debtPctLive'); if (pctLive) pctLive.textContent = Math.floor(progress) + '%';
}
function renderTaxes() {
  const f = finance();
  const rate = f.taxRate;
  const potential = taxReductionSum();
  const reduction = Math.max(0, TAX_BASE - rate);
  const rateEl = byId('taxRate'); if (rateEl) rateEl.textContent = rate.toFixed(0) + '%';
  const ring = byId('taxRing'); if (ring) ring.style.setProperty('--p', rate);
  const desc = byId('taxRateDesc');
  if (desc) desc.textContent = rate <= 2 ? 'Дно достигнуто: вы платите только 2% с чистого дохода.' : `Базовые 12% уже срезаны на ${reduction.toFixed(0)}%. Доступный потенциал оптимизации: ${potential.toFixed(0)}%.`;
  const redBadge = byId('taxReductionBadge'); if (redBadge) redBadge.textContent = 'Срезано ' + reduction.toFixed(0) + '%';
  const perMin = byId('taxPerMin'); if (perMin) perMin.textContent = '−' + usd(f.tax);
  const paid = byId('taxPaidTotal'); if (paid) paid.textContent = usd(state.taxPaid);
  const next = byId('taxNext'); if (next) next.textContent = mmss(60 - state.timer);
  const pctEl = byId('taxPeriodPct'); if (pctEl) pctEl.textContent = Math.floor(state.timer / 60 * 100) + '%';
  const bar = byId('taxPeriodBar'); if (bar) bar.style.width = (state.timer / 60 * 100).toFixed(1) + '%';
  const grid = byId('taxReductions');
  if (grid) {
    grid.innerHTML = TAX_ITEM_DEFS.map(t => {
      const owned = !!state.taxItems[t.id];
      return `<div class="reduction-card ${owned ? 'owned' : ''}">
        <div class="reduction-info"><div class="reduction-icon">${iconGlyph(t.id)}</div><div><div class="reduction-title">${t.name}</div><div class="reduction-note">${owned ? 'Подключено · эффект −' + t.reduction + '%' : t.desc + ' · −' + t.reduction + '% разово'}</div></div></div>
        ${owned ? '<span class="badge green"><svg class="icon" style="width:10px;height:10px"><use href="#i-check"/></svg>Активно</span>' : `<button class="btn ${state.balance >= t.cost ? 'btn-soft-gold' : 'btn-ghost is-locked'} btn-sm" data-action="buy-tax-item" data-id="${t.id}">${usd(t.cost)}</button>`}
      </div>`;
    }).join('');
  }
  const history = byId('taxHistory');
  if (history) {
    if (!state.taxHistory.length) {
      history.innerHTML = `<div class="empty-state" style="padding:22px"><div class="empty-icon"><svg class="icon"><use href="#i-receipt"/></svg></div><div class="empty-title">Платежей ещё не было</div><div class="empty-text">Налог списывается раз в минуту вместе с пассивным доходом. Первая запись появится здесь.</div></div>`;
    } else {
      history.innerHTML = `<div class="tax-history">${state.taxHistory.map(h => `<div class="history-row"><div class="left"><svg class="icon"><use href="#i-receipt"/></svg><span>Налог · ${timeShort(h.time)}</span><span class="badge">${h.rate}%</span></div><strong>−${usd(h.amount)}</strong></div>`).join('')}</div>`;
    }
  }
  const note = byId('taxHistoryNote'); if (note) note.textContent = state.taxHistory.length ? 'последние ' + state.taxHistory.length + ' ' + plural(state.taxHistory.length, 'платёж', 'платежа', 'платежей') : 'последние списания';
  renderDebtSection();
}
function buyTaxItem(id) {
  const t = TAX_ITEM_DEFS.find(x => x.id === id);
  if (!t) return;
  if (state.taxItems[id]) { toast('Уже подключено', 'Этот способ оптимизации уже работает.', 'info', 'spark'); return; }
  if (state.balance < t.cost) { toast('Недостаточно средств', `Стоимость ${usd(t.cost)}, на счёте ${usd(state.balance)}.`, 'error', 'warn'); return; }
  state.balance -= t.cost;
  state.taxItems[id] = true;
  const rate = taxRateValue();
  toast('Ставка снижена', `${t.name}: теперь ${rate.toFixed(0)}%. Списано ${usd(t.cost)}.`, 'success', t.id);
  renderHeader(); renderTaxes(); renderMarketMetrics(); saveGame(true);
}

/* ============================================================
   ДОЛГ И БАНКРОТСТВО
   ============================================================ */
function openDebtModal() {
  const d = state.debt;
  if (d <= 0.005) { toast('Долгов нет', 'Кредиторам нечего забирать.', 'info', 'cash'); return; }
  const progress = clamp(d / BANKRUPTCY_LIMIT * 100, 0, 100);
  openModal(`
    <div class="modal-icon">${iconGlyph('skull')}</div>
    <h3 id="modalTitle">Долг перед кредиторами</h3>
    <p>Непокрытые расходы уходят в долг и растут на 1% в минуту. При ${usd(BANKRUPTCY_LIMIT, 0)} кредиторы запускают процедуру банкротства: уйдут компании, половина уровней улучшений и все инвесторы.</p>
    <div class="modal-stats">
      <div class="modal-stat"><span>Долг сейчас</span><strong class="red">${usd(d)}</strong></div>
      <div class="modal-stat"><span>До банкротства</span><strong class="${progress > 80 ? 'red' : 'gold'}">${Math.floor(progress)}%</strong></div>
      <div class="modal-stat"><span>Свободно на счёте</span><strong class="green">${usd(state.balance)}</strong></div>
      <div class="modal-stat"><span>Прирост долга</span><strong class="red">${usd(d * DEBT_INTEREST)}/мин</strong></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" data-action="close-modal">Закрыть</button>
      <button class="btn btn-soft-gold" data-action="repay-debt" data-part="0.5">Половину (${usd(Math.min(d * 0.5, state.balance))})</button>
      <button class="btn ${state.balance >= d ? 'btn-gold' : 'btn-ghost is-locked'}" data-action="repay-debt" data-part="1">Погасить всё (${usd(d)})</button>
    </div>`, true);
}
function repayDebt(part) {
  const pay = Math.min(state.debt * Number(part), state.balance);
  if (pay <= 0.005) { toast('Нечем платить', 'Свободных средств нет. Сократите штат или продайте активы.', 'error', 'warn'); return; }
  state.balance -= pay;
  state.debt -= pay;
  if (state.debt < 0.01) {
    state.debt = 0;
    state.debtStage = 0;
    state.debtWarned = false;
    toast('Долг закрыт', `Погашено ${usd(pay)}. Кредиторы отстали — пока.`, 'success', 'cash');
    closeModal();
  } else {
    toast('Частичное погашение', `−${usd(pay)} · остаток долга ${usd(state.debt)}.`, 'info', 'cash');
  }
  renderHeader(); renderTaxes(); saveGame(true);
}
function bankruptcy() {
  const lostDebt = state.debt;
  state.bankruptcies = (state.bankruptcies || 0) + 1;
  COMPANY_DEFS.forEach(c => { state.companies[c.id] = 0; });
  UPGRADE_DEFS.forEach(u => { state.upgrades[u.id] = Math.floor((state.upgrades[u.id] || 0) / 2); });
  const investorsLost = state.investors.length;
  state.investors = [];
  state.debt = 0;
  state.debtStage = 0;
  state.debtWarned = false;
  state.balance = 500;
  state.reputationBonus = Math.max(0, state.reputationBonus - 20);
  renderHeader(); renderUpgrades(); renderCompanies(); renderEmployees(); renderInvestors(); renderTaxes(); renderMarketMetrics();
  openModal(`
    <div class="modal-icon">${iconGlyph('skull')}</div>
    <h3 id="modalTitle">Банкротство · запись №${state.bankruptcies}</h3>
    <p>Кредиторы забрали своё: компании ликвидированы, улучшения урезаны вдвое, ${investorsLost ? plural(investorsLost, 'инвестор ушёл', 'инвестора ушли', 'инвесторов ушли') : 'инвесторы разошлись'}. Долг ${usd(lostDebt)} списан. На счёте осталось $500 — начинать придётся аккуратнее.</p>
    <div class="modal-actions"><button class="btn btn-gold" data-action="close-modal">Начать заново</button></div>`, true);
  saveGame(true);
}
function checkDebtState(seconds) {
  if (state.debt > 0.005) {
    state.debt *= (1 + DEBT_INTEREST * seconds / 60);
  }
  if (state.debt >= BANKRUPTCY_LIMIT) { bankruptcy(); return; }
  const stage = state.debt >= 4500 ? 3 : state.debt >= 2500 ? 2 : state.debt > 0.005 ? 1 : 0;
  if (stage > (state.debtStage || 0) && !state._quiet) {
    if (stage === 1 && !state.debtWarned) {
      state.debtWarned = true;
      toast('Кассовый разрыв', 'Расходы выше дохода. Недостача уходит в долг под 1% в минуту.', 'error', 'warn');
    }
    if (stage === 2) toast('Кредиторы на связи', `Долг ${compactUsd(state.debt)}. При ${compactUsd(BANKRUPTCY_LIMIT)} — банкротство. Погасите или режьте расходы.`, 'error', 'warn');
    if (stage === 3) toast('Последнее предупреждение', `До банкротства меньше ${compactUsd(BANKRUPTCY_LIMIT - state.debt)}. Действуйте.`, 'error', 'skull');
  }
  state.debtStage = stage;
}

/* ============================================================
   ЖИВЫЕ ПАНЕЛИ / ЦИКЛ
   ============================================================ */
function updateLivePanels() {
  renderHeader();
  const f = finance();
  const taxPerMin = byId('taxPerMin'); if (taxPerMin) taxPerMin.textContent = '−' + usd(f.tax);
  const taxPaid = byId('taxPaidTotal'); if (taxPaid) taxPaid.textContent = usd(state.taxPaid);
  const taxNext = byId('taxNext'); if (taxNext) taxNext.textContent = mmss(60 - state.timer);
  const taxPct = byId('taxPeriodPct'); if (taxPct) taxPct.textContent = Math.floor(state.timer / 60 * 100) + '%';
  const taxBar = byId('taxPeriodBar'); if (taxBar) taxBar.style.width = (state.timer / 60 * 100).toFixed(1) + '%';
  const cd = byId('offersCountdown'); if (cd) cd.textContent = 'Обновление: ' + mmss(state.offersRefresh);
  const payCountdown = byId('incomeCountdown'); if (payCountdown) payCountdown.textContent = mmss(60 - state.timer);
  const payProgress = byId('incomeProgress'); if (payProgress) payProgress.style.width = clamp(state.timer / 60 * 100, 0, 100).toFixed(1) + '%';
  updateDebtLive();
  const tradeLive = byId('tradePanel')?.querySelector('.trade-asset .price');
  if (state.selectedCoin === 'own' && tradeLive) tradeLive.textContent = priceFmt(getCoin('own')?.price || 0);
  updatePriceNodesForOwn();
  if (byId('tradeInput')) renderTradeQuote(false);
}
function flushMinute() {
  const b = state.minuteBucket || { income: 0, tax: 0, salary: 0, investor: 0 };
  if (b.income > 0.005 && !state._quiet) {
    const details = [`налог −${usd(b.tax)}`, b.salary > 0.001 ? `зарплаты −${usd(b.salary)}` : '', b.investor > 0.001 ? `инвесторам −${usd(b.investor)}` : ''].filter(Boolean).join(' · ');
    toast(`+${usd(b.income)} пассивного дохода`, details + `. Капитал ${compactUsd(netWorth())}.`, 'success', 'sack');
    if (b.tax > 0.001) {
      state.taxHistory.unshift({ amount: b.tax, rate: taxRateValue(), time: Date.now() });
      state.taxHistory = state.taxHistory.slice(0, 8);
      setTimeout(() => toast('Налог списан', `−${usd(b.tax)} по ставке ${taxRateValue().toFixed(0)}%. За игру: ${usd(state.taxPaid)}.`, 'info', 'accountant'), 380);
    }
  } else if (b.tax > 0.001) {
    state.taxHistory.unshift({ amount: b.tax, rate: taxRateValue(), time: Date.now() });
    state.taxHistory = state.taxHistory.slice(0, 8);
  }
  state.minuteBucket = { income: 0, tax: 0, salary: 0, investor: 0 };
  if (state.tab === 'taxes') renderTaxes();
  if (state.tab === 'investors') renderInvestors();
}
function accrue(seconds) {
  if (seconds <= 0) return;
  const f = finance();
  let netAdd = f.net * seconds / 60;
  const taxAdd = f.tax * seconds / 60;
  const investorAdd = f.investorShare * seconds / 60;
  const salaryAdd = f.salary * seconds / 60;
  /* положительный доход сначала гасит долг */
  if (netAdd > 0 && state.debt > 0.005) {
    const pay = Math.min(netAdd, state.debt);
    state.debt -= pay;
    netAdd -= pay;
    if (state.debt <= 0.01 && !state._quiet) {
      state.debt = 0; state.debtStage = 0; state.debtWarned = false;
      toast('Долг закрыт', 'Доход снова полностью ваш.', 'success', 'cash');
    }
  }
  state.balance += netAdd;
  /* кассовый разрыв: баланс не уходит в минус, растёт долг */
  if (state.balance < 0) {
    state.debt += -state.balance;
    state.balance = 0;
  }
  if (netAdd > 0) state.totalEarned = (state.totalEarned || 0) + netAdd;
  state.taxPaid += taxAdd;
  if (state.investors.length && f.investorPct > 0) {
    const perPercent = investorAdd / f.investorPct;
    state.investors.forEach(inv => { inv.paid = (inv.paid || 0) + perPercent * inv.percent; });
  }
  if (!state.minuteBucket) state.minuteBucket = { income: 0, tax: 0, salary: 0, investor: 0 };
  if (netAdd > 0) state.minuteBucket.income += netAdd;
  state.minuteBucket.tax += taxAdd;
  state.minuteBucket.salary += salaryAdd;
  state.minuteBucket.investor += investorAdd;
  state.timer += seconds;
  while (state.timer >= 60) {
    state.timer -= 60;
    flushMinute();
  }
  if (state.offersRefresh > 0) {
    state.offersRefresh -= seconds;
    if (state.offersRefresh <= 0) {
      state.offersRefresh = 120;
      if (!state._quiet) setTimeout(() => refreshInvestors(false), 0);
    }
  }
  checkDebtState(seconds);
}
let lastTick = Date.now();
function gameTick() {
  const now = Date.now();
  let dt = (now - lastTick) / 1000;
  lastTick = now;
  if (!Number.isFinite(dt) || dt <= 0) dt = 1;
  dt = Math.min(dt, 300);
  let remaining = dt;
  let guard = 0;
  while (remaining > 0.0001 && guard++ < 400) {
    const step = Math.min(1, remaining);
    accrue(step);
    remaining -= step;
  }
  const lvl = levelInfo();
  if (state._levelIdx === undefined) state._levelIdx = lvl.idx;
  if (lvl.idx > state._levelIdx) {
    state._levelIdx = lvl.idx;
    toast(`Ранг повышен: ${lvl.name}`, `Чистый капитал ${compactUsd(lvl.netWorth)}. Инвесторы предлагают больше — и требуют больше.`, 'success', 'trophy');
    state.reputationBonus += 6;
    renderInvestors();
  }
  updateLivePanels();
}
/* офлайн-начисление (максимум 8 часов, без тостов) */
function settleOffline() {
  const away = (Date.now() - (state.lastSaved || Date.now())) / 1000;
  if (away < 30) return null;
  const secs = Math.min(away, 8 * 3600);
  const before = state.balance;
  state._quiet = true;
  let remaining = secs, guard = 0;
  while (remaining > 0.0001 && guard++ < 600) {
    const step = Math.min(60, remaining);
    accrue(step);
    remaining -= step;
  }
  state._quiet = false;
  return { secs, earned: Math.max(0, state.balance - before) };
}

/* ============================================================
   РАЗДЕЛЫ, ДЕЙСТВИЯ, СОБЫТИЯ, СТАРТ
   ============================================================ */
function updateTabUI(tab) {
  document.querySelectorAll('#tabsNav .tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false');
  });
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tab));
}
function renderAllPanels() {
  renderHeader();
  renderExchangeAll(true);
  renderMyCoin();
  renderUpgrades();
  renderCompanies();
  renderEmployees();
  renderInvestors();
  renderTaxes();
  requestAnimationFrame(() => {
    setupChartDefaults();
    initMainChart();
    if (state.myCoin) initOwnChart();
    if (charts.main) charts.main.resize();
    if (charts.own) charts.own.resize();
  });
}
function switchTab(tab, scroll = true) {
  if (!['exchange', 'coin', 'upgrades', 'companies', 'employees', 'investors', 'taxes', 'leaderboard'].includes(tab)) return;
  state.tab = tab;
  updateTabUI(tab);
  if (tab === 'coin') renderMyCoin();
  if (tab === 'upgrades') renderUpgrades();
  if (tab === 'companies') renderCompanies();
  if (tab === 'employees') renderEmployees();
  if (tab === 'investors') renderInvestors();
  if (tab === 'taxes') renderTaxes();
  if (tab === 'leaderboard' && window.AurumLeaderboard) window.AurumLeaderboard.render();
  if (tab === 'exchange') {
    // WHY: refresh the public coin directory whenever a player opens the market, even if realtime updates were missed.
    if (window.AurumCommunity && typeof window.AurumCommunity.refresh === 'function') {
      window.AurumCommunity.refresh();
    }
    requestAnimationFrame(() => {
      if (charts.main) charts.main.resize();
      Object.values(charts.sparks).forEach(ch => { try { ch.resize(); } catch (err) {} });
      updateMainChart();
    });
  }
  if (tab === 'coin' && charts.own) requestAnimationFrame(() => charts.own.resize());
  if (scroll) {
    const headerHeight = document.querySelector('.app-header')?.offsetHeight || 110;
    const top = document.querySelector('.tabs-nav')?.getBoundingClientRect().top + window.scrollY - headerHeight - 10;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  saveGame(true);
}
function scrollToTrade() {
  const el = byId('tradePanel');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function scrollToMarket() {
  byId('marketGrid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
/* РЫНОК: ШАГ ЦЕН КАЖДЫЕ 2 СЕКУНДЫ */
function mutatePrices() {
  if (!walletSync.ready) COIN_DEFS.forEach(def => {
    const m = state.market[def.id];
    if (!m) return;
    const move = rnd(-0.07, 0.07);
    let next = m.price * (1 + move);
    next = clamp(next, def.base * 0.16, def.base * 9);
    m.tickDir = next >= m.price ? 1 : -1;
    m.price = Math.max(next, def.base * 0.01);
    m.change24 = (m.price / m.open24 - 1) * 100;
    m.history.push(m.price);
    if (m.history.length > 96) m.history.shift();
  });
  if (state.myCoin && state.market.own) {
    const m = state.market.own;
    const mk = state.employees.marketer || 0;
    const prog = state.employees.programmer || 0;
    const campaign = state.upgrades.marketing || 0;
    const comp = companyCount();
    const strength = 0.0011 + mk * 0.0015 + prog * 0.0008 + campaign * 0.0009 + comp * 0.0013;
    const delta = clamp(strength + rnd(-0.02, 0.02), -0.045, 0.055);
    const next = Math.max(0.005, m.price * (1 + delta));
    m.tickDir = next >= m.price ? 1 : -1;
    m.price = next;
    m.change24 = (m.price / m.open24 - 1) * 100;
    m.history.push(m.price);
    if (m.history.length > 96) m.history.shift();
    const holders = Number(state.myCoin.holders) || 420;
    const growth = holderGrowthPerMin() / 30 * rnd(0.65, 1.35);
    state.myCoin.holders = Math.floor(Math.max(420, holders * (1 + growth)));
  }
  renderPriceNodes(true);
  updateMainChange();
  updatePriceNodesForOwn();
  if (document.hidden) { renderMarketMetrics(); updatePortfolioPrices(); return; }
  updateMainChart();
  updateOwnChart();
  updateSparklines();
  renderMarketMetrics();
  updatePortfolioPrices();
  if (byId('tradeInput')) renderTradeQuote(false);
}
function openResetModal() {
  const lvl = levelInfo();
  openModal(`
    <div class="modal-icon"><svg class="icon"><use href="#i-alert"/></svg></div>
    <h3 id="modalTitle">Сбросить весь прогресс?</h3>
    <p>Счёт ${usd(state.balance)}, капитал ${usd(netWorth())}, ранг «${esc(lvl.name)}» и все активы будут удалены безвозвратно. Вернётесь к стартовым $2,000.</p>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">Оставить</button><button class="btn btn-red" data-action="confirm-reset"><svg class="icon"><use href="#i-refresh"/></svg>Сбросить</button></div>`, true);
}
function resetProgress() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { console.warn(err); }
  if (charts.main) { charts.main.destroy(); charts.main = null; }
  if (charts.own) { charts.own.destroy(); charts.own = null; }
  Object.keys(charts.sparks).forEach(k => { charts.sparks[k].destroy(); delete charts.sparks[k]; });
  state = createInitialState();
  installBalanceObserver();
  ensureOffers(false);
  ui.coinGlyph = GLYPH_CHOICES[0];
  ui.coinColor = COLORS[0];
  state.tab = 'exchange';
  state._levelIdx = 0;
  lastTick = Date.now();
  closeModal();
  const nameInput = byId('coinName'); if (nameInput) nameInput.value = '';
  const tickerInput = byId('coinTicker'); if (tickerInput) tickerInput.value = '';
  initCoinForm();
  renderAllPanels();
  updateTabUI('exchange');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  saveGame(true);
  toast('Прогресс сброшен', 'Чистый лист: $2,000 на счёте и никаких долгов.', 'info', 'automation');
}
function handleAction(el) {
  const a = el.dataset.action;
  if (!a) return;
  if (el.tagName === 'A') el.preventDefault();
  switch (a) {
    case 'brand-home': switchTab('exchange'); break;
    case 'switch-tab': switchTab(el.dataset.tab || 'exchange'); break;
    case 'go-exchange': switchTab('exchange'); break;
    case 'go-create-coin':
      switchTab('coin');
      if (!state.myCoin) setTimeout(() => byId('coinName')?.focus(), 450);
      break;
    case 'scroll-market': scrollToMarket(); break;
    case 'select-coin': selectCoin(el.dataset.coin || 'bitcoin'); break;
    case 'trade-mode':
      state.tradeMode = el.dataset.mode === 'sell' ? 'sell' : 'buy';
      renderTradePanel(); saveGame(true); break;
    case 'quick-trade': {
      const pctValue = Number(el.dataset.pct) || 0;
      const coin = getCoin(state.selectedCoin);
      const input = byId('tradeInput');
      if (!coin || !input) return;
      if (state.tradeMode === 'sell') {
        const h = state.holdings[coin.id];
        if (!h || h.qty <= 0) { toast('Нет монет', 'Сначала купите актив.', 'error', 'warn'); return; }
        input.value = String(Math.max(0, h.qty * pctValue));
      } else {
        input.value = (Math.floor(state.balance * pctValue * 100) / 100).toFixed(2);
      }
      renderTradeQuote(false);
      input.focus();
      break;
    }
    case 'execute-trade': executeTrade(); break;
    case 'market-trade': {
      const id = el.dataset.coin;
      const coin = getCoin(id);
      if (!coin) return;
      if (el.dataset.mode === 'sell') {
        const h = state.holdings[id];
        if (!h || h.qty <= 1e-10) toast('Позиции нет', `${coin.ticker} пока не куплен — продажа возможна после покупки.`, 'info', 'spark');
        selectCoin(id, 'sell');
      } else {
        selectCoin(id, 'buy');
      }
      scrollToTrade();
      break;
    }
    case 'chart-range': {
      state.chartRange = Number(el.dataset.range) || 48;
      document.querySelectorAll('#chartRanges button').forEach(b => b.classList.toggle('active', Number(b.dataset.range) === state.chartRange));
      updateMainChart(); saveGame(true); break;
    }
    case 'pick-emoji':
      ui.coinGlyph = el.dataset.emoji || GLYPH_CHOICES[0];
      document.querySelectorAll('#emojiPicker .emoji-opt').forEach(b => b.classList.toggle('active', b.dataset.emoji === ui.coinGlyph));
      updateCoinPreview(); break;
    case 'pick-color':
      ui.coinColor = el.dataset.color || COLORS[0];
      document.querySelectorAll('#colorPicker .color-opt').forEach(b => b.classList.toggle('active', b.dataset.color === ui.coinColor));
      updateCoinPreview(); break;
    case 'boost-coin': boostMyCoin(); break;
    case 'buy-upgrade': buyUpgrade(el.dataset.id); break;
    case 'company-invest': investInCompany(el.dataset.id); break;
    case 'hire-employee': hireEmployee(el.dataset.id); break;
    case 'upgrade-employee': upgradeEmployee(el.dataset.id); break;
    case 'fire-employee': fireEmployee(el.dataset.id); break;
    case 'confirm-fire': confirmFireEmployee(el.dataset.id); break;
    case 'accept-offer': acceptOffer(el.dataset.id); break;
    case 'decline-offer': declineOffer(el.dataset.id); break;
    case 'refresh-offers': refreshInvestors(true); break;
    case 'buy-tax-item': buyTaxItem(el.dataset.id); break;
    case 'open-debt': openDebtModal(); break;
    case 'repay-debt': repayDebt(Number(el.dataset.part) || 1); break;
    case 'manual-save': saveGame(false); break;
    case 'open-reset': openResetModal(); break;
    case 'confirm-reset': resetProgress(); break;
    case 'close-modal': closeModal(); break;
    default: break;
  }
}
function bindEvents() {
  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) handleAction(actionEl);
  });
  byId('tabsNav').addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn');
    if (btn) switchTab(btn.dataset.tab);
  });
  byId('marketSort').addEventListener('click', e => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.sort = btn.dataset.sort === 'price' ? 'price' : 'change';
    renderMarketCards(true);
    renderPriceNodes(false);
    saveGame(true);
  });
  byId('modalRoot').addEventListener('click', e => {
    if (e.target === byId('modalRoot')) closeModal();
  });
  byId('coinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    createMyCoin();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && byId('modalRoot').classList.contains('open')) closeModal();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.coin-card')) {
      e.preventDefault();
      selectCoin(e.target.dataset.coin);
    }
  });
  window.addEventListener('beforeunload', () => { saveGame(true); flushWalletSync(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(true); flushCloudProgressSync(); flushWalletSync(); } });
}
function syncHeaderHeight() {
  const header = document.querySelector('.app-header');
  if (header) document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
}
function startGame() {
  let hadSave = false;
  try { hadSave = !!localStorage.getItem(SAVE_KEY); } catch (err) { hadSave = false; }
  state = loadGame();
  installBalanceObserver();
  ensureOffers(false);
  if (!Number.isFinite(state.offersRefresh)) state.offersRefresh = 120;
  state._levelIdx = levelInfo().idx;
  const offline = hadSave ? settleOffline() : null;
  lastTick = Date.now();
  setupChartDefaults();
  bindEvents();
  renderAllPanels();
  updateTabUI(state.tab || 'exchange');
  initCoinForm();
  requestAnimationFrame(() => {
    syncHeaderHeight();
    if (charts.main) { try { charts.main.resize(); } catch (err) {} }
    if (charts.own) { try { charts.own.resize(); } catch (err) {} }
    Object.values(charts.sparks).forEach(ch => { try { ch.resize(); } catch (err) {} });
  });
  setTimeout(() => {
    if (offline && offline.earned > 0.01) {
      toast('Пока вас не было', `Накапало ${usd(offline.earned)} за ${Math.round(offline.secs / 60)} мин. Налог и доли учтены.`, 'info', 'sack');
    } else if (hadSave) {
      toast('Сохранение загружено', `Капитал ${compactUsd(netWorth())}, доход ${usd(finance().net)}/мин.`, 'info', 'flag');
    } else {
      toast('AURUM. Счёт открыт', 'Депозит $2,000. Доход капает с личного капитала — 0.4% в минуту. Дальше всё зависит от вас.', 'info', 'exchange');
    }
  }, 550);
  const priceTimer = setInterval(mutatePrices, 2000);
  const saveTimer = setInterval(() => saveGame(true), 5000);
  const loopTimer = setInterval(gameTick, 1000);
  window._aurumTimers = [priceTimer, saveTimer, loopTimer];
  syncHeaderHeight();
  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      syncHeaderHeight();
      if (charts.main && state.tab === 'exchange') charts.main.resize();
      if (charts.own && state.tab === 'coin') charts.own.resize();
    });
  });
  window.addEventListener('orientationchange', () => setTimeout(syncHeaderHeight, 220));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(syncHeaderHeight, 60)).catch(() => {});
}
startGame();
