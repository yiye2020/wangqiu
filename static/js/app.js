/* ══════════════════════════════════════════════
   Tennis Radar – Frontend Logic
   ══════════════════════════════════════════════ */

/* ─── State ─── */
let currentQuery = 'tennis';
let ytApiKey = localStorage.getItem('ytApiKey') || '';
let activeTab = 'youtube';

/* ─── Init ─── */
document.addEventListener('DOMContentLoaded', () => {
  // Restore API key
  if (ytApiKey) document.getElementById('ytApiKey').value = ytApiKey;

  initTabs();
  initSettings();
  initSearch();
  initKeywordAnalyzer();

  // Load default data
  loadYouTube();
});

/* ══════════ TABS ══════════ */
function initTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      switchTab(tab);
    });
  });
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === `panel-${tab}`);
    p.classList.toggle('hidden', p.id !== `panel-${tab}`);
  });

  // Lazy-load each platform
  if (tab === 'twitter' && !document.querySelector('.tweet-card')) loadTwitter();
  if (tab === 'instagram' && !document.querySelector('.ig-section')) loadInstagram();
}

/* ══════════ SETTINGS ══════════ */
function initSettings() {
  const panel = document.getElementById('settingsPanel');
  document.getElementById('settingsBtn').addEventListener('click', () => {
    panel.classList.toggle('hidden');
  });
  document.getElementById('closeSettings').addEventListener('click', () => {
    panel.classList.add('hidden');
  });
  document.getElementById('saveSettings').addEventListener('click', () => {
    ytApiKey = document.getElementById('ytApiKey').value.trim();
    localStorage.setItem('ytApiKey', ytApiKey);
    panel.classList.add('hidden');
    loadYouTube();
  });
}

/* ══════════ SEARCH ══════════ */
function initSearch() {
  const input = document.getElementById('globalSearch');
  const btn = document.getElementById('searchBtn');
  const refreshBtn = document.getElementById('refreshBtn');

  const doSearch = () => {
    const q = input.value.trim() || 'tennis';
    currentQuery = q;
    if (activeTab === 'youtube') loadYouTube();
    else if (activeTab === 'twitter') loadTwitter();
  };

  btn.addEventListener('click', doSearch);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
  refreshBtn.addEventListener('click', () => {
    if (activeTab === 'youtube') loadYouTube(true);
    else if (activeTab === 'twitter') loadTwitter(true);
    else if (activeTab === 'instagram') loadInstagram(true);
  });

  document.getElementById('ytOrder').addEventListener('change', loadYouTube);
}

/* ══════════ YOUTUBE ══════════ */
async function loadYouTube(force = false) {
  const grid = document.getElementById('ytGrid');
  const status = document.getElementById('ytStatus');
  const order = document.getElementById('ytOrder').value;

  grid.innerHTML = '<div class="skeleton-grid">' + Array(6).fill('<div class="skeleton-card"></div>').join('') + '</div>';
  status.textContent = '加载中…';

  const params = new URLSearchParams({ q: currentQuery, order });
  if (ytApiKey) params.set('key', ytApiKey);

  try {
    const res = await fetch(`/api/youtube?${params}`);
    const data = await res.json();

    if (data.source === 'mock') {
      grid.innerHTML = `<div class="mock-notice">💡 ${data.message || '使用示例数据'} · <span style="color:var(--accent);cursor:pointer;" onclick="document.getElementById('settingsBtn').click()">点此配置 API Key</span></div>`;
    } else {
      grid.innerHTML = '';
    }

    const videos = data.videos || [];
    if (!videos.length) {
      grid.insertAdjacentHTML('beforeend', '<p class="loading-placeholder">未找到相关视频</p>');
      status.textContent = '';
      return;
    }

    videos.forEach(v => {
      const card = createYtCard(v);
      grid.appendChild(card);
    });

    status.textContent = `${videos.length} 个视频`;
  } catch (e) {
    grid.innerHTML = `<div class="error-msg">加载失败：${e.message}</div>`;
  }
}

function createYtCard(v) {
  const card = document.createElement('div');
  card.className = 'yt-card';
  card.addEventListener('click', () => window.open(v.url, '_blank'));

  const thumbHtml = v.thumbnail
    ? `<img class="yt-thumb" src="${v.thumbnail}" alt="${escHtml(v.title)}" loading="lazy" />`
    : `<div class="yt-thumb-placeholder">▶</div>`;

  const date = v.published ? new Date(v.published).toLocaleDateString('zh-CN') : '';

  card.innerHTML = `
    ${thumbHtml}
    <div class="yt-body">
      <div class="yt-title">${escHtml(v.title)}</div>
      <div class="yt-channel">${escHtml(v.channel)} · ${date}</div>
      <div class="yt-stats">
        <span class="yt-stat yt-views">▶ ${v.views}</span>
        <span class="yt-stat">👍 ${v.likes}</span>
        <span class="yt-stat">💬 ${v.comments}</span>
      </div>
    </div>`;
  return card;
}

