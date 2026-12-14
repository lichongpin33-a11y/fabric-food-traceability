(() => {
  "use strict";

  const app = document.querySelector("#app");
  const toastRoot = document.querySelector("#toast-root");
  const TOKEN_KEY = "foodtrace.accessToken";
  const VALID_PAGES = new Set(["overview", "batches", "products"]);

  const icons = {
    overview:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
    batches:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m4 7 8-4 8 4-8 4-8-4Z"/><path d="m4 7 8 4 8-4M4 12l8 4 8-4M4 17l8 4 8-4"/></svg>',
    logistics:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z"/><path d="M12 11v4"/></svg>',
    products:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 9h14l1 11H4L5 9Z"/><path d="M8 9a4 4 0 0 1 8 0"/></svg>',
    public:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3 4.5 6v5c0 4.8 3.1 8.4 7.5 10 4.4-1.6 7.5-5.2 7.5-10V6L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    logout:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    back:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    eye:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.4 4.3M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4-.8"/></svg>',
    scan:
      '<svg viewBox="0 0 64 64" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 23V10a2 2 0 0 1 2-2h13M41 8h13a2 2 0 0 1 2 2v13M56 41v13a2 2 0 0 1-2 2H41M23 56H10a2 2 0 0 1-2-2V41"/><path d="M20 25h24v14H20zM20 33h24"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"/></svg>',
  };

  const loginOrganizations = [
    { username: "supplier", title: "供应商", org: "内蒙古草原牧业" },
    { username: "processor", title: "加工中心", org: "高端食品加工中心" },
    { username: "logistics", title: "冷链物流", org: "全程冷链物流" },
    { username: "retailer", title: "精品零售", org: "精品食品旗舰店" },
  ];

  const roles = {
    supplier: {
      label: "供应商",
      stage: "生产端",
      relayIndex: 0,
      headline: "让每一份产地承诺，皆有迹可循。",
      summary: "建立可信批次档案，把产地、检验与安全边界写进不可篡改的账本。",
    },
    processor: {
      label: "加工中心",
      stage: "加工端",
      relayIndex: 1,
      headline: "从原料到臻品，每一步都清晰。",
      summary: "完成批次接收、加工记录和单品赋码，让产品拥有独立可信身份。",
    },
    logistics: {
      label: "冷链物流",
      stage: "物流端",
      relayIndex: 2,
      headline: "温度有记录，信任不中断。",
      summary: "将承运信息与冷链环境写入链上，形成贯穿运输全程的可验证证据。",
    },
    retailer: {
      label: "精品零售",
      stage: "零售端",
      relayIndex: 3,
      headline: "把完整故事，交到消费者手中。",
      summary: "确认到店、完成上架与销售，让每件商品都能被扫码验证。",
    },
  };

  const statuses = {
    CREATED: "原料已建档",
    AT_PROCESSOR: "加工厂已收货",
    PROCESSED: "加工已完成",
    IN_TRANSIT: "冷链运输中",
    AT_RETAILER: "门店已收货",
    ON_SALE: "精品在售",
    SOLD: "已售罄",
    AVAILABLE: "可售",
  };

  const stages = {
    CREATE_BATCH: "建立批次档案",
    RECEIVE_AT_PROCESSOR: "加工厂接收",
    RECEIVE: "加工厂接收",
    FINISH_PROCESSING: "完成精细加工",
    PROCESS: "完成精细加工",
    REGISTER_PRODUCT: "建立单品身份",
    START_SHIPMENT: "启程冷链运输",
    SHIP: "启程冷链运输",
    RECEIVE_AT_RETAILER: "门店确认收货",
    ARRIVE_RETAIL: "门店确认收货",
    PUT_ON_SALE: "进入销售环节",
    ON_SALE: "进入销售环节",
    SELL_PRODUCT: "完成商品销售",
    SALE: "完成商品销售",
    ALL_PRODUCTS_SOLD: "批次全部售罄",
    BATCH_SOLD: "批次全部售罄",
  };

  const unitLabels = {
    box: "盒",
    pack: "份",
    piece: "件",
    bag: "袋",
  };

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || "",
    account: null,
    batches: [],
    products: [],
    page: pageFromHash(),
    batchQuery: "",
    batchFilter: "all",
    productQuery: "",
    productFilter: "all",
    selectedLoginUser: "supplier",
    scanner: null,
  };

  function pageFromHash() {
    const candidate = window.location.hash.replace(/^#/, "").trim();
    return VALID_PAGES.has(candidate) ? candidate : "overview";
  }

  function setPage(nextPage, updateHash = true) {
    const resolved = VALID_PAGES.has(nextPage) ? nextPage : "overview";
    state.page = resolved;
    if (updateHash && window.location.hash !== `#${resolved}`) {
      window.history.pushState(null, "", `#${resolved}`);
    }
    renderCurrentPage();
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatUnit(unit) {
    const raw = String(unit ?? "").trim();
    return unitLabels[raw.toLowerCase()] || raw;
  }

  function formatTempHtml(value) {
    const num = Number(value);
    if (Number.isNaN(num)) return "—";
    return `<span class="temp-num">${num.toFixed(1)}<span class="temp-unit">°C</span></span>`;
  }

  function formatTempRangeHtml(min, max) {
    return `<span class="temp-num">${escapeHtml(min)}–${escapeHtml(max)}<span class="temp-unit">°C</span></span>`;
  }

  function formatDate(value, includeTime = true) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(value);
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(date);
  }

  function formatShortDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(value);
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  function shortHash(value, visible = 10) {
    if (!value) return "—";
    const text = String(value);
    return text.length <= visible * 2 + 3
      ? text
      : `${text.slice(0, visible)}…${text.slice(-visible)}`;
  }

  function compactProductId(productId) {
    const text = String(productId || "");
    if (text.length <= 24) return text;
    const parts = text.split("-");
    if (parts.length >= 2) {
      const tail = parts.slice(-2).join("-");
      return `${text.slice(0, 10)}…${tail}`;
    }
    return shortHash(text, 11);
  }

  function statusPill(status) {
    const key = String(status || "").toLowerCase();
    return `<span class="status-pill status-${escapeHtml(key)}">${escapeHtml(
      statuses[status] || status || "未知",
    )}</span>`;
  }

  function roleMeta() {
    return roles[state.account?.role] || roles.supplier;
  }

  function dayGreeting() {
    const hour = new Date().getHours();
    if (hour < 6) return "夜深了";
    if (hour < 11) return "上午好";
    if (hour < 14) return "中午好";
    if (hour < 18) return "下午好";
    return "晚上好";
  }

  function notify(message, type = "success") {
    const element = document.createElement("div");
    element.className = `toast ${type === "error" ? "error" : ""}`;
    element.textContent = message;
    toastRoot.append(element);
    window.setTimeout(() => element.remove(), 4000);
  }

  async function api(path, options = {}, requiresAuth = true) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (requiresAuth && state.token) {
      headers.set("Authorization", `Bearer ${state.token}`);
    }

    const response = await fetch(path, { ...options, headers });
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      if (response.status === 401 && requiresAuth) {
        clearSession();
      }
      const message =
        payload?.error?.message ||
        payload?.message ||
        `请求失败（HTTP ${response.status}）`;
      throw new Error(message);
    }
    return payload?.data ?? payload;
  }

  function clearSession() {
    state.token = "";
    state.account = null;
    state.batches = [];
    state.products = [];
    localStorage.removeItem(TOKEN_KEY);
  }

  async function sha256(value) {
    const data = new TextEncoder().encode(value);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hash))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function brandMarkup(light = false) {
    return `
      <a class="brand" href="${state.account ? "/" : "/login"}">
        <span class="brand-mark" aria-hidden="true">食</span>
        <span class="brand-copy">
          <strong>食链</strong>
          <span>${light ? "TRUSTED PROVENANCE" : "TRACE ATELIER"}</span>
        </span>
      </a>
    `;
  }

  function setDocumentTitle(title) {
    document.title = `${title} · 食链`;
  }

  function showLoading() {
    app.innerHTML = `
      <div class="loading-shell">
        <div class="loading-mark">正在验证链上身份</div>
      </div>
    `;
  }

  async function boot() {
    setDocumentTitle("高端食品可信溯源");
    stopScanner();
    const path = window.location.pathname;

    if (path.startsWith("/trace/")) {
      const token = decodeURIComponent(path.slice("/trace/".length));
      await renderPublicTrace(token);
      return;
    }

    if (path === "/verify") {
      renderAuth("verify");
      return;
    }

    if (state.token) {
      showLoading();
      try {
        state.account = await api("/api/auth/me");
        await loadWorkspaceData();
        state.page = pageFromHash();
        renderWorkspace();
        return;
      } catch {
        clearSession();
      }
    }
    renderAuth("login");
  }

  async function loadWorkspaceData() {
    [state.batches, state.products] = await Promise.all([
      api("/api/batches"),
      api("/api/products"),
    ]);
  }

  function renderAuth(activeTab = "login") {
    setDocumentTitle(activeTab === "verify" ? "验证食材" : "企业入口");
    app.innerHTML = `
      <main class="auth-shell">
        <section class="auth-visual">
          <div class="auth-brand">${brandMarkup(true)}</div>
          <div class="auth-message">
            <p class="eyebrow">Fabric-powered provenance</p>
            <h1>珍贵风味的背后，<br />是一整条<em>可信链路</em>。</h1>
            <p>从牧场、加工与冷链，到进入餐桌之前，每一笔关键记录都由多方共同背书，让品质承诺成为可验证的事实。</p>
          </div>
          <div class="auth-proof">
            <span>四组织共同治理</span>
            <span>3 / 4 背书确认</span>
            <span>全链路不可篡改</span>
          </div>
        </section>
        <section class="auth-panel">
          <div class="auth-card">
            <div class="auth-card-header">
              <p class="eyebrow">Trusted food network</p>
              <h2 id="auth-heading">${activeTab === "verify" ? "验证一份食材" : "进入企业工作台"}</h2>
              <p id="auth-subtitle">${activeTab === "verify" ? "扫描包装二维码，查看它真实走过的每一步。" : "选择供应链参与方身份，记录并管理可信环节。"}</p>
            </div>
            <div class="auth-tabs" role="tablist" aria-label="功能选择">
              <button class="auth-tab ${activeTab === "login" ? "active" : ""}" data-auth-tab="login" type="button">企业登录</button>
              <button class="auth-tab ${activeTab === "verify" ? "active" : ""}" data-auth-tab="verify" type="button">消费者验证</button>
            </div>

            <div id="login-panel" ${activeTab === "verify" ? "hidden" : ""}>
              <form id="login-form" class="form-stack">
                <div class="field">
                  <span class="field-label">选择参与组织</span>
                  <input id="username" name="username" type="hidden" value="${escapeHtml(state.selectedLoginUser)}" />
                  <div class="role-grid" role="radiogroup" aria-label="选择企业身份">
                    ${loginOrganizations
                      .map(
                        (item) => `
                        <button
                          class="role-tile ${item.username === state.selectedLoginUser ? "active" : ""}"
                          data-role-pick="${item.username}"
                          type="button"
                          role="radio"
                          aria-checked="${item.username === state.selectedLoginUser ? "true" : "false"}"
                        >
                          <div class="role-tile-top">
                            <strong>${escapeHtml(item.title)}</strong>
                            <i class="role-dot" aria-hidden="true"></i>
                          </div>
                          <span>${escapeHtml(item.org)}</span>
                        </button>
                      `,
                      )
                      .join("")}
                  </div>
                </div>
                <div class="field">
                  <label for="password">访问密码</label>
                  <div class="input-wrap">
                    <input id="password" name="password" class="text-input" type="password" value="FoodTrace@2026" autocomplete="current-password" required />
                    <button class="input-toggle" id="toggle-password" type="button" aria-label="显示密码" title="显示或隐藏密码">${icons.eye}</button>
                  </div>
                </div>
                <p id="login-error" class="auth-error" role="alert"></p>
                <button class="btn btn-primary form-submit" type="submit">进入可信工作台 ${icons.arrow}</button>
                <p class="form-hint">演示环境已预置四方身份口令，点击组织卡片即可切换。</p>
              </form>
            </div>

            <div id="verify-panel" ${activeTab === "login" ? "hidden" : ""}>
              <div class="scan-frame" id="scan-frame">
                <div class="scan-corners" aria-hidden="true"></div>
                <div class="scan-empty" id="scan-empty">
                  ${icons.scan}
                  <span>将商品包装上的二维码置于取景框内</span>
                  <button class="btn btn-gold btn-small" data-action="start-scan" type="button">开启相机扫描</button>
                </div>
              </div>
              <p class="form-hint" id="scan-hint" style="margin: 10px 0 20px">也可直接粘贴二维码中的溯源令牌或完整链接。</p>
              <div class="divider-label">OR ENTER TOKEN</div>
              <form id="verify-form" class="form-stack" style="margin-top: 16px">
                <div class="field">
                  <label for="trace-token">溯源令牌 / 溯源链接</label>
                  <input id="trace-token" name="traceToken" class="text-input" placeholder="粘贴二维码中的令牌或链接" required />
                </div>
                <p id="verify-error" class="auth-error" role="alert"></p>
                <button class="btn btn-primary form-submit" type="submit">验证完整流转记录 ${icons.arrow}</button>
              </form>
            </div>
          </div>
        </section>
      </main>
    `;
    bindAuthEvents();
  }

  function activateAuthTab(tab) {
    if (tab !== "verify") stopScanner();
    document.querySelectorAll("[data-auth-tab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.authTab === tab);
    });
    document.querySelector("#login-panel").hidden = tab !== "login";
    document.querySelector("#verify-panel").hidden = tab !== "verify";
    const heading = document.querySelector("#auth-heading");
    const subtitle = document.querySelector("#auth-subtitle");
    if (heading) {
      heading.textContent =
        tab === "verify" ? "验证一份食材" : "进入企业工作台";
    }
    if (subtitle) {
      subtitle.textContent =
        tab === "verify"
          ? "扫描包装二维码，查看它真实走过的每一步。"
          : "选择供应链参与方身份，记录并管理可信环节。";
    }
  }

  function bindAuthEvents() {
    document.querySelectorAll("[data-auth-tab]").forEach((button) => {
      button.addEventListener("click", () => activateAuthTab(button.dataset.authTab));
    });

    document.querySelectorAll("[data-role-pick]").forEach((tile) => {
      tile.addEventListener("click", () => {
        const picked = tile.dataset.rolePick;
        state.selectedLoginUser = picked;
        const usernameInput = document.querySelector("#username");
        if (usernameInput) usernameInput.value = picked;
        document.querySelectorAll("[data-role-pick]").forEach((item) => {
          const isSelected = item.dataset.rolePick === picked;
          item.classList.toggle("active", isSelected);
          item.setAttribute("aria-checked", isSelected ? "true" : "false");
        });
      });
    });

    document.querySelector("#toggle-password")?.addEventListener("click", (event) => {
      const btn = event.currentTarget;
      const input = document.querySelector("#password");
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = show ? icons.eyeOff : icons.eye;
      btn.setAttribute("aria-label", show ? "隐藏密码" : "显示密码");
    });

    document.querySelector("#login-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button[type="submit"]');
      const error = document.querySelector("#login-error");
      error.textContent = "";
      button.disabled = true;
      button.textContent = "正在验证身份…";
      try {
        const fields = new FormData(form);
        const result = await api(
          "/api/auth/login",
          {
            method: "POST",
            body: JSON.stringify({
              username: fields.get("username"),
              password: fields.get("password"),
            }),
          },
          false,
        );
        state.token = result.token;
        state.account = result.account;
        localStorage.setItem(TOKEN_KEY, state.token);
        await loadWorkspaceData();
        window.history.replaceState(null, "", "/#overview");
        state.page = "overview";
        renderWorkspace();
      } catch (failure) {
        error.textContent = failure.message;
        button.disabled = false;
        button.innerHTML = `进入可信工作台 ${icons.arrow}`;
      }
    });

    document.querySelector("#verify-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const input = document.querySelector("#trace-token").value.trim();
      const token = extractTraceToken(input);
      if (!token) {
        document.querySelector("#verify-error").textContent =
          "请输入有效的溯源令牌或完整链接";
        return;
      }
      navigateToTrace(token);
    });
  }

  function extractTraceToken(input) {
    if (!input) return "";
    try {
      const url = new URL(input, window.location.origin);
      const marker = "/trace/";
      const index = url.pathname.indexOf(marker);
      if (index >= 0) {
        return decodeURIComponent(url.pathname.slice(index + marker.length));
      }
    } catch {
      // Bare token handled below.
    }
    return input.replace(/^.*\/trace\//, "").trim();
  }

  function navigateToTrace(token) {
    stopScanner();
    window.history.pushState({}, "", `/trace/${encodeURIComponent(token)}`);
    renderPublicTrace(token);
  }

  async function startScanner() {
    const scanFrame = document.querySelector("#scan-frame");
    const scanEmpty = document.querySelector("#scan-empty");
    const hint = document.querySelector("#scan-hint");
    if (!navigator.mediaDevices?.getUserMedia) {
      hint.textContent = "当前浏览器不支持相机访问，请手动粘贴溯源令牌。";
      return;
    }
    if (!("BarcodeDetector" in window)) {
      hint.textContent =
        "当前浏览器不支持二维码识别，请使用最新版 Chrome / Edge，或手动粘贴链接。";
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      const video = document.createElement("video");
      video.setAttribute("playsinline", "true");
      video.muted = true;
      scanFrame.classList.add("scanning");
      scanEmpty.hidden = true;
      scanFrame.prepend(video);

      const stopBtn = document.createElement("button");
      stopBtn.type = "button";
      stopBtn.className = "btn btn-ghost btn-small scan-stop-btn";
      stopBtn.dataset.action = "stop-scan";
      stopBtn.textContent = "停止扫描";
      scanFrame.append(stopBtn);

      video.srcObject = stream;
      await video.play();
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const interval = window.setInterval(async () => {
        if (video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0) {
            const token = extractTraceToken(codes[0].rawValue);
            if (token) {
              stopScanner();
              navigateToTrace(token);
            }
          }
        } catch {
          // Transient detection errors can occur between video frames.
        }
      }, 500);
      state.scanner = { stream, interval, video, stopBtn };
      hint.textContent = "正在识别，请保持二维码清晰完整。";
    } catch {
      hint.textContent = "无法访问相机，请检查浏览器权限或手动输入溯源令牌。";
    }
  }

  function stopScanner() {
    if (!state.scanner) return;
    window.clearInterval(state.scanner.interval);
    state.scanner.stream.getTracks().forEach((track) => track.stop());
    state.scanner.video.remove();
    state.scanner.stopBtn?.remove();
    document.querySelector("#scan-frame")?.classList.remove("scanning");
    const scanEmpty = document.querySelector("#scan-empty");
    if (scanEmpty) scanEmpty.hidden = false;
    state.scanner = null;
  }

  function renderWorkspace() {
    setDocumentTitle("可信工作台");
    const meta = roleMeta();
    app.innerHTML = `
      <div class="workspace">
        <aside class="sidebar">
          ${brandMarkup(true)}
          <nav class="sidebar-nav" aria-label="工作台导航">
            <span class="nav-label">Workspace</span>
            <button class="nav-item" data-page="overview">${icons.overview}<span>经营概览</span></button>
            <button class="nav-item" data-page="batches">${icons.batches}<span>批次管理</span></button>
            <button class="nav-item" data-page="products">${icons.products}<span>单品档案</span></button>
            <a class="nav-item" href="/verify" target="_blank" rel="noopener">${icons.public}<span>溯源前台</span></a>
          </nav>
          <div class="sidebar-foot">
            <div class="consensus-mini">
              <span>NETWORK STATUS</span>
              <strong>3 / 4 共识确认</strong>
            </div>
            <div class="user-card">
              <div class="user-avatar">${escapeHtml(meta.label.slice(0, 1))}</div>
              <div class="user-copy">
                <strong>${escapeHtml(state.account.displayName)}</strong>
                <span>${escapeHtml(state.account.mspId)}</span>
              </div>
              <button class="logout-button" data-action="logout" title="退出登录" aria-label="退出登录">${icons.logout}</button>
            </div>
          </div>
        </aside>
        <main class="main-shell">
          <header class="topbar">
            <div class="mobile-brand">${brandMarkup()}</div>
            <div class="topbar-meta"><span><i class="live-dot"></i>Fabric 网络运行正常 · ${escapeHtml(meta.label)}</span></div>
            <div class="topbar-actions">
              <a class="btn btn-ghost btn-small topbar-consumer-link" href="/verify" target="_blank" rel="noopener">${icons.public}<span>消费者溯源</span></a>
              <button class="btn btn-primary btn-small" data-action="context-action"><span>${contextActionLabel()}</span> ${icons.arrow}</button>
              <button class="icon-button mobile-logout" data-action="logout" title="退出登录" aria-label="退出登录">${icons.logout}</button>
            </div>
          </header>
          <div class="content" id="workspace-content"></div>
        </main>
      </div>
    `;
    setActiveNavigation();
    renderCurrentPage();
  }

  function setActiveNavigation() {
    document.querySelectorAll("[data-page]").forEach((item) => {
      item.classList.toggle("active", item.dataset.page === state.page);
    });
  }

  function contextActionLabel() {
    if (state.account.role === "supplier") return "新建批次";
    if (state.account.role === "processor") return "处理批次";
    if (state.account.role === "logistics") return "安排运输";
    return "门店作业";
  }

  function renderCurrentPage() {
    if (state.page === "batches") {
      renderBatchesPage();
    } else if (state.page === "products") {
      renderProductsPage();
    } else {
      renderOverviewPage();
    }
    setActiveNavigation();
  }

  function pageHeader(title, subtitle, actions = "") {
    return `
      <div class="page-head">
        <div>
          <p class="eyebrow">${escapeHtml(roleMeta().stage)}</p>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(subtitle)}</p>
        </div>
        ${actions ? `<div class="hero-actions" style="margin-top:0">${actions}</div>` : ""}
      </div>
    `;
  }

  function chainRelayHtml(activeIndex) {
    const steps = ["生产建档", "精细加工", "冷链物流", "精品零售"];
    return `
      <div class="chain-relay" aria-label="四组织链上接力">
        ${steps
          .map(
            (name, idx) =>
              `<div class="relay-step ${idx === activeIndex ? "current" : ""}">${escapeHtml(name)}</div>`,
          )
          .join("")}
      </div>
    `;
  }

  function renderColdChainChartSvg(events, minSafe, maxSafe) {
    if (!events.length) return "";
    const width = 420;
    const height = 104;
    const padX = 16;
    const padY = 16;
    const temps = events.map((e) => Number(e.temperatureC));
    const minVal = Math.min(minSafe - 1.5, ...temps);
    const maxVal = Math.max(maxSafe + 1.5, ...temps);
    const span = Math.max(2, maxVal - minVal);
    const toY = (val) =>
      padY + ((maxVal - val) / span) * (height - padY * 2);

    const safeTop = toY(maxSafe);
    const safeBottom = toY(minSafe);
    const safeHeight = Math.max(4, safeBottom - safeTop);

    const points = events.map((event, index) => {
      const x =
        events.length === 1
          ? width / 2
          : padX + (index / (events.length - 1)) * (width - padX * 2);
      const y = toY(Number(event.temperatureC));
      const warn =
        Number(event.temperatureC) < minSafe ||
        Number(event.temperatureC) > maxSafe;
      return { x, y, warn, temp: Number(event.temperatureC) };
    });

    const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

    return `
      <svg class="cold-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="冷链温度趋势与安全区间图">
        <rect x="${padX}" y="${safeTop.toFixed(1)}" width="${width - padX * 2}" height="${safeHeight.toFixed(1)}" rx="4" fill="rgba(40, 98, 70, 0.1)" />
        <line x1="${padX}" y1="${safeTop.toFixed(1)}" x2="${width - padX}" y2="${safeTop.toFixed(1)}" stroke="rgba(40, 98, 70, 0.35)" stroke-dasharray="3 3" stroke-width="1" />
        <line x1="${padX}" y1="${safeBottom.toFixed(1)}" x2="${width - padX}" y2="${safeBottom.toFixed(1)}" stroke="rgba(40, 98, 70, 0.35)" stroke-dasharray="3 3" stroke-width="1" />
        ${
          points.length > 1
            ? `<polyline fill="none" stroke="#15382c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />`
            : ""
        }
        ${points
          .map(
            (p) => `
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${p.warn ? "#a34939" : "#a98147"}" stroke="#fcfaf5" stroke-width="1.5" />
          `,
          )
          .join("")}
      </svg>
    `;
  }

  function renderOverviewPage() {
    const meta = roleMeta();
    const activeBatches = state.batches.filter(
      (batch) => batch.currentStatus !== "SOLD",
    ).length;
    const transit = state.batches.filter(
      (batch) => batch.currentStatus === "IN_TRANSIT",
    ).length;
    const available = state.products.filter(
      (product) => product.status === "AVAILABLE",
    ).length;
    const sold = state.products.filter((product) => product.status === "SOLD").length;
    const workflow = nextWorkflow();
    const latestBatch = state.batches[0];

    document.querySelector("#workspace-content").innerHTML = `
      ${pageHeader(
        `${dayGreeting()}，${meta.label}`,
        "今天也从一次可信记录开始。",
      )}
      <section class="hero-panel">
        <div class="hero-grid">
          <div>
            <p class="eyebrow">One ledger · Shared truth</p>
            <h2>${escapeHtml(meta.headline)}</h2>
            <p>${escapeHtml(meta.summary)}</p>
            <div class="hero-actions">
              ${
                workflow
                  ? `<button class="btn btn-primary" data-action="${workflow.action}" ${workflow.batchId ? `data-batch="${escapeHtml(workflow.batchId)}"` : ""}>${escapeHtml(workflow.label)} ${icons.arrow}</button>`
                  : ""
              }
              <button class="btn btn-ghost" data-page-link="batches">查看全部批次</button>
            </div>
          </div>
          <div class="hero-aside">
            <span class="hero-aside-label">CURRENT NETWORK</span>
            <div class="hero-aside-value">4 Organizations</div>
            ${chainRelayHtml(meta.relayIndex)}
          </div>
        </div>
      </section>

      <section class="kpi-grid" aria-label="经营指标">
        <article class="kpi-card">
          <div class="kpi-top"><span>进行中批次</span><span class="kpi-icon">${icons.batches}</span></div>
          <div class="kpi-value">${activeBatches}</div>
          <div class="kpi-note">尚未完成销售闭环</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-top"><span>冷链运输中</span><span class="kpi-icon">${icons.logistics}</span></div>
          <div class="kpi-value">${transit}</div>
          <div class="kpi-note">环境数据持续留痕</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-top"><span>可售单品</span><span class="kpi-icon">${icons.products}</span></div>
          <div class="kpi-value">${available}</div>
          <div class="kpi-note">每件均有独立二维码</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-top"><span>已完成销售</span><span class="kpi-icon">${icons.shield}</span></div>
          <div class="kpi-value">${sold}</div>
          <div class="kpi-note">链上流转记录完整</div>
        </article>
      </section>

      <section class="dashboard-grid">
        <article class="panel">
          <div class="panel-head">
            <div class="panel-title"><h3>最近批次</h3><p>按最后更新时间排序</p></div>
            <button class="btn btn-ghost btn-small" data-page-link="batches">全部批次</button>
          </div>
          <div class="panel-body flush">
            ${batchTable(state.batches.slice(0, 5), true)}
          </div>
        </article>
        <div class="dashboard-side">
          <article class="panel">
            <div class="panel-head">
              <div class="panel-title"><h3>待办指引</h3><p>当前角色优先级建议</p></div>
            </div>
            <div class="panel-body">
              ${
                state.account.role === "supplier" && latestBatch
                  ? `<div class="workflow-card">
                      <span class="workflow-step">LATEST HANDOFF</span>
                      <h4>${escapeHtml(latestBatch.productName)}</h4>
                      <p>最近批次当前处于「${escapeHtml(statuses[latestBatch.currentStatus] || latestBatch.currentStatus)}」，可随时核查多方背书时间线。</p>
                      <button class="btn btn-ghost btn-small" data-action="view-batch" data-batch="${escapeHtml(latestBatch.batchId)}">查看链上履历</button>
                    </div>`
                  : workflow
                    ? `<div class="workflow-card">
                        <span class="workflow-step">NEXT ACTION</span>
                        <h4>${escapeHtml(workflow.title)}</h4>
                        <p>${escapeHtml(workflow.description)}</p>
                        <button class="btn btn-primary btn-small" data-action="${workflow.action}" ${workflow.batchId ? `data-batch="${escapeHtml(workflow.batchId)}"` : ""}>${escapeHtml(workflow.label)}</button>
                      </div>`
                    : `<div class="workflow-empty">当前没有需要本组织立即处理的批次。所有记录均已同步至链上。</div>`
              }
            </div>
          </article>
          <article class="panel">
            <div class="panel-head">
              <div class="panel-title"><h3>冷链观察</h3><p>最近批次的温湿度留痕</p></div>
            </div>
            <div class="panel-body" id="cold-chain-body">
              <div class="workflow-empty">正在读取物流记录…</div>
            </div>
          </article>
        </div>
      </section>
    `;
    hydrateColdChain();
  }

  function nextWorkflow() {
    if (state.account.role === "supplier") {
      return {
        action: "create-batch",
        label: "新建食品批次",
        title: "建立一份新的食品档案",
        description: "录入产地、检验指纹和安全温度范围，开启全程可信流转。",
      };
    }

    for (const batch of state.batches) {
      const action = actionForBatch(batch);
      if (action) {
        return {
          ...action,
          batchId: batch.batchId,
          title: `${action.label} · ${batch.productName}`,
          description: `批次 ${batch.batchId} 当前为「${statuses[batch.currentStatus] || batch.currentStatus}」。`,
        };
      }
    }
    return null;
  }

  async function hydrateColdChain() {
    const target = document.querySelector("#cold-chain-body");
    if (!target) return;
    const candidate =
      state.batches.find((batch) => batch.currentStatus === "IN_TRANSIT") ||
      state.batches.find((batch) => batch.currentStatus !== "CREATED") ||
      state.batches[0];
    if (!candidate) {
      target.innerHTML = '<div class="workflow-empty">暂无冷链环境记录。</div>';
      return;
    }
    try {
      const events = await api(`/api/batches/${encodeURIComponent(candidate.batchId)}/timeline`);
      const loggedChronological = events.filter((event) => event.environmentLogged);
      const recent = loggedChronological.slice(-4).reverse();
      if (!recent.length) {
        target.innerHTML = '<div class="workflow-empty">该批次尚未采集环境数据。</div>';
        return;
      }
      target.innerHTML = `
        <div class="cold-chart-wrap">
          <div class="cold-chart-head">
            <span>安全区间</span>
            <strong>${formatTempRangeHtml(candidate.minSafeTempC, candidate.maxSafeTempC)}</strong>
          </div>
          ${renderColdChainChartSvg(loggedChronological, candidate.minSafeTempC, candidate.maxSafeTempC)}
        </div>
        <div class="cold-chain-list">
          ${recent
            .map((event) => {
              const value = Number(event.temperatureC);
              const width = Math.max(8, Math.min(100, ((value + 5) / 15) * 100));
              const warning =
                value < candidate.minSafeTempC || value > candidate.maxSafeTempC;
              return `
                <div class="cold-chain-item" title="${escapeHtml(event.location)}">
                  <span class="num">${escapeHtml(formatShortDate(event.occurredAt))}</span>
                  <div>
                    <strong>${escapeHtml(event.location || stageLabel(event.stage))}</strong>
                    <div class="temp-bar ${warning ? "warning" : ""}"><i style="width:${width}%"></i></div>
                  </div>
                  <div class="cold-chain-temp ${warning ? "warning" : ""}">${formatTempHtml(value)}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      `;
    } catch {
      target.innerHTML = '<div class="workflow-empty">物流记录暂时不可读取。</div>';
    }
  }

  function renderBatchesPage() {
    const filtered = filteredBatches();
    document.querySelector("#workspace-content").innerHTML = `
      ${pageHeader(
        "批次管理",
        "查看每个食品批次在链上的实时状态与流转进度。",
        state.account.role === "supplier"
          ? `<button class="btn btn-primary" data-action="create-batch">新建食品批次 ${icons.arrow}</button>`
          : "",
      )}
      <section class="panel">
        <div class="table-toolbar">
          <div class="toolbar-left">
            <div class="search-box">${icons.search}<input id="batch-search" class="text-input" placeholder="搜索批次、产品或产地" value="${escapeHtml(state.batchQuery)}" /></div>
            <div class="filter-pills" role="group" aria-label="批次状态筛选">
              <button class="filter-pill ${state.batchFilter === "all" ? "active" : ""}" data-batch-filter="all" type="button">全部</button>
              <button class="filter-pill ${state.batchFilter === "active" ? "active" : ""}" data-batch-filter="active" type="button">流转中</button>
              <button class="filter-pill ${state.batchFilter === "sold" ? "active" : ""}" data-batch-filter="sold" type="button">已售罄</button>
            </div>
          </div>
          <span class="form-hint" id="batch-count-label">显示 ${filtered.length} / 共 ${state.batches.length} 个批次</span>
        </div>
        <div class="table-scroll" id="batch-table-wrap">${batchTable(filtered, false)}</div>
      </section>
    `;
    document.querySelector("#batch-search")?.addEventListener("input", (event) => {
      state.batchQuery = event.target.value;
      updateBatchTableView();
    });
    document.querySelectorAll("[data-batch-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.batchFilter = btn.dataset.batchFilter;
        document.querySelectorAll("[data-batch-filter]").forEach((el) => {
          el.classList.toggle("active", el.dataset.batchFilter === state.batchFilter);
        });
        updateBatchTableView();
      });
    });
  }

  function updateBatchTableView() {
    const filtered = filteredBatches();
    const wrap = document.querySelector("#batch-table-wrap");
    const label = document.querySelector("#batch-count-label");
    if (wrap) wrap.innerHTML = batchTable(filtered, false);
    if (label) label.textContent = `显示 ${filtered.length} / 共 ${state.batches.length} 个批次`;
  }

  function filteredBatches() {
    const query = state.batchQuery.trim().toLowerCase();
    return state.batches.filter((batch) => {
      if (state.batchFilter === "active" && batch.currentStatus === "SOLD") return false;
      if (state.batchFilter === "sold" && batch.currentStatus !== "SOLD") return false;
      if (!query) return true;
      return [batch.batchId, batch.productName, batch.variety, batch.origin]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }

  function batchTable(batches, compact) {
    if (!batches.length) {
      return `<div class="empty-state"><div><strong>暂无匹配批次</strong><span>调整筛选条件或建立新的食品批次后，它将出现在这里。</span></div></div>`;
    }
    return `
      <table class="data-table">
        <thead><tr>
          <th>产品 / 批次</th>
          <th>产地</th>
          <th>数量</th>
          <th>当前状态</th>
          ${compact ? "" : "<th>更新时间</th>"}
          <th>操作</th>
        </tr></thead>
        <tbody>
          ${batches
            .map((batch) => {
              const action = actionForBatch(batch);
              return `
                <tr>
                  <td class="primary-cell">
                    <strong>${escapeHtml(batch.productName)} <small>· ${escapeHtml(batch.variety)}</small></strong>
                    <span class="mono">${escapeHtml(batch.batchId)}</span>
                  </td>
                  <td>${escapeHtml(batch.origin)}</td>
                  <td class="num">${escapeHtml(batch.soldItemCount)} / ${escapeHtml(batch.quantity)} ${escapeHtml(formatUnit(batch.unit))}</td>
                  <td>${statusPill(batch.currentStatus)}</td>
                  ${compact ? "" : `<td class="num">${escapeHtml(formatShortDate(batch.updatedAt))}</td>`}
                  <td>
                    <div class="table-actions">
                      ${action ? `<button class="btn btn-primary btn-small" data-action="${action.action}" data-batch="${escapeHtml(batch.batchId)}">${escapeHtml(action.label)}</button>` : ""}
                      <button class="btn btn-ghost btn-small" data-action="view-batch" data-batch="${escapeHtml(batch.batchId)}">详情</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;
  }

  function actionForBatch(batch) {
    const role = state.account.role;
    if (role === "processor") {
      if (batch.currentStatus === "CREATED") return { action: "receive-processor", label: "接收批次" };
      if (batch.currentStatus === "AT_PROCESSOR") return { action: "finish-processing", label: "完成加工" };
      if (batch.currentStatus === "PROCESSED") return { action: "create-products", label: "生成单品" };
    }
    if (role === "logistics" && batch.currentStatus === "PROCESSED") {
      return { action: "ship", label: "冷链发运" };
    }
    if (role === "retailer") {
      if (batch.currentStatus === "IN_TRANSIT") return { action: "receive-retailer", label: "门店收货" };
      if (batch.currentStatus === "AT_RETAILER") return { action: "on-sale", label: "确认上架" };
    }
    return null;
  }

  function filteredProducts() {
    const query = state.productQuery.trim().toLowerCase();
    return state.products.filter((product) => {
      if (state.productFilter === "available" && product.status !== "AVAILABLE") return false;
      if (state.productFilter === "sold" && product.status !== "SOLD") return false;
      if (!query) return true;
      const batch = state.batches.find((item) => item.batchId === product.batchId);
      return [product.productId, product.batchId, product.status, batch?.productName]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }

  function renderProductsPage() {
    const products = filteredProducts();
    document.querySelector("#workspace-content").innerHTML = `
      ${pageHeader(
        "单品档案",
        "每个单品拥有独立身份、二维码与可追溯的完整履历。",
        state.account.role === "processor"
          ? `<button class="btn btn-ghost" data-page-link="batches">前往待处理批次 ${icons.arrow}</button>`
          : "",
      )}
      <section class="panel">
        <div class="table-toolbar">
          <div class="toolbar-left">
            <div class="search-box">${icons.search}<input id="product-search" class="text-input" placeholder="搜索单品、批次或品名" value="${escapeHtml(state.productQuery)}" /></div>
            <div class="filter-pills" role="group" aria-label="单品状态筛选">
              <button class="filter-pill ${state.productFilter === "all" ? "active" : ""}" data-product-filter="all" type="button">全部</button>
              <button class="filter-pill ${state.productFilter === "available" ? "active" : ""}" data-product-filter="available" type="button">可售</button>
              <button class="filter-pill ${state.productFilter === "sold" ? "active" : ""}" data-product-filter="sold" type="button">已售出</button>
            </div>
          </div>
          <span class="form-hint" id="product-count-label">显示 ${products.length} / 共 ${state.products.length} 件单品</span>
        </div>
        <div class="table-scroll" id="product-table-wrap">${productTable(products)}</div>
      </section>
    `;
    document.querySelector("#product-search")?.addEventListener("input", (event) => {
      state.productQuery = event.target.value;
      updateProductTableView();
    });
    document.querySelectorAll("[data-product-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.productFilter = btn.dataset.productFilter;
        document.querySelectorAll("[data-product-filter]").forEach((el) => {
          el.classList.toggle("active", el.dataset.productFilter === state.productFilter);
        });
        updateProductTableView();
      });
    });
  }

  function updateProductTableView() {
    const filtered = filteredProducts();
    const wrap = document.querySelector("#product-table-wrap");
    const label = document.querySelector("#product-count-label");
    if (wrap) wrap.innerHTML = productTable(filtered);
    if (label) label.textContent = `显示 ${filtered.length} / 共 ${state.products.length} 件单品`;
  }

  function productTable(products, inBatchModal = false) {
    if (!products.length) {
      return `<div class="empty-state"><div><strong>暂无匹配单品</strong><span>加工完成后可为批次生成独立溯源单品。</span></div></div>`;
    }
    return `
      <table class="data-table">
        <thead><tr><th>单品身份</th><th>所属批次</th><th>产品</th><th>状态</th><th>创建时间</th><th>操作</th></tr></thead>
        <tbody>
          ${products
            .map((product) => {
              const batch = state.batches.find((item) => item.batchId === product.batchId);
              const canSell =
                state.account.role === "retailer" &&
                product.status === "AVAILABLE" &&
                batch?.currentStatus === "ON_SALE";
              return `
                <tr>
                  <td class="primary-cell"><strong class="mono">${escapeHtml(product.productId)}</strong><span class="mono">${escapeHtml(shortHash(product.traceToken, 12))}</span></td>
                  <td class="mono">${escapeHtml(shortHash(product.batchId, 9))}</td>
                  <td>${escapeHtml(batch?.productName || "—")}</td>
                  <td>${statusPill(product.status)}</td>
                  <td class="num">${escapeHtml(formatShortDate(product.createdAt))}</td>
                  <td>
                    <div class="table-actions">
                      ${inBatchModal ? "" : `<button class="btn btn-ghost btn-small" data-action="view-batch" data-batch="${escapeHtml(product.batchId)}">履历</button>`}
                      <button class="btn btn-gold btn-small" data-action="show-qr" data-product="${escapeHtml(product.productId)}" ${inBatchModal ? `data-return-batch="${escapeHtml(product.batchId)}"` : ""}>二维码</button>
                      ${canSell ? `<button class="btn btn-primary btn-small" data-action="sell-product" data-product="${escapeHtml(product.productId)}">售出</button>` : ""}
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;
  }

  function showModal({ title, subtitle = "", content, wide = false, headExtra = "", onMount }) {
    document.querySelector("dialog.modal")?.remove();
    const dialog = document.createElement("dialog");
    dialog.className = `modal ${wide ? "wide" : ""}`;
    dialog.innerHTML = `
      <div class="modal-shell">
        <div class="modal-head">
          <div><h2>${escapeHtml(title)}</h2>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ""}</div>
          <div class="modal-head-actions">
            ${headExtra}
            <button class="icon-button modal-close" data-action="close-modal" aria-label="关闭">${icons.close}</button>
          </div>
        </div>
        <div class="modal-body">${content}</div>
      </div>
    `;
    document.body.append(dialog);
    dialog.addEventListener("cancel", () => dialog.remove());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.remove();
      }
    });
    dialog.showModal();
    onMount?.(dialog);
    return dialog;
  }

  function field({ label, name, type = "text", value = "", placeholder = "", required = true, min, max, step, span = false }) {
    return `
      <div class="field ${span ? "field-span-2" : ""}">
        <label for="field-${name}">${escapeHtml(label)}</label>
        <input id="field-${name}" class="text-input" name="${name}" type="${type}" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}" ${required ? "required" : ""} ${min !== undefined ? `min="${min}"` : ""} ${max !== undefined ? `max="${max}"` : ""} ${step !== undefined ? `step="${step}"` : ""} />
      </div>
    `;
  }

  function textAreaField({ label, name, value = "", placeholder = "", required = true }) {
    return `
      <div class="field field-span-2">
        <label for="field-${name}">${escapeHtml(label)}</label>
        <textarea id="field-${name}" class="text-input" name="${name}" placeholder="${escapeHtml(placeholder)}" ${required ? "required" : ""}>${escapeHtml(value)}</textarea>
      </div>
    `;
  }

  async function openActionForm(action, batchId) {
    const batch = state.batches.find((item) => item.batchId === batchId);
    const today = new Date().toISOString().slice(0, 10);
    let title = "";
    let subtitle = "";
    let fields = "";
    let submitLabel = "提交链上记录";
    let demoPreset = null;

    if (action === "create-batch") {
      const demoHash = await sha256(crypto.randomUUID());
      title = "建立食品批次";
      subtitle = "批次创建后将生成供应商链上签名与首个事件哈希。";
      demoPreset = {
        productName: "高端和牛",
        variety: "A5西冷",
        origin: "内蒙古锡林郭勒",
        productionDate: today,
        quantity: "2",
        unit: "盒",
        minSafeTempC: "-2",
        maxSafeTempC: "4",
        certificateHash: demoHash,
      };
      fields = `
        <div class="form-toolbar-inline">
          <span>录入真实批次信息，或快速载入标准示范样本</span>
          <button class="btn btn-ghost btn-small" type="button" data-action="fill-demo">填入和牛示例</button>
        </div>
        <div class="form-grid">
          ${field({ label: "产品名称", name: "productName", placeholder: "例如：高端和牛" })}
          ${field({ label: "品种 / 规格", name: "variety", placeholder: "例如：A5西冷" })}
          ${field({ label: "产地", name: "origin", placeholder: "例如：内蒙古锡林郭勒", span: true })}
          ${field({ label: "生产日期", name: "productionDate", type: "date", value: today })}
          ${field({ label: "数量", name: "quantity", type: "number", placeholder: "例如：2", min: 1, max: 1000000, step: 1 })}
          ${field({ label: "计量单位", name: "unit", placeholder: "例如：盒 / kg" })}
          ${field({ label: "最低安全温度（°C）", name: "minSafeTempC", type: "number", value: "-2", min: -30, max: 50, step: 0.1 })}
          ${field({ label: "最高安全温度（°C）", name: "maxSafeTempC", type: "number", value: "4", min: -30, max: 50, step: 0.1 })}
          ${field({ label: "检验证书 SHA-256", name: "certificateHash", value: demoHash, span: true })}
        </div>
        <p class="form-hint">证书指纹默认由浏览器基于随机证书编号生成 64 位 SHA-256 摘要。</p>
      `;
    }

    if (action === "receive-processor") {
      title = "加工厂接收批次";
      subtitle = `${batch?.productName || ""} · ${batchId}`;
      fields = `
        <div class="form-grid">
          ${field({ label: "接收地点", name: "location", value: "呼和浩特加工中心", span: true })}
          ${field({ label: "环境温度（°C）", name: "temperature", type: "number", value: "2.3", min: -30, max: 50, step: 0.1 })}
          ${field({ label: "相对湿度（%）", name: "humidity", type: "number", value: "62", min: 0, max: 100, step: 1 })}
        </div>
      `;
    }

    if (action === "finish-processing") {
      const evidenceHash = await sha256(`加工记录:${batchId}`);
      title = "完成精细加工";
      subtitle = "加工摘要与证据指纹将作为链上事件永久保存。";
      fields = `
        <div class="form-grid">
          ${textAreaField({ label: "加工摘要", name: "processingSummary", value: "分切、真空包装并完成批次标识" })}
          ${field({ label: "加工地点", name: "location", value: "呼和浩特加工中心" })}
          ${field({ label: "加工证据 SHA-256", name: "evidenceHash", value: evidenceHash })}
        </div>
      `;
    }

    if (action === "create-products") {
      title = "生成溯源单品";
      subtitle = "系统将为每件商品创建独立身份和高熵二维码令牌。";
      fields = `
        <div class="form-grid">
          ${field({ label: "生成数量", name: "count", type: "number", value: String(batch?.quantity || 1), min: 1, max: 20, step: 1, span: true })}
        </div>
      `;
      submitLabel = "生成并赋码";
    }

    if (action === "ship") {
      title = "安排冷链运输";
      subtitle = `${batch?.productName || ""} · 记录承运信息与启运环境。`;
      fields = `
        <div class="form-grid">
          ${field({ label: "承运商", name: "carrier", value: "全程冷链物流" })}
          ${field({ label: "车辆编号", name: "vehicleNo", value: "蒙A-2026" })}
          ${field({ label: "起运地", name: "originLocation", value: "呼和浩特" })}
          ${field({ label: "目的地", name: "destinationLocation", value: "北京" })}
          ${field({ label: "车厢温度（°C）", name: "temperature", type: "number", value: "2.4", min: -30, max: 50, step: 0.1 })}
          ${field({ label: "相对湿度（%）", name: "humidity", type: "number", value: "58", min: 0, max: 100, step: 1 })}
        </div>
      `;
    }

    if (action === "receive-retailer") {
      title = "门店确认收货";
      subtitle = "确认到店环境，完成物流商到零售商的责任交接。";
      fields = `
        <div class="form-grid">
          ${field({ label: "门店名称", name: "storeName", value: "精品食品旗舰店", span: true })}
          ${field({ label: "收货地点", name: "location", value: "北京朝阳" })}
          ${field({ label: "到店温度（°C）", name: "temperature", type: "number", value: "3.1", min: -30, max: 50, step: 0.1 })}
          ${field({ label: "相对湿度（%）", name: "humidity", type: "number", value: "55", min: 0, max: 100, step: 1 })}
        </div>
      `;
    }

    if (action === "on-sale") {
      title = "确认商品上架";
      subtitle = "完成上架后，消费者可以扫码验证，零售商可以售出单品。";
      fields = `<div class="form-grid">${field({ label: "销售门店", name: "storeName", value: "精品食品旗舰店", span: true })}</div>`;
      submitLabel = "确认上架";
    }

    if (action === "sell-product") {
      title = "售出单品";
      subtitle = "销售动作将关闭该单品的可售状态，并写入零售商签名。";
      fields = `<div class="form-grid">${field({ label: "销售渠道", name: "salesChannel", value: "线下旗舰店", span: true })}</div>`;
      submitLabel = "确认售出";
    }

    showModal({
      title,
      subtitle,
      content: `
        <form id="operation-form" class="form-stack">
          ${fields}
          <p class="auth-error form-error" role="alert"></p>
          <button class="btn btn-primary form-submit" type="submit">${submitLabel} ${icons.arrow}</button>
        </form>
      `,
      onMount(dialog) {
        const form = dialog.querySelector("#operation-form");
        if (demoPreset) {
          dialog.querySelector('[data-action="fill-demo"]')?.addEventListener("click", () => {
            Object.entries(demoPreset).forEach(([key, val]) => {
              const input = form.elements.namedItem(key);
              if (input) input.value = val;
            });
            notify("已填入示范样本数据");
          });
        }
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          await submitOperation(
            action,
            batchId,
            new FormData(form),
            form,
            dialog,
          );
        });
      },
    });
  }

  async function submitOperation(action, batchId, form, formElement, dialog) {
    const submit = formElement.querySelector('button[type="submit"]');
    const error = formElement.querySelector(".form-error");
    error.textContent = "";
    submit.disabled = true;
    const original = submit.innerHTML;
    submit.textContent = "正在提交多方背书…";

    try {
      let path = "";
      let body = {};
      let message = "链上记录已提交";
      let createdProducts = null;

      if (action === "create-batch") {
        path = "/api/batches";
        body = {
          productName: form.get("productName"),
          variety: form.get("variety"),
          origin: form.get("origin"),
          productionDate: form.get("productionDate"),
          quantity: Number(form.get("quantity")),
          unit: form.get("unit"),
          certificateHash: form.get("certificateHash"),
          minSafeTempC: Number(form.get("minSafeTempC")),
          maxSafeTempC: Number(form.get("maxSafeTempC")),
          occurredAt: new Date().toISOString(),
        };
        message = "食品批次已建立并写入 Fabric";
      } else if (action === "receive-processor") {
        path = `/api/batches/${encodeURIComponent(batchId)}/receive-processor`;
        body = formBody(form, ["location", "temperature", "humidity"], ["temperature", "humidity"]);
        message = "加工厂收货记录已上链";
      } else if (action === "finish-processing") {
        path = `/api/batches/${encodeURIComponent(batchId)}/finish-processing`;
        body = formBody(form, ["processingSummary", "location", "evidenceHash"]);
        message = "精细加工记录已完成多方确认";
      } else if (action === "create-products") {
        path = `/api/batches/${encodeURIComponent(batchId)}/products`;
        body = { count: Number(form.get("count")) };
        message = "溯源单品与二维码身份已生成";
      } else if (action === "ship") {
        path = `/api/batches/${encodeURIComponent(batchId)}/ship`;
        body = formBody(
          form,
          [
            "carrier",
            "vehicleNo",
            "originLocation",
            "destinationLocation",
            "temperature",
            "humidity",
          ],
          ["temperature", "humidity"],
        );
        body.evidenceHash = "";
        message = "冷链运输记录已上链";
      } else if (action === "receive-retailer") {
        path = `/api/batches/${encodeURIComponent(batchId)}/receive-retailer`;
        body = formBody(
          form,
          ["storeName", "location", "temperature", "humidity"],
          ["temperature", "humidity"],
        );
        message = "门店收货记录已上链";
      } else if (action === "on-sale") {
        path = `/api/batches/${encodeURIComponent(batchId)}/on-sale`;
        body = { storeName: form.get("storeName") };
        message = "商品已进入在售状态";
      } else if (action === "sell-product") {
        path = `/api/products/${encodeURIComponent(batchId)}/sell`;
        body = { salesChannel: form.get("salesChannel") };
        message = "单品销售凭证已写入链上";
      }

      const result = await api(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (action === "create-products") {
        createdProducts = result.products || [];
      }
      dialog.remove();
      await loadWorkspaceData();
      if (action === "create-products") {
        state.page = "products";
        window.history.replaceState(null, "", "/#products");
      }
      renderWorkspace();
      notify(message);
      if (createdProducts?.length) {
        const first = state.products.find(
          (product) => product.productId === createdProducts[0].productId,
        );
        if (first) window.setTimeout(() => openQr(first), 260);
      }
    } catch (failure) {
      error.textContent = failure.message;
      submit.disabled = false;
      submit.innerHTML = original;
    }
  }

  function formBody(form, keys, numericKeys = []) {
    return Object.fromEntries(
      keys.map((key) => {
        const value = form.get(key);
        return [key, numericKeys.includes(key) ? Number(value) : value];
      }),
    );
  }

  async function openBatchDetail(batchId) {
    const dialog = showModal({
      title: "批次完整履历",
      subtitle: "正在读取链上事件…",
      wide: true,
      content: '<div class="loading-mark" style="min-height:220px">读取事件哈希</div>',
    });
    try {
      const [batch, timeline, products] = await Promise.all([
        api(`/api/batches/${encodeURIComponent(batchId)}`),
        api(`/api/batches/${encodeURIComponent(batchId)}/timeline`),
        api(`/api/batches/${encodeURIComponent(batchId)}/products`),
      ]);
      const head = dialog.querySelector(".modal-head > div");
      head.innerHTML = `<h2>${escapeHtml(batch.productName)}</h2><p class="mono">${escapeHtml(batch.batchId)}</p>`;
      dialog.querySelector(".modal-body").innerHTML = `
        <div class="detail-grid">
          <div class="detail-item"><span>当前状态</span><strong>${statusPill(batch.currentStatus)}</strong></div>
          <div class="detail-item"><span>产地</span><strong>${escapeHtml(batch.origin)}</strong></div>
          <div class="detail-item"><span>销售进度</span><strong class="num">${escapeHtml(batch.soldItemCount)} / ${escapeHtml(batch.quantity)} ${escapeHtml(formatUnit(batch.unit))}</strong></div>
          <div class="detail-item"><span>链上事件</span><strong class="num">${timeline.length} 条</strong></div>
        </div>
        <div class="section-title"><h2 style="font-size:21px">流转时间线</h2><p>最后事件哈希 <span class="mono">${escapeHtml(shortHash(batch.lastEventHash, 12))}</span></p></div>
        <div class="mini-timeline" style="margin-top:14px">
          ${timeline
            .map(
              (event) => `
                <div class="mini-event">
                  <span class="mini-event-dot">${icons.shield}</span>
                  <div>
                    <strong>${escapeHtml(stageLabel(event.stage))}</strong>
                    <span>${escapeHtml(event.actorRole)} · ${escapeHtml(event.location || "链上记录")}${event.environmentLogged ? ` · ${Number(event.temperatureC).toFixed(1)}°C` : ""}</span>
                  </div>
                  <time>${escapeHtml(formatShortDate(event.occurredAt))}</time>
                </div>
              `,
            )
            .join("")}
        </div>
        ${
          products.length
            ? `<div class="section-title" style="margin-top:26px"><h2 style="font-size:21px">批次内单品</h2><p>独立身份与消费者二维码</p></div>
               <div class="table-scroll" style="margin-top:12px">
                 ${productTable(products, true)}
               </div>`
            : ""
        }
      `;
    } catch (failure) {
      dialog.querySelector(".modal-body").innerHTML = `<div class="empty-state"><div><strong>无法读取履历</strong><span>${escapeHtml(failure.message)}</span></div></div>`;
    }
  }

  function openQr(product, returnToBatchId = "") {
    const traceUrl = `${window.location.origin}/trace/${encodeURIComponent(product.traceToken)}`;
    const batch = state.batches.find((item) => item.batchId === product.batchId);
    const headExtra = returnToBatchId
      ? `<button class="btn btn-ghost btn-small" data-action="view-batch" data-batch="${escapeHtml(returnToBatchId)}">${icons.back}<span>返回履历</span></button>`
      : "";
    showModal({
      title: "消费者溯源二维码",
      subtitle: "印刷或展示在商品包装上的单品身份凭证。",
      headExtra,
      content: `
        <div class="qr-layout">
          <div class="qr-image"><img src="/api/public/qr/${encodeURIComponent(product.traceToken)}.svg" alt="商品溯源二维码" /></div>
          <div class="qr-copy">
            <p class="eyebrow">Unique provenance token</p>
            <h3>${escapeHtml(batch?.productName || "食品单品")}</h3>
            <p class="mono" style="overflow-wrap:anywhere">${escapeHtml(product.productId)}</p>
            <div class="qr-link mono">${escapeHtml(traceUrl)}</div>
            <div class="qr-actions">
              <button class="btn btn-primary btn-small" data-action="copy-text" data-copy="${escapeHtml(traceUrl)}" data-toast="溯源链接已复制">复制溯源链接</button>
              <a class="btn btn-ghost btn-small" href="/api/public/qr/${encodeURIComponent(product.traceToken)}.svg" download="foodtrace-${escapeHtml(product.productId)}.svg">下载二维码</a>
              <a class="btn btn-ghost btn-small" href="${escapeHtml(traceUrl)}" target="_blank" rel="noopener">打开溯源页</a>
            </div>
          </div>
        </div>
      `,
      onMount(dialog) {
        const img = dialog.querySelector(".qr-image img");
        img?.addEventListener("error", () => {
          const box = dialog.querySelector(".qr-image");
          if (box) {
            box.innerHTML =
              '<div class="workflow-empty" style="text-align:center;padding:32px 12px">二维码暂时无法加载，请刷新或使用右侧链接访问溯源页。</div>';
          }
        });
      },
    });
  }

  function stageLabel(stage) {
    return stages[stage] || stage || "链上记录";
  }

  async function renderPublicTrace(traceToken) {
    setDocumentTitle("链上溯源");
    app.innerHTML = `
      <main class="trace-page">
        <nav class="public-nav">
          ${brandMarkup()}
          <div class="public-nav-links"><a href="/verify">验证另一件商品</a><a href="/login">企业入口</a></div>
        </nav>
        <div class="loading-shell" style="min-height:calc(100vh - 85px)">
          <div class="loading-mark">正在核对链上凭证</div>
        </div>
      </main>
    `;
    try {
      const trace = await api(
        `/api/public/trace/${encodeURIComponent(traceToken)}`,
        {},
        false,
      );
      renderTraceContent(trace, traceToken);
    } catch (failure) {
      app.innerHTML = `
        <main class="trace-page">
          <nav class="public-nav">${brandMarkup()}<div class="public-nav-links"><a href="/verify">重新验证</a></div></nav>
          <div class="error-page">
            <div>
              <p class="eyebrow">Provenance not found</p>
              <h1>未找到这份凭证</h1>
              <p>${escapeHtml(failure.message)}。请确认二维码内容完整，或重新扫描商品包装。</p>
              <a class="btn btn-primary" href="/verify">重新扫描 ${icons.arrow}</a>
            </div>
          </div>
        </main>
      `;
    }
  }

  function renderTraceContent(trace, traceToken) {
    setDocumentTitle(trace.batch.productName);
    const logged = trace.events.filter((event) => event.environmentLogged);
    const latestTemp = logged.length
      ? Number(logged[logged.length - 1].temperatureC)
      : null;
    const withinRange = logged.every(
      (event) =>
        Number(event.temperatureC) >= trace.batch.minSafeTempC &&
        Number(event.temperatureC) <= trace.batch.maxSafeTempC,
    );
    const proofEvent = trace.events[trace.events.length - 1];
    const completed = trace.batch.currentStatus === "SOLD";

    app.innerHTML = `
      <main class="trace-page">
        <nav class="public-nav">
          ${brandMarkup()}
          <div class="public-nav-links"><a href="/verify">验证另一件商品</a><a href="/login">企业入口</a></div>
        </nav>
        <div class="trace-main">
          <section class="trace-hero">
            <div class="trace-title">
              <p class="eyebrow">Blockchain verified provenance</p>
              <h1>${escapeHtml(trace.batch.productName)}</h1>
              <p class="trace-subtitle">${escapeHtml(trace.batch.variety)} · 来自 ${escapeHtml(trace.batch.origin)}</p>
              <div class="verified-line">
                <span class="verified-badge">${icons.shield} 多方共识验证</span>
                <span class="verified-badge num">${trace.events.length} 个链上节点记录</span>
                <span class="verified-badge">${completed ? "完整销售闭环" : "流转记录可信"}</span>
              </div>
            </div>
            <aside class="trace-pass">
              <div class="trace-pass-head">
                <span class="trace-pass-label">DIGITAL PROVENANCE PASS</span>
                <span class="trace-pass-seal">验</span>
              </div>
              <h2>${escapeHtml(trace.batch.supplier)}</h2>
              <div class="trace-pass-origin">${escapeHtml(trace.batch.origin)} · <span class="num">${escapeHtml(trace.batch.productionDate)}</span></div>
              <div class="trace-pass-foot">
                <div><span>PRODUCT ID</span><strong class="mono">${escapeHtml(compactProductId(trace.product.productId))}</strong></div>
                <div><span>NETWORK</span><strong>Fabric 2.5</strong></div>
              </div>
            </aside>
          </section>

          <section class="facts-grid" aria-label="食品关键信息">
            <div class="fact"><span>产地</span><strong>${escapeHtml(trace.batch.origin)}</strong></div>
            <div class="fact"><span>生产日期</span><strong class="num">${escapeHtml(trace.batch.productionDate)}</strong></div>
            <div class="fact"><span>安全温度</span><strong>${formatTempRangeHtml(trace.batch.minSafeTempC, trace.batch.maxSafeTempC)}</strong></div>
            <div class="fact"><span>冷链状态</span><strong>${latestTemp === null ? "未记录" : `${formatTempHtml(latestTemp)} · ${withinRange ? "区间正常" : "请核验"}`}</strong></div>
          </section>

          <section class="trace-content-grid">
            <div>
              <div class="section-title">
                <p class="eyebrow">Recorded journey</p>
                <h2>从源头到餐桌</h2>
                <p>以下记录按写入区块链的时间顺序展示，并由参与企业共同背书。</p>
              </div>
              ${
                logged.length
                  ? `<div class="trace-cold-banner">
                      <div class="cold-chart-head">
                        <span>全程冷链温度曲线（安全区间 ${formatTempRangeHtml(trace.batch.minSafeTempC, trace.batch.maxSafeTempC)}）</span>
                        <strong>${withinRange ? "全程合规" : "存在越界波动"}</strong>
                      </div>
                      ${renderColdChainChartSvg(logged, trace.batch.minSafeTempC, trace.batch.maxSafeTempC)}
                    </div>`
                  : ""
              }
              <div class="trace-timeline">
                ${trace.events
                  .map(
                    (event, index) => `
                      <article class="trace-event">
                        <time class="trace-time">${escapeHtml(formatShortDate(event.occurredAt))}</time>
                        <span class="trace-dot">${String(index + 1).padStart(2, "0")}</span>
                        <div class="trace-event-body">
                          <div class="trace-event-head">
                            <h3>${escapeHtml(stageLabel(event.stage))}</h3>
                            <button class="hash-toggle" type="button" data-action="toggle-hash" aria-expanded="false">链上存证 ✓ · 查看哈希</button>
                          </div>
                          <div class="trace-event-meta">
                            <span>${escapeHtml(event.organization)}</span>
                            ${event.location ? `<span>${escapeHtml(event.location)}</span>` : ""}
                            ${event.environmentLogged ? `<span>${formatTempHtml(event.temperatureC)} · ${escapeHtml(event.humidityPercent)}% RH</span>` : ""}
                            <span>${statuses[event.currentState] || escapeHtml(event.currentState)}</span>
                          </div>
                          <div class="trace-hash" hidden>
                            <span class="trace-hash-label">EVENT HASH</span>
                            <code>${escapeHtml(event.eventHash)}</code>
                            <button class="copy-mini" type="button" data-action="copy-text" data-copy="${escapeHtml(event.eventHash)}" data-toast="事件哈希已复制">复制</button>
                          </div>
                        </div>
                      </article>
                    `,
                  )
                  .join("")}
              </div>
            </div>
            <aside>
              <div class="trace-side-card">
                <h3>链上凭证</h3>
                <div class="chain-proof">
                  <div class="chain-proof-row"><span>批次编号</span><strong class="mono">${escapeHtml(trace.batch.batchId)}</strong></div>
                  <div class="chain-proof-row"><span>单品编号</span><strong class="mono">${escapeHtml(trace.product.productId)}</strong></div>
                  <div class="chain-proof-row"><span>当前状态</span><strong>${escapeHtml(statuses[trace.batch.currentStatus] || trace.batch.currentStatus)}</strong></div>
                  <div class="chain-proof-row"><span>参与组织</span><strong>供应商 / 加工 / 物流 / 零售</strong></div>
                  <div class="chain-proof-row"><span>最终更新时间</span><strong class="num">${escapeHtml(formatDate(trace.batch.updatedAt))}</strong></div>
                </div>
              </div>
              <div class="trace-side-card">
                <h3>检验指纹</h3>
                <div class="trace-hash"><code>${escapeHtml(trace.batch.certificateHash)}</code><button class="copy-mini" type="button" data-action="copy-text" data-copy="${escapeHtml(trace.batch.certificateHash)}" data-toast="证书指纹已复制">复制</button></div>
                <h3 style="margin-top:22px">最新区块证明</h3>
                <div class="trace-hash"><code>${escapeHtml(proofEvent?.eventHash || trace.batch.lastEventHash)}</code><button class="copy-mini" type="button" data-action="copy-text" data-copy="${escapeHtml(proofEvent?.eventHash || trace.batch.lastEventHash)}" data-toast="区块证明已复制">复制</button></div>
                <p class="form-hint" style="margin-top:14px">任意历史事件被篡改，都会导致后续哈希链无法通过验证。</p>
              </div>
              <div class="trace-side-card trace-qr-box">
                <img src="/api/public/qr/${encodeURIComponent(traceToken)}.svg" alt="本商品溯源二维码" />
                <p class="form-hint">此二维码可直接分享给消费者复核</p>
              </div>
            </aside>
          </section>
          <footer class="trace-footer">
            <span>本页面数据直接来自 Hyperledger Fabric 账本</span>
            <span>食链 · Trusted Food Provenance</span>
          </footer>
        </div>
      </main>
    `;
  }

  async function handleGlobalClick(event) {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) {
      setPage(pageButton.dataset.page);
      return;
    }

    const pageLink = event.target.closest("[data-page-link]");
    if (pageLink) {
      setPage(pageLink.dataset.pageLink);
      return;
    }

    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;

    if (action === "logout") {
      clearSession();
      window.history.pushState({}, "", "/login");
      renderAuth("login");
      return;
    }

    if (action === "close-modal") {
      target.closest("dialog")?.remove();
      return;
    }

    if (action === "start-scan") {
      await startScanner();
      return;
    }

    if (action === "stop-scan") {
      stopScanner();
      const hint = document.querySelector("#scan-hint");
      if (hint) hint.textContent = "也可直接粘贴二维码中的溯源令牌或完整链接。";
      return;
    }

    if (action === "toggle-hash") {
      const card = target.closest(".trace-event-body");
      const box = card?.querySelector(".trace-hash");
      if (!box) return;
      const willShow = box.hidden;
      box.hidden = !willShow;
      target.setAttribute("aria-expanded", willShow ? "true" : "false");
      target.textContent = willShow ? "收起哈希" : "链上存证 ✓ · 查看哈希";
      return;
    }

    if (action === "context-action") {
      if (state.account.role === "supplier") {
        await openActionForm("create-batch");
      } else {
        const workflow = nextWorkflow();
        if (workflow) await openActionForm(workflow.action, workflow.batchId);
        else notify("当前没有待处理批次", "error");
      }
      return;
    }

    if (action === "create-batch") {
      await openActionForm("create-batch");
      return;
    }

    if (action === "view-batch") {
      await openBatchDetail(target.dataset.batch);
      return;
    }

    if (action === "show-qr") {
      const product = state.products.find(
        (item) => item.productId === target.dataset.product,
      );
      if (product) openQr(product, target.dataset.returnBatch || "");
      return;
    }

    if (action === "copy-text") {
      try {
        await navigator.clipboard.writeText(target.dataset.copy || "");
        notify(target.dataset.toast || "已复制到剪贴板");
      } catch {
        notify("复制失败，请手动选择内容", "error");
      }
      return;
    }

    if (action === "sell-product") {
      await openActionForm("sell-product", target.dataset.product);
      return;
    }

    if (
      [
        "receive-processor",
        "finish-processing",
        "create-products",
        "ship",
        "receive-retailer",
        "on-sale",
      ].includes(action)
    ) {
      await openActionForm(action, target.dataset.batch);
    }
  }

  window.addEventListener("hashchange", () => {
    if (state.account && window.location.pathname === "/") {
      const next = pageFromHash();
      if (next !== state.page) {
        state.page = next;
        renderCurrentPage();
      }
    }
  });

  document.addEventListener("click", handleGlobalClick);
  window.addEventListener("popstate", boot);
  document.addEventListener("DOMContentLoaded", boot);
})();
