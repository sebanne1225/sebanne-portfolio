(() => {
  const INITIAL_VISIBLE = 6;
  const TIMELINE_INITIAL_VISIBLE = 8;
  let openShiftById = null;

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
  // 1B. Cross-section jump buttons ([data-open-shift])
  // =========================================================================
  document.querySelectorAll("[data-open-shift]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const shiftId = btn.dataset.openShift;
      if (shiftId && typeof openShiftById === "function") {
        openShiftById(shiftId);
      }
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
  function renderLoadMore(container, total, visibleCount, expanded, onToggle, labelNoun, initialLimit = INITIAL_VISIBLE) {
    container.textContent = "";
    if (total <= initialLimit) return;
    const remaining = total - visibleCount;
    const btn = el("button", "btn btn--subtle load-more-btn");
    btn.type = "button";
    btn.textContent = expanded
      ? `最初の ${initialLimit} 件だけ表示に戻す ▲`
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
          if (isSafeHttpUrl(item.subUrl)) {
            actions.appendChild(makeExternalLink(item.subUrl, item.subCta || "関連リンク"));
          }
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
        if (item.id) details.dataset.shiftId = item.id;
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

    openShiftById = (shiftId) => {
      if (!shiftId) return;
      state.trigger = "all";
      state.query = "";
      state.expanded = true;
      if (searchInput) searchInput.value = "";
      renderFilterButtons();
      renderList();
      const target = listHost.querySelector(`details[data-shift-id="${CSS.escape(shiftId)}"]`);
      if (target) {
        target.open = true;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };

    renderFilterButtons();
    renderList();
  }

  // --- 4D. AI Life Timeline (SEB-38) ---
  function initTimeline(items) {
    const eraHost = document.getElementById("timelineEraFilters");
    const axisHost = document.getElementById("timelineAxisFilters");
    const searchInput = document.getElementById("timelineSearch");
    const sortBtn = document.getElementById("timelineSortBtn");
    const expandAllBtn = document.getElementById("timelineExpandAllBtn");
    const collapseAllBtn = document.getElementById("timelineCollapseAllBtn");
    const countEl = document.getElementById("timelineCount");
    const listHost = document.getElementById("timelineList");
    const moreWrap = document.getElementById("timelineMoreWrap");
    if (!eraHost || !listHost) return;

    const state = {
      era: "all",
      axis: "all",
      query: "",
      sort: "desc",
      expanded: false,
      forceOpen: false,
    };

    const eraOrder = [];
    const eraLabels = new Map();
    items.forEach((item) => {
      if (item.eraGroup && !eraLabels.has(item.eraGroup)) {
        eraOrder.push(item.eraGroup);
        eraLabels.set(item.eraGroup, item.eraGroupLabel || item.eraGroup);
      }
    });
    const eraTabs = ["all", ...eraOrder];
    const axisOrder = ["all", "モデル・AI", "ハーネス・器", "思想・転機"];

    function axisStyle(axis) {
      if (axis === "モデル・AI") return { dot: "timeline-dot--model", pill: "sb-pill sb-pill--orange" };
      if (axis === "ハーネス・器") return { dot: "timeline-dot--harness", pill: "sb-pill sb-pill--leaf" };
      return { dot: "timeline-dot--mind", pill: "sb-pill" };
    }

    function renderEraButtons() {
      eraHost.textContent = "";
      eraTabs.forEach((eraKey) => {
        const count = eraKey === "all" ? items.length : items.filter((x) => x.eraGroup === eraKey).length;
        const btn = el("button", "filter-btn" + (state.era === eraKey ? " is-active" : ""));
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", state.era === eraKey ? "true" : "false");
        const label = eraKey === "all" ? "ぜんぶ" : eraLabels.get(eraKey);
        btn.textContent = `${label} (${count})`;
        btn.addEventListener("click", () => {
          state.era = eraKey;
          renderEraButtons();
          renderList();
        });
        eraHost.appendChild(btn);
      });
    }

    function renderAxisButtons() {
      if (!axisHost) return;
      axisHost.textContent = "";
      axisOrder.forEach((ax) => {
        const count = ax === "all" ? items.length : items.filter((x) => x.axis === ax).length;
        const btn = el("button", "sub-chip" + (state.axis === ax ? " is-active" : ""));
        btn.type = "button";
        btn.textContent = ax === "all" ? "軸: すべて" : `${ax} (${count})`;
        btn.addEventListener("click", () => {
          state.axis = ax;
          renderAxisButtons();
          renderList();
        });
        axisHost.appendChild(btn);
      });
    }

    function renderList() {
      const q = normalizeQuery(state.query);
      let filtered = items.filter((item) => {
        if (state.era !== "all" && item.eraGroup !== state.era) return false;
        if (state.axis !== "all" && item.axis !== state.axis) return false;
        if (!q) return true;
        const hay = [
          item.date,
          item.period,
          item.periodTitle,
          item.eraGroupLabel,
          item.axis,
          item.title,
          item.summary,
          item.detail,
          item.quote,
          ...(item.tools || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

      filtered = filtered.slice().sort((a, b) => {
        const cmp = (a.sortKey || a.date || "").localeCompare(b.sortKey || b.date || "");
        return state.sort === "desc" ? -cmp : cmp;
      });

      const showAll = state.expanded || state.era !== "all" || state.axis !== "all" || Boolean(q);
      const visible = showAll ? filtered : filtered.slice(0, TIMELINE_INITIAL_VISIBLE);

      if (countEl) {
        countEl.textContent = `${filtered.length} / ${items.length} 件表示`;
      }
      if (sortBtn) {
        const isAsc = state.sort === "asc";
        sortBtn.classList.toggle("is-asc", isAsc);
        sortBtn.setAttribute("aria-pressed", isAsc ? "true" : "false");
        sortBtn.textContent = isAsc
          ? "表示中: 古い順（出会いから）↑ ／ 新しい順へ ↓"
          : "古い順（出会いから読む）へ切替 ↑";
      }

      listHost.textContent = "";
      if (visible.length === 0) {
        listHost.appendChild(
          el("div", "empty-state", "条件に合う年表項目が見つかりませんでした。時代や検索ワードを変えてみてね。")
        );
        moreWrap.textContent = "";
        return;
      }

      visible.forEach((item) => {
        const style = axisStyle(item.axis);
        const entry = el("div", "timeline-entry");
        entry.appendChild(el("span", `timeline-dot ${style.dot}`));

        const details = el("details", "sb-soft-card timeline-card");
        if (state.forceOpen) details.open = true;

        const summary = el("summary");

        const meta = el("div", "timeline-meta");
        meta.appendChild(el("span", "timeline-date", item.date));
        meta.appendChild(el("span", style.pill, item.axis));
        if (item.period) {
          const pText = item.periodTitle ? `${item.period}｜${item.periodTitle}` : item.period;
          meta.appendChild(el("span", "timeline-period", pText));
        }
        summary.appendChild(meta);

        summary.appendChild(el("h3", "timeline-title", item.title));
        summary.appendChild(el("p", "timeline-summary", item.summary));

        const foot = el("div", "timeline-foot");
        const preview = el("div", "timeline-tool-preview");
        const tools = Array.isArray(item.tools) ? item.tools : [];
        tools.slice(0, 3).forEach((t) => {
          preview.appendChild(el("span", "timeline-tool-pill", t));
        });
        if (tools.length > 3) {
          preview.appendChild(el("span", "timeline-tool-pill", `+${tools.length - 3}`));
        }
        foot.appendChild(preview);
        foot.appendChild(el("span", "timeline-toggle", "くわしく"));
        summary.appendChild(foot);

        details.appendChild(summary);

        const body = el("div", "timeline-body");

        if (tools.length > 0) {
          const toolsBox = el("div", "timeline-tools-box");
          toolsBox.appendChild(el("span", "timeline-tools-label", "当時使っていた AI・モデル・器"));
          const toolsList = el("div", "timeline-tools-list");
          tools.forEach((t) => {
            toolsList.appendChild(el("span", "sb-pill", t));
          });
          toolsBox.appendChild(toolsList);
          body.appendChild(toolsBox);
        }

        if (item.detail) {
          body.appendChild(el("p", "timeline-detail", item.detail));
        }

        if (item.quote) {
          body.appendChild(el("blockquote", "shift-quote", `「${item.quote}」`));
        }

        const hasLinks = Array.isArray(item.links) && item.links.some((l) => isSafeHttpUrl(l.url));
        if (item.shiftId || hasLinks) {
          const actions = el("div", "timeline-body-actions");
          if (item.shiftId) {
            const jumpBtn = el("button", "btn btn--subtle", "関連する変化ログを開く ↑");
            jumpBtn.type = "button";
            jumpBtn.addEventListener("click", () => {
              if (typeof openShiftById === "function") openShiftById(item.shiftId);
            });
            actions.appendChild(jumpBtn);
          }
          (item.links || []).forEach((lnk) => {
            if (isSafeHttpUrl(lnk.url)) {
              actions.appendChild(makeExternalLink(lnk.url, lnk.label || "関連リンク"));
            }
          });
          body.appendChild(actions);
        }

        details.appendChild(body);
        entry.appendChild(details);
        listHost.appendChild(entry);
      });

      if (state.era === "all" && state.axis === "all" && !q) {
        renderLoadMore(
          moreWrap,
          filtered.length,
          visible.length,
          state.expanded,
          () => {
            state.expanded = !state.expanded;
            renderList();
          },
          "年表",
          TIMELINE_INITIAL_VISIBLE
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
        listHost.querySelectorAll("details.timeline-card").forEach((d) => {
          d.open = true;
        });
      });
    }
    if (collapseAllBtn) {
      collapseAllBtn.addEventListener("click", () => {
        state.forceOpen = false;
        listHost.querySelectorAll("details.timeline-card").forEach((d) => {
          d.open = false;
        });
      });
    }

    renderEraButtons();
    renderAxisButtons();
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

  // --- 4E. AI Harness One-Cycle Showcase (SEB-41) ---
  function makeSvgIcon(kind) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const addPath = (d) => {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    };

    if (kind === "tasks") {
      addPath("M9 6h11");
      addPath("M9 12h11");
      addPath("M9 18h11");
      addPath("M4 6l1.5 1.5L7.5 5");
      addPath("M4 12l1.5 1.5L7.5 11");
      addPath("M4 18h2");
    } else if (kind === "book") {
      addPath("M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5z");
      addPath("M4 19.5A2.5 2.5 0 0 1 6.5 17H20");
      addPath("M9 8h6");
    } else if (kind === "layers") {
      addPath("M12 3l9 4.5-9 4.5-9-4.5L12 3z");
      addPath("M3 12l9 4.5 9-4.5");
      addPath("M3 16.5L12 21l9-4.5");
    } else if (kind === "arrow-right") {
      addPath("M5 12h14");
      addPath("M13 6l6 6-6 6");
    } else if (kind === "loop") {
      addPath("M20 7H8a5 5 0 0 0 0 10h2");
      addPath("M17 4l3 3-3 3");
      addPath("M14 17h4a3 3 0 0 0 0-6");
    }
    return svg;
  }

  function initHarnessCycle(data) {
    const host = document.getElementById("harnessShowcase");
    if (!host) return;
    if (!data || typeof data !== "object" || !Array.isArray(data.steps)) {
      host.textContent = "";
      host.appendChild(el("div", "empty-state", "AI ハーネス図解データが見つかりませんでした。"));
      return;
    }

    host.textContent = "";

    // 1. Intro + 3-Layer Foundation
    const foundationBox = el("div", "sb-craft-box harness-panel");
    const fHead = el("div", "harness-panel-head");
    fHead.appendChild(el("span", "sb-pill sb-pill--orange", "前提の 3 層土台"));
    fHead.appendChild(el("h3", "harness-panel-title", data.headline || "AI ハーネス全体構成"));
    foundationBox.appendChild(fHead);
    if (data.lead) {
      foundationBox.appendChild(el("p", "harness-lead", data.lead));
    }

    const fGrid = el("div", "harness-foundation-grid");
    (data.foundation || []).forEach((layer) => {
      const card = el("div", `harness-layer-card harness-layer-card--${layer.tone || "brown"}`);
      const top = el("div", "harness-layer-top");
      const iconWrap = el("span", "harness-layer-icon");
      iconWrap.appendChild(makeSvgIcon(layer.icon || "layers"));
      top.appendChild(iconWrap);
      const pillCls =
        layer.tone === "orange"
          ? "sb-pill sb-pill--orange"
          : layer.tone === "leaf"
          ? "sb-pill sb-pill--leaf"
          : "sb-pill";
      top.appendChild(el("span", pillCls, layer.badge));
      card.appendChild(top);
      card.appendChild(el("h4", "harness-layer-name", layer.name));
      card.appendChild(el("p", "harness-layer-desc", layer.summary));
      fGrid.appendChild(card);
    });
    foundationBox.appendChild(fGrid);
    host.appendChild(foundationBox);

    // 2. Visual One-Cycle Overview Map (6 clickable nodes + return loop)
    const mapBox = el("div", "sb-craft-box harness-panel");
    const mHead = el("div", "harness-panel-head");
    mHead.appendChild(el("span", "sb-pill sb-pill--leaf", "全体フロー図"));
    mHead.appendChild(el("h3", "harness-panel-title", "ひと目で分かるワンサイクル 6 ステップ"));
    mapBox.appendChild(mHead);
    mapBox.appendChild(
      el(
        "p",
        "harness-subdesc",
        "気になるステップを押すと、すぐ下の詳細カードへジャンプします。そのまま上から順に読んでも 1 周の流れが繋がります。"
      )
    );

    const flowGrid = el("div", "harness-flow-map");
    const nodeButtons = [];
    data.steps.forEach((step, idx) => {
      const btn = el("button", `harness-flow-node harness-flow-node--${step.tone || "brown"}`);
      btn.type = "button";
      btn.dataset.targetStep = step.id;
      const headRow = el("div", "harness-flow-node-top");
      headRow.appendChild(el("span", "harness-step-num", step.num));
      if (idx < data.steps.length - 1) {
        headRow.appendChild(el("span", "harness-flow-arrow", "→"));
      } else {
        headRow.appendChild(el("span", "harness-flow-arrow", "↺"));
      }
      btn.appendChild(headRow);
      btn.appendChild(el("strong", "harness-flow-label", step.shortLabel));
      const skillNames = (step.skills || [])
        .slice(0, 2)
        .map((s) => s.name)
        .join(" / ");
      btn.appendChild(el("span", "harness-flow-skills", skillNames));

      btn.addEventListener("click", () => {
        nodeButtons.forEach((b) => b.classList.toggle("is-selected", b === btn));
        const target = document.getElementById(`harness-${step.id}`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.remove("is-pulse");
          void target.offsetWidth;
          target.classList.add("is-pulse");
        }
      });

      nodeButtons.push(btn);
      flowGrid.appendChild(btn);
    });
    mapBox.appendChild(flowGrid);

    const loopBar = el("div", "harness-loop-bar");
    const loopIcon = el("span", "harness-loop-icon");
    loopIcon.appendChild(makeSvgIcon("loop"));
    loopBar.appendChild(loopIcon);
    loopBar.appendChild(
      el(
        "span",
        null,
        "STEP 06 の振り返り（closeout）と実測ログが手元 KB・Linear へ還流し、次の STEP 01 の判断材料になる循環ループです。"
      )
    );
    mapBox.appendChild(loopBar);
    host.appendChild(mapBox);

    // 3. Concrete 6-Step Detail Cards (Top-Down Reading Order)
    const stepsWrap = el("div", "harness-steps-grid");
    data.steps.forEach((step) => {
      const card = el("article", `sb-soft-card harness-step-card harness-step-card--${step.tone || "brown"}`);
      card.id = `harness-${step.id}`;

      const head = el("div", "harness-step-head");
      const badgeGroup = el("div", "harness-step-badges");
      badgeGroup.appendChild(el("span", "harness-step-badge", `STEP ${step.num}`));
      badgeGroup.appendChild(el("span", "harness-step-phase", step.phase));
      head.appendChild(badgeGroup);
      head.appendChild(el("h3", "harness-step-title", step.title));
      card.appendChild(head);

      if (step.triggerScene) {
        const scene = el("div", "harness-scene");
        scene.appendChild(el("span", "harness-scene-label", "こんな場面"));
        scene.appendChild(document.createTextNode(step.triggerScene));
        card.appendChild(scene);
      }

      // 3-column Human -> AI -> Output mini-diagram
      const ioFlow = el("div", "harness-io-flow");

      const hBox = el("div", "harness-io-box harness-io-box--human");
      hBox.appendChild(el("span", "harness-io-label", "せばんぬの操作"));
      hBox.appendChild(el("p", null, step.humanAction));
      ioFlow.appendChild(hBox);

      const aBox = el("div", "harness-io-box harness-io-box--ai");
      aBox.appendChild(el("span", "harness-io-label", "AI ハーネスの仕事"));
      aBox.appendChild(el("p", null, step.aiAction));
      ioFlow.appendChild(aBox);

      const oBox = el("div", "harness-io-box harness-io-box--out");
      oBox.appendChild(el("span", "harness-io-label", "出てくるもの"));
      oBox.appendChild(el("p", null, step.output));
      ioFlow.appendChild(oBox);

      card.appendChild(ioFlow);

      // Skills list
      const skillsHead = el("div", "harness-skills-head", "この工程で組み合わせるスキル");
      card.appendChild(skillsHead);

      const skillList = el("ul", "harness-skill-list");
      (step.skills || []).forEach((sk) => {
        const li = el("li", "harness-skill-item");
        const topRow = el("div", "harness-skill-top");
        if (isSafeHttpUrl(sk.url)) {
          const link = makeExternalLink(sk.url, sk.name, "harness-skill-tag harness-skill-tag--link");
          topRow.appendChild(link);
        } else {
          topRow.appendChild(el("span", "harness-skill-tag", sk.name));
        }
        topRow.appendChild(el("span", "harness-skill-role", sk.role));
        li.appendChild(topRow);
        li.appendChild(el("p", "harness-skill-detail", sk.detail));
        skillList.appendChild(li);
      });
      card.appendChild(skillList);

      stepsWrap.appendChild(card);
    });
    host.appendChild(stepsWrap);

    // 4. Concrete Walkthrough Switcher (Real Shipped Cases)
    if (Array.isArray(data.walkthroughs) && data.walkthroughs.length > 0) {
      const walkBox = el("div", "sb-craft-box harness-panel");
      const wHead = el("div", "harness-panel-head");
      wHead.appendChild(el("span", "sb-pill sb-pill--orange", "具体例で追体験"));
      wHead.appendChild(el("h3", "harness-panel-title", "実際に 1 本作って公開するまでの流れ"));
      walkBox.appendChild(wHead);

      const tabBar = el("div", "filter-bar harness-case-tabs");
      tabBar.setAttribute("role", "tablist");
      tabBar.setAttribute("aria-label", "実例ケース切替");
      const bodyHost = el("div", "harness-case-body");

      let activeCaseId = data.walkthroughs[0].id;

      function renderWalkthrough() {
        tabBar.textContent = "";
        data.walkthroughs.forEach((wc) => {
          const active = wc.id === activeCaseId;
          const btn = el("button", "filter-btn" + (active ? " is-active" : ""), wc.tabLabel);
          btn.type = "button";
          btn.setAttribute("role", "tab");
          btn.setAttribute("aria-selected", active ? "true" : "false");
          btn.addEventListener("click", () => {
            activeCaseId = wc.id;
            renderWalkthrough();
          });
          tabBar.appendChild(btn);
        });

        const current = data.walkthroughs.find((wc) => wc.id === activeCaseId) || data.walkthroughs[0];
        bodyHost.textContent = "";
        bodyHost.appendChild(el("h4", "harness-case-title", current.title));
        if (current.subtitle) {
          bodyHost.appendChild(el("p", "harness-case-sub", current.subtitle));
        }

        const rail = el("ol", "harness-case-rail");
        (current.stages || []).forEach((st) => {
          const item = el("li", "harness-case-stage");
          const meta = el("div", "harness-case-meta");
          meta.appendChild(el("span", "harness-step-badge", st.stepRef));
          (st.skills || []).forEach((sk) => {
            meta.appendChild(el("span", "timeline-tool-pill", sk));
          });
          item.appendChild(meta);
          item.appendChild(el("h5", "harness-case-stage-title", st.heading));
          item.appendChild(el("p", "harness-case-stage-text", st.text));
          rail.appendChild(item);
        });
        bodyHost.appendChild(rail);

        if (current.cta && isSafeHttpUrl(current.cta.url)) {
          const foot = el("div", "work-actions");
          foot.appendChild(makeExternalLink(current.cta.url, current.cta.label, "btn btn--subtle"));
          bodyHost.appendChild(foot);
        }
      }

      renderWalkthrough();
      walkBox.appendChild(tabBar);
      walkBox.appendChild(bodyHost);
      host.appendChild(walkBox);
    }

    // 5. Safety Boundary (AI vs Human)
    if (data.boundary) {
      const bGrid = el("div", "harness-boundary-grid");

      const aiCard = el("div", "sb-soft-card harness-boundary-card harness-boundary-card--ai");
      aiCard.appendChild(el("span", "sb-pill sb-pill--leaf", "任せる領域"));
      aiCard.appendChild(el("h3", null, data.boundary.aiTitle));
      const aiUl = el("ul", "harness-boundary-list");
      (data.boundary.aiItems || []).forEach((txt) => aiUl.appendChild(el("li", null, txt)));
      aiCard.appendChild(aiUl);
      bGrid.appendChild(aiCard);

      const humanCard = el("div", "sb-craft-box harness-boundary-card harness-boundary-card--human");
      humanCard.appendChild(el("span", "sb-pill sb-pill--orange", "人間が握る停止線"));
      humanCard.appendChild(el("h3", null, data.boundary.humanTitle));
      const hUl = el("ul", "harness-boundary-list");
      (data.boundary.humanItems || []).forEach((txt) => hUl.appendChild(el("li", null, txt)));
      humanCard.appendChild(hUl);
      bGrid.appendChild(humanCard);

      host.appendChild(bGrid);
    }
  }

  async function loadJson(path) {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status} (${path})`);
    return res.json();
  }

  async function bootstrapCollections() {
    const targets = [
      { path: "./data/harness-cycle.json", init: initHarnessCycle, fallbackId: "harnessShowcase", expectObject: true },
      { path: "./data/ai-views.json", init: initAiViews, fallbackId: "aiViewsGrid" },
      { path: "./data/shifts.json", init: initShifts, fallbackId: "shiftsList" },
      { path: "./data/timeline.json", init: initTimeline, fallbackId: "timelineList" },
      { path: "./data/shelf.json", init: initShelf, fallbackId: "shelfGrid" },
    ];
    await Promise.all(
      targets.map(async (t) => {
        try {
          const data = await loadJson(t.path);
          if (t.expectObject) {
            t.init(data && typeof data === "object" ? data : null);
          } else {
            t.init(Array.isArray(data) ? data : []);
          }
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
