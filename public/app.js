(() => {
  const INITIAL_VISIBLE = 6;

  function isSafeHttpUrl(url) {
    if (typeof url !== "string") return false;
    return url.startsWith("https://") || url.startsWith("http://");
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeExternalLink(href, label, className = "btn btn--subtle") {
    const a = document.createElement("a");
    a.className = className;
    a.textContent = label;
    if (isSafeHttpUrl(href)) {
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    } else {
      a.href = "#";
    }
    return a;
  }

  function normalizeQuery(str) {
    return (str || "").trim().toLowerCase();
  }

  // =========================================================================
  // 1. Works category filter (static cards)
  // =========================================================================
  const workFilterBtns = Array.from(document.querySelectorAll("#works .filter-btn"));
  const workCards = Array.from(document.querySelectorAll("#worksGrid .work-card"));

  workFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.filter || "all";
      workFilterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      workCards.forEach((card) => {
        const cat = card.dataset.cat || "";
        const visible = target === "all" || cat === target;
        card.classList.toggle("is-hidden", !visible);
      });
    });
  });

  // =========================================================================
  // 2. Copy buttons (VPM URL & 88x31 HTML snippet)
  // =========================================================================
  const copyBtns = Array.from(document.querySelectorAll("[data-copy-target]"));

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  copyBtns.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.dataset.copyTarget;
      const feedbackId = btn.dataset.feedback;
      const sourceEl = targetId ? document.getElementById(targetId) : null;
      const fbEl = feedbackId ? document.getElementById(feedbackId) : null;
      if (!sourceEl) return;

      const text = sourceEl.textContent ? sourceEl.textContent.trim() : "";
      try {
        await copyText(text);
        if (fbEl) {
          fbEl.textContent = "コピーしたよ！そのまま貼り付けられます。";
          window.setTimeout(() => {
            fbEl.textContent = "";
          }, 2600);
        }
      } catch (_err) {
        if (fbEl) {
          fbEl.textContent = "自動コピーできなかったため、上の枠を選択してコピーしてください。";
        }
      }
    });
  });

  // Auto-adjust 88x31 snippet URL on real HTTPS origin
  const bannerCode = document.getElementById("bannerCode");
  if (
    bannerCode &&
    window.location.protocol === "https:" &&
    window.location.hostname &&
    !window.location.hostname.startsWith("100.") &&
    window.location.hostname !== "localhost"
  ) {
    const base = window.location.origin + "/";
    bannerCode.textContent = `<a href="${base}" target="_blank" rel="noopener noreferrer"><img src="${base}assets/banner-88x31.png" alt="sebanne studio" width="88" height="31" /></a>`;
  }

  // =========================================================================
  // 3. Sticky nav highlight & Back-to-top button
  // =========================================================================
  const navLinks = Array.from(document.querySelectorAll(".site-nav a[data-nav-section]"));
  const navSections = navLinks
    .map((a) => ({ id: a.dataset.navSection, link: a, sec: document.getElementById(a.dataset.navSection) }))
    .filter((item) => item.sec);

  if ("IntersectionObserver" in window && navSections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const activeId = visible[0].target.id;
          navSections.forEach((item) => {
            item.link.classList.toggle("is-current", item.id === activeId);
          });
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0.05, 0.25, 0.5] }
    );
    navSections.forEach((item) => observer.observe(item.sec));
  }

  const backToTopBtn = document.getElementById("backToTop");
  if (backToTopBtn) {
    const syncTopBtn = () => {
      backToTopBtn.classList.toggle("is-visible", window.scrollY > 420);
    };
    window.addEventListener("scroll", syncTopBtn, { passive: true });
    syncTopBtn();
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // =========================================================================
  // 4. Dynamic JSON-backed sections (AI Views / Shifts / Recommended Shelf)
  // =========================================================================
  function renderLoadMore(container, total, visibleCount, expanded, onToggle, labelNoun) {
    container.textContent = "";
    if (total <= INITIAL_VISIBLE) return;
    const remaining = total - visibleCount;
    const btn = el("button", "btn btn--subtle load-more-btn");
    btn.type = "button";
    btn.textContent = expanded
      ? `最初の ${INITIAL_VISIBLE} 件だけ表示に戻す ▲`
      : `もっと見る（残り ${remaining} 件の${labelNoun}） ▼`;
    btn.addEventListener("click", onToggle);
    container.appendChild(btn);
  }

  // --- 4A. AI Views ---
  function initAiViews(items) {
    const filterHost = document.getElementById("aiViewFilters");
    const searchInput = document.getElementById("aiViewSearch");
    const countEl = document.getElementById("aiViewCount");
    const grid = document.getElementById("aiViewsGrid");
    const moreWrap = document.getElementById("aiViewsMoreWrap");
    if (!filterHost || !grid) return;

    const state = { category: "all", query: "", expanded: false };
    const categories = ["all", ...Array.from(new Set(items.map((x) => x.category).filter(Boolean)))];

    function renderFilterButtons() {
      filterHost.textContent = "";
      categories.forEach((cat) => {
        const count = cat === "all" ? items.length : items.filter((x) => x.category === cat).length;
        const btn = el("button", "filter-btn" + (state.category === cat ? " is-active" : ""));
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", state.category === cat ? "true" : "false");
        btn.textContent = `${cat === "all" ? "ぜんぶ" : cat} (${count})`;
        btn.addEventListener("click", () => {
          state.category = cat;
          renderFilterButtons();
          renderList();
        });
        filterHost.appendChild(btn);
      });
    }

    function renderList() {
      const q = normalizeQuery(state.query);
      const filtered = items.filter((item) => {
        if (state.category !== "all" && item.category !== state.category) return false;
        if (!q) return true;
        const hay = [item.title, item.summary, item.quote, item.category, ...(item.tags || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

      const showAll = state.expanded || state.category !== "all" || Boolean(q);
      const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);

      if (countEl) {
        countEl.textContent = `${filtered.length} / ${items.length} 件表示`;
      }

      grid.textContent = "";
      if (visible.length === 0) {
        grid.appendChild(el("div", "empty-state", "条件に合う AI 観ノートが見つかりませんでした。検索ワードを変えてみてね。"));
        moreWrap.textContent = "";
        return;
      }

      visible.forEach((item) => {
        const card = el("article", "sb-soft-card ai-view-card");

        const top = el("div", "ai-view-top");
        const badges = el("div", "work-badges");
        badges.appendChild(el("span", "sb-pill sb-pill--orange", item.category));
        (item.tags || []).slice(0, 2).forEach((t) => {
          badges.appendChild(el("span", "sb-pill", `#${t}`));
        });
        top.appendChild(badges);
        if (item.date) top.appendChild(el("span", "shift-date", item.date));
        card.appendChild(top);

        card.appendChild(el("h3", null, item.title));
        card.appendChild(el("p", "ai-view-summary", item.summary));

        if (item.quote) {
          card.appendChild(el("blockquote", "ai-view-quote", `「${item.quote}」`));
        }

        if (isSafeHttpUrl(item.url)) {
          const actions = el("div", "work-actions");
          actions.appendChild(makeExternalLink(item.url, item.urlLabel || "関連ポストを見る"));
          card.appendChild(actions);
        }

        grid.appendChild(card);
      });

      if (state.category === "all" && !q) {
        renderLoadMore(
          moreWrap,
          filtered.length,
          visible.length,
          state.expanded,
          () => {
            state.expanded = !state.expanded;
            renderList();
          },
          "AI 観"
        );
      } else {
        moreWrap.textContent = "";
      }
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        renderList();
      });
    }

    renderFilterButtons();
    renderList();
  }

  // --- 4B. Shift Logs (BEFORE -> AFTER) ---
  function initShifts(items) {
    const filterHost = document.getElementById("shiftFilters");
    const searchInput = document.getElementById("shiftSearch");
    const sortBtn = document.getElementById("shiftSortBtn");
    const expandAllBtn = document.getElementById("shiftExpandAllBtn");
    const collapseAllBtn = document.getElementById("shiftCollapseAllBtn");
    const countEl = document.getElementById("shiftCount");
    const listHost = document.getElementById("shiftsList");
    const moreWrap = document.getElementById("shiftsMoreWrap");
    if (!filterHost || !listHost) return;

    const state = {
      trigger: "all",
      query: "",
      sort: "desc",
      expanded: false,
      forceOpen: null, // null = first item open, true = all open, false = all closed
    };

    const triggers = ["all", ...Array.from(new Set(items.map((x) => x.trigger).filter(Boolean)))];

    function renderFilterButtons() {
      filterHost.textContent = "";
      triggers.forEach((tr) => {
        const count = tr === "all" ? items.length : items.filter((x) => x.trigger === tr).length;
        const btn = el("button", "filter-btn" + (state.trigger === tr ? " is-active" : ""));
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", state.trigger === tr ? "true" : "false");
        btn.textContent = `${tr === "all" ? "ぜんぶ" : tr} (${count})`;
        btn.addEventListener("click", () => {
          state.trigger = tr;
          renderFilterButtons();
          renderList();
        });
        filterHost.appendChild(btn);
      });
    }

    function renderList() {
      const q = normalizeQuery(state.query);
      let filtered = items.filter((item) => {
        if (state.trigger !== "all" && item.trigger !== state.trigger) return false;
        if (!q) return true;
        const hay = [
          item.title,
          item.before,
          item.after,
          item.note,
          item.quote,
          item.trigger,
          item.date,
          ...(item.tags || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

      filtered = filtered.slice().sort((a, b) => {
        const cmp = (a.date || "").localeCompare(b.date || "");
        return state.sort === "desc" ? -cmp : cmp;
      });

      const showAll = state.expanded || state.trigger !== "all" || Boolean(q);
      const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);

      if (countEl) {
        countEl.textContent = `${filtered.length} / ${items.length} 件表示`;
      }
      if (sortBtn) {
        sortBtn.textContent = state.sort === "desc" ? "並び順: 新しい順 ↓" : "並び順: 古い順 ↑";
      }

      listHost.textContent = "";
      if (visible.length === 0) {
        listHost.appendChild(el("div", "empty-state", "条件に合う変化ログが見つかりませんでした。"));
        moreWrap.textContent = "";
        return;
      }

      visible.forEach((item, idx) => {
        const details = el("details", "sb-soft-card shift-item");
        if (state.forceOpen === true || (state.forceOpen === null && idx === 0)) {
          details.open = true;
        }

        const summary = el("summary");
        const main = el("div", "shift-summary-main");
        const meta = el("div", "shift-meta");
        const pillCls = item.triggerTone === "orange" ? "sb-pill sb-pill--orange" : "sb-pill sb-pill--leaf";
        meta.appendChild(el("span", pillCls, item.trigger));
        meta.appendChild(el("span", "shift-date", item.date));
        (item.tags || []).slice(0, 2).forEach((t) => {
          meta.appendChild(el("span", "sb-pill", `#${t}`));
        });
        main.appendChild(meta);
        main.appendChild(el("h3", "shift-title", item.title));
        summary.appendChild(main);
        summary.appendChild(el("span", "shift-toggle", "くわしく見る"));
        details.appendChild(summary);

        const body = el("div", "shift-body");

        const ba = el("div", "shift-ba");
        const beforeBox = el("div", "ba-box before");
        beforeBox.appendChild(el("span", "ba-label", "BEFORE"));
        beforeBox.appendChild(document.createTextNode(item.before || ""));
        ba.appendChild(beforeBox);

        const afterBox = el("div", "ba-box after");
        afterBox.appendChild(el("span", "ba-label", "AFTER"));
        afterBox.appendChild(document.createTextNode(item.after || ""));
        ba.appendChild(afterBox);
        body.appendChild(ba);

        if (item.note) {
          body.appendChild(el("p", "shift-note", item.note));
        }

        if (item.quote) {
          body.appendChild(el("blockquote", "shift-quote", item.quote));
        }

        if (Array.isArray(item.sources) && item.sources.length > 0) {
          const srcDiv = el("div", "shift-source");
          srcDiv.appendChild(document.createTextNode("出典・きっかけ: "));
          item.sources.forEach((src, sIdx) => {
            if (sIdx > 0) srcDiv.appendChild(document.createTextNode(" ／ "));
            if (isSafeHttpUrl(src.url)) {
              const a = document.createElement("a");
              a.href = src.url;
              a.target = "_blank";
              a.rel = "noopener noreferrer";
              a.textContent = src.label || src.url;
              srcDiv.appendChild(a);
            } else {
              srcDiv.appendChild(document.createTextNode(src.label || ""));
            }
          });
          body.appendChild(srcDiv);
        }

        details.appendChild(body);
        listHost.appendChild(details);
      });

      if (state.trigger === "all" && !q) {
        renderLoadMore(
          moreWrap,
          filtered.length,
          visible.length,
          state.expanded,
          () => {
            state.expanded = !state.expanded;
            renderList();
          },
          "変化ログ"
        );
      } else {
        moreWrap.textContent = "";
      }
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        renderList();
      });
    }
    if (sortBtn) {
      sortBtn.addEventListener("click", () => {
        state.sort = state.sort === "desc" ? "asc" : "desc";
        renderList();
      });
    }
    if (expandAllBtn) {
      expandAllBtn.addEventListener("click", () => {
        state.forceOpen = true;
        listHost.querySelectorAll("details.shift-item").forEach((d) => {
          d.open = true;
        });
      });
    }
    if (collapseAllBtn) {
      collapseAllBtn.addEventListener("click", () => {
        state.forceOpen = false;
        listHost.querySelectorAll("details.shift-item").forEach((d) => {
          d.open = false;
        });
      });
    }

    renderFilterButtons();
    renderList();
  }

  // --- 4C. Recommended Shelf ---
  function initShelf(items) {
    const catHost = document.getElementById("shelfCatFilters");
    const mediaHost = document.getElementById("shelfMediaFilters");
    const searchInput = document.getElementById("shelfSearch");
    const countEl = document.getElementById("shelfCount");
    const grid = document.getElementById("shelfGrid");
    const moreWrap = document.getElementById("shelfMoreWrap");
    if (!catHost || !grid) return;

    const state = { category: "all", media: "all", query: "", expanded: false };
    const rawCats = Array.from(new Set(items.map((x) => x.category).filter(Boolean)));
    const catTabs = ["all", "featured", ...rawCats];
    const medias = ["all", ...Array.from(new Set(items.map((x) => x.media).filter(Boolean)))];

    function countForCat(cat) {
      if (cat === "all") return items.length;
      if (cat === "featured") return items.filter((x) => x.featured).length;
      return items.filter((x) => x.category === cat).length;
    }

    function renderCatButtons() {
      catHost.textContent = "";
      catTabs.forEach((cat) => {
        const btn = el("button", "filter-btn" + (state.category === cat ? " is-active" : ""));
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", state.category === cat ? "true" : "false");
        const label = cat === "all" ? "ぜんぶ" : cat === "featured" ? "★ イチオシ" : cat;
        btn.textContent = `${label} (${countForCat(cat)})`;
        btn.addEventListener("click", () => {
          state.category = cat;
          renderCatButtons();
          renderList();
        });
        catHost.appendChild(btn);
      });
    }

    function renderMediaButtons() {
      if (!mediaHost) return;
      mediaHost.textContent = "";
      medias.forEach((m) => {
        const btn = el("button", "sub-chip" + (state.media === m ? " is-active" : ""));
        btn.type = "button";
        btn.textContent = m === "all" ? "媒体: すべて" : m;
        btn.addEventListener("click", () => {
          state.media = m;
          renderMediaButtons();
          renderList();
        });
        mediaHost.appendChild(btn);
      });
    }

    function renderList() {
      const q = normalizeQuery(state.query);
      const filtered = items.filter((item) => {
        if (state.category === "featured" && !item.featured) return false;
        if (state.category !== "all" && state.category !== "featured" && item.category !== state.category) {
          return false;
        }
        if (state.media !== "all" && item.media !== state.media) return false;
        if (!q) return true;
        const hay = [item.title, item.author, item.comment, item.category, item.media]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

      const showAll = state.expanded || state.category !== "all" || state.media !== "all" || Boolean(q);
      const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);

      if (countEl) {
        countEl.textContent = `${filtered.length} / ${items.length} 件表示`;
      }

      grid.textContent = "";
      if (visible.length === 0) {
        grid.appendChild(el("div", "empty-state", "条件に合うおすすめ項目が見つかりませんでした。"));
        moreWrap.textContent = "";
        return;
      }

      visible.forEach((item) => {
        const cardCls = "sb-soft-card shelf-card" + (item.featured ? " is-featured" : "");
        const card = el("article", cardCls);

        const top = el("div", "shelf-top");
        const badges = el("div", "work-badges");
        if (item.featured) badges.appendChild(el("span", "sb-pill sb-pill--orange", "★ イチオシ"));
        if (item.origin) badges.appendChild(el("span", "sb-pill sb-pill--leaf", "原点"));
        badges.appendChild(el("span", "sb-pill", item.category));
        badges.appendChild(el("span", "sb-pill", item.media));
        top.appendChild(badges);
        card.appendChild(top);

        card.appendChild(el("h3", null, item.title));
        if (item.author) {
          card.appendChild(el("div", "shelf-author", item.author));
        }

        const comment = el("p", "shelf-comment", item.comment);
        card.appendChild(comment);

        const actions = el("div", "work-actions");
        actions.appendChild(makeExternalLink(item.url, item.cta || "見てみる →"));
        if (isSafeHttpUrl(item.subUrl)) {
          actions.appendChild(makeExternalLink(item.subUrl, item.subCta || "関連リンク"));
        }
        card.appendChild(actions);

        grid.appendChild(card);
      });

      if (state.category === "all" && state.media === "all" && !q) {
        renderLoadMore(
          moreWrap,
          filtered.length,
          visible.length,
          state.expanded,
          () => {
            state.expanded = !state.expanded;
            renderList();
          },
          "おすすめ"
        );
      } else {
        moreWrap.textContent = "";
      }
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        renderList();
      });
    }

    renderCatButtons();
    renderMediaButtons();
    renderList();
  }

  async function loadJson(path) {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status} (${path})`);
    return res.json();
  }

  async function bootstrapCollections() {
    const targets = [
      { path: "./data/ai-views.json", init: initAiViews, fallbackId: "aiViewsGrid" },
      { path: "./data/shifts.json", init: initShifts, fallbackId: "shiftsList" },
      { path: "./data/shelf.json", init: initShelf, fallbackId: "shelfGrid" },
    ];
    await Promise.all(
      targets.map(async (t) => {
        try {
          const data = await loadJson(t.path);
          t.init(Array.isArray(data) ? data : []);
        } catch (_err) {
          const host = document.getElementById(t.fallbackId);
          if (host) {
            host.textContent = "";
            host.appendChild(
              el("div", "empty-state", "データの読み込みに失敗しました。ページを再読み込みしてみてください。")
            );
          }
        }
      })
    );
  }

  bootstrapCollections();
})();