/* ══════════ TWITTER ══════════ */
async function loadTwitter(force = false) {
  const grid = document.getElementById('twGrid');
  const status = document.getElementById('twStatus');
  grid.innerHTML = '<div class="loading-placeholder">正在从 Nitter RSS 加载 X 内容…</div>';

  try {
    const res = await fetch(`/api/twitter?q=${encodeURIComponent(currentQuery)}`);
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

    tweets.forEach(t => {
      const card = createTweetCard(t);
      grid.appendChild(card);
    });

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
    <a class="tweet-link" href="${escHtml(t.url)}" target="_blank" rel="noopener">
      查看原文 →
    </a>`;
  return card;
}

/* ══════════ INSTAGRAM ══════════ */
async function loadInstagram(force = false) {
  const container = document.getElementById('igContent');
  container.innerHTML = '<div class="loading-placeholder">加载中…</div>';

  try {
    const res = await fetch('/api/instagram');
    const data = await res.json();

    container.innerHTML = `
      <div class="ig-section">
        <h3>
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
          热门话题标签 – 点击直达 Instagram
        </h3>
        <div class="ig-tags" id="igTags"></div>
      </div>
      <div class="ig-section">
        <h3>顶级网球账号</h3>
        <div class="ig-accounts" id="igAccounts"></div>
      </div>`;

    const tagsEl = document.getElementById('igTags');
    (data.tags || []).forEach(tag => {
      const a = document.createElement('a');
      a.className = 'ig-tag';
      a.href = tag.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = tag.label;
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
  const seed = document.getElementById('kwSeed').value.trim() || 'tennis';
  const resultsEl = document.getElementById('kwResults');
  const loadingEl = document.getElementById('kwLoading');

  resultsEl.classList.add('hidden');
  loadingEl.classList.remove('hidden');

  try {
    const res = await fetch(`/api/keywords?seed=${encodeURIComponent(seed)}`);
    const data = await res.json();

    loadingEl.classList.add('hidden');
    resultsEl.classList.remove('hidden');

    renderKeywordGroups(data.keywords || {});
    renderArticleIdeas(data.keywords || {}, seed);
  } catch (e) {
    loadingEl.classList.add('hidden');
    document.getElementById('kwGroups').innerHTML = `<div class="error-msg">分析失败：${e.message}</div>`;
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
  const list = document.getElementById('kwIdeasList');
  list.innerHTML = '';

  // Generate concrete article title suggestions from keywords
  const allKws = Object.values(keywords).flat();
  const templates = [
    kw => `《${capitalize(kw)}：完整初学者指南》`,
    kw => `《${capitalize(kw)} – 专业教练的 7 个核心技巧》`,
    kw => `《为什么你的 ${kw} 没有进步？常见的 5 大错误》`,
    kw => `《${capitalize(kw)} 终极指南：从入门到进阶》`,
    kw => `《${capitalize(kw)}：你必须知道的 10 件事》`,
    kw => `《如何快速提升 ${kw}？专业选手的秘密训练法》`,
    kw => `《${capitalize(seed)} 博主推荐：最值得练习的 ${kw} 方法》`,
    kw => `《${capitalize(kw)} vs 传统方法：哪种更适合业余选手？》`,
  ];

  // Pick varied keywords
  const picked = pickDiverse(allKws, 12);

  picked.forEach((kw, i) => {
    const template = templates[i % templates.length];
    const title = template(kw);
    const item = document.createElement('div');
    item.className = 'idea-item';
    item.innerHTML = `
      <span class="idea-num">${i + 1}</span>
      <span>${escHtml(title)}</span>`;
    item.addEventListener('click', () => {
      navigator.clipboard.writeText(title.replace(/《|》/g, ''));
      item.style.borderColor = 'var(--accent)';
      setTimeout(() => { item.style.borderColor = ''; }, 1200);
    });
    list.appendChild(item);
  });
}

/* ══════════ UTILS ══════════ */
function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(str) {
  try {
    const d = new Date(str);
    const now = new Date();
    const diff = now - d;
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    return d.toLocaleDateString('zh-CN');
  } catch { return str; }
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function pickDiverse(arr, n) {
  if (!arr.length) return [];
  const step = Math.max(1, Math.floor(arr.length / n));
  const result = [];
  for (let i = 0; i < arr.length && result.length < n; i += step) {
    result.push(arr[i]);
  }
  return result;
}
