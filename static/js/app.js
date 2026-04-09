/* ══════════════════════════════════════════════
   Tennis Radar – Frontend Logic
   ══════════════════════════════════════════════ */

let currentQuery = 'tennis';
let activeTab = 'reddit';

/* ─── Init ─── */
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initSearch();
  initKeywordAnalyzer();
  loadReddit();
});

/* ══════════ TABS ══════════ */
function initTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === `panel-${tab}`);
    p.classList.toggle('hidden', p.id !== `panel-${tab}`);
  });

  if (tab === 'twitter'   && !document.querySelector('.tweet-card'))  loadTwitter();
  if (tab === 'instagram' && !document.querySelector('.ig-section'))  loadInstagram();
}

/* ══════════ SEARCH ══════════ */
function initSearch() {
  const input = document.getElementById('globalSearch');
  const doSearch = () => {
    const q = input.value.trim() || 'tennis';
    currentQuery = q;
    if (activeTab === 'reddit')  loadReddit();
    if (activeTab === 'twitter') loadTwitter();
  };
  document.getElementById('searchBtn').addEventListener('click', doSearch);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
  document.getElementById('refreshBtn').addEventListener('click', () => {
    if (activeTab === 'reddit')    loadReddit(true);
    if (activeTab === 'twitter')   loadTwitter(true);
    if (activeTab === 'instagram') loadInstagram(true);
  });
  document.getElementById('redditSort').addEventListener('change', loadReddit);
  document.getElementById('redditSub').addEventListener('change', loadReddit);
}

/* ══════════ REDDIT ══════════ */
async function loadReddit(force = false) {
  const list   = document.getElementById('redditList');
  const status = document.getElementById('redditStatus');
  const sort   = document.getElementById('redditSort').value;
  const sub    = document.getElementById('redditSub').value;

  list.innerHTML = '<div class="skeleton-list">' +
    Array(6).fill('<div class="skeleton-row"></div>').join('') + '</div>';
  status.textContent = '加载中…';

  try {
    const res  = await fetch(`/api/reddit?sub=${sub}&sort=${sort}&limit=25`);
    const data = await res.json();

    list.innerHTML = '';

    if (data.source === 'mock') {
      list.insertAdjacentHTML('beforeend',
        `<div class="mock-notice">⚠ ${data.message}</div>`);
    }

    const posts = data.posts || [];
    if (!posts.length) {
      list.innerHTML = '<p class="loading-placeholder">暂无帖子数据</p>';
      status.textContent = '';
      return;
    }

    posts.forEach(p => list.appendChild(createRedditCard(p)));
    status.textContent = `${posts.length} 条帖子`;
  } catch (e) {
    list.innerHTML = `<div class="error-msg">加载失败：${e.message}</div>`;
  }
}

function createRedditCard(p) {
  const a = document.createElement('a');
  a.className = 'reddit-card';
  a.href = p.url;
  a.target = '_blank';
  a.rel = 'noopener';

  const age = p.created ? fmtAge(p.created * 1000) : '';
  const flairHtml = p.flair ? `<span class="reddit-flair">${escHtml(p.flair)}</span>` : '';
  const thumbHtml = p.thumbnail
    ? `<img class="reddit-thumb" src="${escHtml(p.thumbnail)}" alt="" loading="lazy" />`
    : '';

  a.innerHTML = `
    <div class="reddit-score">
      <span class="reddit-score-arrow">▲</span>
      <span class="reddit-score-num">${p.score}</span>
    </div>
    <div class="reddit-body">
      <div class="reddit-title">${escHtml(p.title)}</div>
      <div class="reddit-meta">
        ${flairHtml}
        <span>💬 ${p.comments}</span>
        <span>u/${escHtml(p.author)}</span>
        <span>${age}</span>
        ${p.domain && p.domain !== 'self.tennis' ? `<span class="reddit-flair">${escHtml(p.domain)}</span>` : ''}
      </div>
    </div>
    ${thumbHtml}`;
  return a;
}

