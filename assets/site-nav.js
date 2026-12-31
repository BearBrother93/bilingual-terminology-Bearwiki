/* BearWiki shared navigation — V1.3 */
(() => {
  "use strict";
  const currentScript = document.currentScript;
  if (!currentScript || !currentScript.src) return;
  const base = new URL("../", currentScript.src);
  const url = (path) => new URL(path, base).pathname;
  const withQuery = (path, query) => url(path) + (query ? "?" + query : "");
  const nav = document.querySelector("header nav");
  if (!nav) return;

  const currentPath = location.pathname.replace(/index\.html$/, "").replace(/\/+$/, "") + "/";
  const matches = (path) => currentPath === url(path).replace(/\/+$/, "") + "/" || currentPath.startsWith(url(path));
  const isHome = currentPath === base.pathname.replace(/\/+$/, "") + "/";
  const isDictionary = matches("dictionary/");
  const isGlossary = matches("glossaries/") || matches("financial-glossary/") || matches("power-glossary/") || matches("tcm-glossary/");
  const isKnowledge = matches("knowledge/");
  const isEntertainment = matches("entertainment/");

  const link = (label, href, extra = "") => `<a href="${href}" target="_blank" rel="noopener noreferrer" ${extra}>${label}</a>`;
  const dropdown = (label, active, items) => `
    <details class="bw-nav-dropdown">
      <summary ${active ? 'aria-current="page"' : ""}>${label}</summary>
      <div class="bw-nav-menu">${items.join("")}</div>
    </details>`;

  const dictionaryItems = [
    link("全部词典", url("dictionary/"), 'class="bw-menu-all"'),
    link("汉英检索", withQuery("dictionary/", "direction=zh-en")),
    link("英汉检索", withQuery("dictionary/", "direction=en-zh")),
    link("英英释义", withQuery("dictionary/", "direction=en-en"))
  ];
  const glossaryItems = [
    link("全部领域", url("glossaries/"), 'class="bw-menu-all"'),
    link("财经术语", url("financial-glossary/")),
    link("电力术语", url("power-glossary/")),
    link("WHO 中医药术语", url("tcm-glossary/"))
  ];
  const knowledgeItems = [
    link("全部专题", url("knowledge/"), 'class="bw-menu-all"'),
    link("游戏英语 · 原神英语趣谈", url("knowledge/game-english/index.html")),
    link("希腊神话", url("knowledge/greek-mythology/index.html")),
    link("圣经人名与世界人名词源", url("knowledge/biblical-names/index.html"))
  ];

  nav.className = "bw-site-nav";
  nav.setAttribute("aria-label", "维基熊主导航");
  nav.innerHTML = [
    link("首页", url(""), isHome ? 'aria-current="page"' : ""),
    dropdown("通用词典", isDictionary, dictionaryItems),
    dropdown("英中术语", isGlossary, glossaryItems),
    dropdown("知识专题", isKnowledge, knowledgeItems),
    dropdown("娱乐", isEntertainment, [
      link("全部游戏", url("")+"#entertainment", 'class="bw-menu-all"'),
      link("极境飞驰 · 摩托竞速", url("entertainment/horizon-riders/")),
      link("词炮防线 · 英语打字", url("entertainment/word-turret/"))
    ])
  ].join("");

  const menus = [...nav.querySelectorAll(".bw-nav-dropdown")];
  menus.forEach((menu) => menu.addEventListener("toggle", () => {
    if (menu.open) {
      const panel = menu.querySelector(".bw-nav-menu");
      panel.style.transform = "";
      const r = panel.getBoundingClientRect();
      const dx = Math.max(8-r.left, Math.min(0, document.documentElement.clientWidth-8-r.right));
      panel.style.transform = "translateX("+dx+"px)";
    }
    if (menu.open) menus.filter((other) => other !== menu).forEach((other) => { other.open = false; });
  }));
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target)) menus.forEach((menu) => { menu.open = false; });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") menus.forEach((menu) => { menu.open = false; });
  });

  // Apply the requested dictionary direction when a navigation shortcut is used.
  const params = new URLSearchParams(location.search);
  const direction = params.get("direction");
  if (isDictionary && direction) {
    const select = document.getElementById("direction");
    if (select && [...select.options].some((option) => option.value === direction)) {
      select.value = direction;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
})();
