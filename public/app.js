(() => {
  // 1. Works category filter
  const filterBtns = Array.from(document.querySelectorAll(".filter-btn"));
  const workCards = Array.from(document.querySelectorAll(".work-card"));

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.filter || "all";
      filterBtns.forEach((b) => {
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

  // 2. Copy buttons (VPM URL & 88x31 HTML snippet)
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

  // 3. Auto-adjust banner snippet URL when hosted on real HTTPS domain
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
})();