/* ══════════ TWITTER ══════════ */
async function loadTwitter(force = false) {
  const grid   = document.getElementById('twGrid');
  const status = document.getElementById('twStatus');
  grid.innerHTML = '<div class="loading-placeholder">正在从 Nitter RSS 加载 X 内容…</div>';

  try {
    const res  = await fetch(`/api/twitter?q=${encodeURIComponent(currentQuery)}`);
    const data = await res.json();

    grid.innerHTML = '';

    if (data.source === 'mock') {
      grid.insertAdjacentHTML('beforeend',
        `<div class="mock-notice">⚠ ${data.message || 'Nitter 节点不可用'} ·
         <a href="https://x.com/search?q=${encodeURIComponent(currentQuery)}" target="_blank">直接在 X 上搜索 →</a></div>`);
    }

    const tweets = data.tweets || [];
    if (!tweets.length) {
      grid.insertAdjacentHTML('beforeend', '<p class="loading-placeholder">暂无推文数据</p>');
      return;
    }

    tweets.forEach(t => grid.appendChild(createTweetCard(t)));
    status.textContent = `${tweets.length} 条推文`;
  } catch (e) {
    grid.innerHTML = `<div class="error-msg">加载失败：${e.message}</div>`;
  }
}

function createTweetCard(t) {
  const card = document.createElement('div');
  card.className = 'tweet-card';
  const date = t.published ? fmtDate(t.published) : '';
  card.innerHTML = `
    <div class="tweet-header">
      <span class="tweet-author">${escHtml(t.title || t.author || 'Unknown')}</span>
      <span class="tweet-date">${date}</span>
    </div>
    <div class="tweet-content">${escHtml(t.content || '')}</div>
    <a class="tweet-link" href="${escHtml(t.url)}" target="_blank" rel="noopener">查看原文 →</a>`;
  return card;
}

/* ══════════ INSTAGRAM ══════════ */
async function loadInstagram(force = false) {
  const container = document.getElementById('igContent');
  container.innerHTML = '<div class="loading-placeholder">加载中…</div>';

  try {
    const res  = await fetch('/api/instagram');
    const data = await res.json();

    container.innerHTML = `
      <div class="ig-section">
        <h3>热门话题标签 – 点击直达 Instagram</h3>
        <div class="ig-tags" id="igTags"></div>
      </div>
      <div class="ig-section">
        <h3>顶级网球官方账号</h3>
        <div class="ig-accounts" id="igAccounts"></div>
      </div>`;

    const tagsEl = document.getElementById('igTags');
    (data.tags || []).forEach(tag => {
      const a = Object.assign(document.createElement('a'), {
        className: 'ig-tag', href: tag.url,
        target: '_blank', rel: 'noopener', textContent: tag.label,
      });
      tagsEl.appendChild(a);
    });

    const accsEl = document.getElementById('igAccounts');
    (data.accounts || []).forEach(acc => {
      const a = document.createElement('a');
      a.className = 'ig-account';
      a.href = acc.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = `
        <span class="ig-account-name">${escHtml(acc.name)}</span>
        <span class="ig-account-handle">@${escHtml(acc.handle)}</span>
        <span class="ig-account-followers">${escHtml(acc.followers)} 关注者</span>`;
      accsEl.appendChild(a);
    });
  } catch (e) {
    container.innerHTML = `<div class="error-msg">加载失败：${e.message}</div>`;
  }
}

/* ══════════ KEYWORD ANALYZER ══════════ */
function initKeywordAnalyzer() {
  document.getElementById('kwSearch').addEventListener('click', runKeywordAnalysis);
  document.getElementById('kwSeed').addEventListener('keydown', e => {
    if (e.key === 'Enter') runKeywordAnalysis();
  });
}

async function runKeywordAnalysis() {
  const seed      = document.getElementById('kwSeed').value.trim() || 'tennis';
  const resultsEl = document.getElementById('kwResults');
  const loadingEl = document.getElementById('kwLoading');

  resultsEl.classList.add('hidden');
  loadingEl.classList.remove('hidden');

  try {
    const res  = await fetch(`/api/keywords?seed=${encodeURIComponent(seed)}`);
    const data = await res.json();

    loadingEl.classList.add('hidden');
    resultsEl.classList.remove('hidden');

    renderKeywordGroups(data.keywords || {});
    renderArticleIdeas(data.keywords || {}, seed);
  } catch (e) {
    loadingEl.classList.add('hidden');
    document.getElementById('kwGroups').innerHTML =
      `<div class="error-msg">分析失败：${e.message}</div>`;
    resultsEl.classList.remove('hidden');
  }
}

