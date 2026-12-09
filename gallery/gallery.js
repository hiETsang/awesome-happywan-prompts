/**
 * [INPUT]: cases/index.csv 的作者、来源、封面与可直放视频，由 index.html 提供筛选控件。
 * [OUTPUT]: 可搜索、筛选和按案例链接打开的案例卡片与浏览器原生播放器。
 * [POS]: GitHub Pages 展示入口；视频保持在原发布方，本站自有样片随仓库托管。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
const batchSize = 24;
const featured = ['P-01', 'X-001', 'P-02', 'P-16', 'X-147', 'P-23'];
const list = document.querySelector('#examples');
const status = document.querySelector('#status');
const search = document.querySelector('#search');
const category = document.querySelector('#group');
const more = document.querySelector('#more');
let cases = [];
let visible = batchSize;

function readCatalog(text) {
  const lines = text.trimEnd().split(/\r?\n/);
  const headers = lines.shift().split(',');
  return lines.map((line) => {
    const cells = Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,"]*))/g),
      ([, quoted, plain]) => quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? '']));
  });
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function externalLink(label, url) {
  const link = element('a', '', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function createCard(item) {
  const card = element('article', 'card');
  card.id = item.id;
  const preview = element('div', 'preview');
  if (item.poster) {
    const poster = element('img');
    poster.src = item.poster;
    poster.alt = '';
    poster.loading = 'lazy';
    poster.addEventListener('error', () => poster.remove(), { once: true });
    preview.append(poster);
  }

  if (item.video) {
    const play = element('button', 'play', '▶ Play');
    play.type = 'button';
    play.setAttribute('aria-label', 'Play ' + item.title);
    play.addEventListener('click', () => {
      document.querySelectorAll('video').forEach((active) => active.pause());
      const video = element('video');
      video.src = item.video;
      video.controls = true;
      video.playsInline = true;
      video.setAttribute('aria-label', item.title);
      if (item.poster) video.poster = item.poster;
      const showFallback = () => preview.replaceChildren(externalLink('Open source video', item.source));
      video.addEventListener('error', showFallback, { once: true });
      preview.replaceChildren(video);
      video.focus();
      video.play().catch(() => {
        if (video.error) showFallback();
      });
    }, { once: true });
    preview.append(play);
  } else {
    preview.append(externalLink('Watch at source', item.source));
  }

  const info = element('div', 'info');
  const creator = item.creator.replace(/^'@/, '@');
  info.append(
    element('p', 'meta', item.id + ' · ' + creator + ' · ' + item.prompt_evidence),
    element('h2', '', item.title),
  );
  if (item.note) info.append(element('p', 'note', item.note));

  const links = element('div', 'links');
  if (item.id !== 'P-01') links.append(externalLink('Original source', item.source));
  if (item.catalog_record) links.append(externalLink('Case notes', item.catalog_record));
  const remix = new URL('https://happywanhub.com/#generator');
  remix.search = new URLSearchParams({
    utm_source: 'github',
    utm_medium: 'referral',
    utm_campaign: 'awesome_happywan_prompts',
    utm_content: 'gallery_' + item.id.toLowerCase(),
  });
  links.append(externalLink('Try on HappyWanHub', remix.href));
  info.append(links);
  card.append(preview, info);
  return card;
}

function render(append = false) {
  const query = search.value.trim().toLowerCase();
  const caseId = location.hash.slice(1).toUpperCase();
  const matching = cases.filter((item) =>
    (!category.value || item.group === category.value) &&
    [item.id, item.title, item.creator].some((value) => value.toLowerCase().includes(query)));
  if (!query && !category.value && caseId) {
    const selected = matching.findIndex((item) => item.id === caseId);
    if (selected > 0) matching.unshift(...matching.splice(selected, 1));
  }
  const shown = matching.slice(0, visible);
  if (append) {
    list.append(...shown.slice(list.children.length).map(createCard));
  } else {
    list.replaceChildren(...shown.map(createCard));
  }
  status.textContent = matching.length
    ? 'Showing ' + shown.length + ' of ' + matching.length + ' examples'
    : 'No examples match your search.';
  more.hidden = shown.length === matching.length;
}

function reset() {
  visible = batchSize;
  render();
}

try {
  const response = await fetch('cases/index.csv');
  if (!response.ok) throw new Error('Catalog request failed');
  const catalog = readCatalog(await response.text());
  const rank = (id) => featured.includes(id) ? featured.indexOf(id) : featured.length;
  cases = catalog.sort((a, b) => rank(a.id) - rank(b.id));
  render();
  document.getElementById(location.hash.slice(1).toUpperCase())?.scrollIntoView();
  search.addEventListener('input', reset);
  category.addEventListener('change', reset);
  window.addEventListener('hashchange', reset);
  more.addEventListener('click', () => {
    const existingCount = list.children.length;
    visible += batchSize;
    render(true);
    list.children[existingCount]?.querySelector('button, a')?.focus();
  });
} catch (error) {
  status.textContent = 'Could not load examples. Use the case index on GitHub.';
  status.append(' ', externalLink('Open the GitHub case index', 'https://github.com/hiETsang/awesome-happywan-prompts#browse-the-200-cases'));
}