const GROUP_META = {
  trending:   { icon: '🔥', label: '趋势热词' },
  how_to:     { icon: '📚', label: '教程类 How To' },
  questions:  { icon: '❓', label: '问答类关键词' },
  techniques: { icon: '🎾', label: '技术动作类' },
  gear:       { icon: '🛍', label: '装备器材类' },
  training:   { icon: '💪', label: '训练备战类' },
};

function renderKeywordGroups(keywords) {
  const container = document.getElementById('kwGroups');
  container.innerHTML = '';

  for (const [key, words] of Object.entries(keywords)) {
    if (!words || !words.length) continue;
    const meta = GROUP_META[key] || { icon: '🔑', label: key };
    const group = document.createElement('div');
    group.className = 'kw-group';
    group.innerHTML = `
      <div class="kw-group-title">${meta.icon} ${meta.label}</div>
      <div class="kw-list" id="kwList-${key}"></div>`;
    container.appendChild(group);

    const list = document.getElementById(`kwList-${key}`);
    words.forEach(word => {
      const item = document.createElement('div');
      item.className = 'kw-item';
      item.innerHTML = `
        <span class="kw-item-text">${escHtml(word)}</span>
        <span class="kw-copy-btn">复制</span>`;
      item.addEventListener('click', () => {
        navigator.clipboard.writeText(word).then(() => {
          const btn = item.querySelector('.kw-copy-btn');
          btn.textContent = '✓';
          setTimeout(() => { btn.textContent = '复制'; }, 1500);
        });
      });
      list.appendChild(item);
    });
  }
}

function renderArticleIdeas(keywords, seed) {
  const list   = document.getElementById('kwIdeasList');
  list.innerHTML = '';

  const allKws = Object.values(keywords).flat();
  const templates = [
    kw => `${capitalize(kw)}：完整初学者指南`,
    kw => `${capitalize(kw)} – 专业教练的 7 个核心技巧`,
    kw => `为什么你的 ${kw} 没有进步？常见的 5 大错误`,
    kw => `${capitalize(kw)} 终极指南：从入门到进阶`,
    kw => `${capitalize(kw)}：你必须知道的 10 件事`,
    kw => `如何快速提升 ${kw}？专业选手的秘密训练法`,
    kw => `${capitalize(seed)} 博主推荐：最值得练习的 ${kw} 方法`,
    kw => `${capitalize(kw)} vs 传统方法：哪种更适合业余选手？`,
    kw => `${capitalize(kw)} 全解析：技术要点 + 常见误区`,
    kw => `练好 ${kw} 的 30 天计划：每日训练安排`,
    kw => `${capitalize(kw)} 工具推荐：性价比最高的 5 款选择`,
    kw => `顶尖球员如何训练 ${kw}？深度分析`,
  ];

  const picked = pickDiverse(allKws, 12);

  picked.forEach((kw, i) => {
    const title = templates[i % templates.length](kw);
    const item  = document.createElement('div');
    item.className = 'idea-item';
    item.innerHTML = `<span class="idea-num">${i + 1}</span><span>${escHtml(title)}</span>`;
    item.addEventListener('click', () => {
      navigator.clipboard.writeText(title);
      item.style.borderColor = 'var(--accent)';
      setTimeout(() => { item.style.borderColor = ''; }, 1200);
    });
    list.appendChild(item);
  });
}

/* ══════════ UTILS ══════════ */
function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtDate(str) {
  try {
    const d = new Date(str), now = new Date(), diff = now - d;
    if (diff < 3600000)   return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000)  return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    return d.toLocaleDateString('zh-CN');
  } catch { return str; }
}

function fmtAge(ms) {
  const diff = Date.now() - ms;
  if (diff < 3600000)   return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000)  return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
  return `${Math.floor(diff / 2592000000)} 个月前`;
}

function capitalize(str) { return str.charAt(0).toUpperCase() + str.slice(1); }

function pickDiverse(arr, n) {
  if (!arr.length) return [];
  const step = Math.max(1, Math.floor(arr.length / n));
  const result = [];
  for (let i = 0; i < arr.length && result.length < n; i += step) result.push(arr[i]);
  return result;
}
