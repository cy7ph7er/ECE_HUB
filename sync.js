/**
 * KTU S4 ECE Hub — Cross-Device Cloud Sync Client
 *
 * Configure your deployed Cloudflare Worker URL below:
 */
const SYNC_API_URL = "https://ece-hub.mrtitan1112.workers.dev/";

(function () {
  "use strict";

  const AUTH_STORAGE_KEY = "ktu_s4_ece_sync_auth_v1";
  const DEBOUNCE_MS = 3000; // 3-second debounce to protect Upstash free tier
  const FOCUS_PULL_MIN_GAP_MS = 30000; // Avoid spamming pulls on quick tab switches

  /* --------------------------------------------------------------------------
     Auth & Sync State
     -------------------------------------------------------------------------- */
  function loadAuth() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return { token: null, userId: null, expiresAt: 0, lastSyncedAt: 0 };
      const p = JSON.parse(raw);
      if (p?.expiresAt && Number(p.expiresAt) <= Date.now()) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        return { token: null, userId: null, expiresAt: 0, lastSyncedAt: 0 };
      }
      return {
        token: p?.token || null,
        userId: p?.userId || null,
        expiresAt: Number(p?.expiresAt || 0),
        lastSyncedAt: Number(p?.lastSyncedAt || 0)
      };
    } catch {
      return { token: null, userId: null, expiresAt: 0, lastSyncedAt: 0 };
    }
  }

  function saveAuth() {
    try {
      if (!auth.token) localStorage.removeItem(AUTH_STORAGE_KEY);
      else localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    } catch {
      // Ignore storage quota errors
    }
  }

  let auth = loadAuth();
  let syncStatus = auth.token ? "idle" : "local"; // 'local' | 'idle' | 'syncing' | 'synced' | 'error'
  let syncErrorMsg = "";
  let pushTimer = null;
  let lastPullAttempt = 0;
  let activeAuthTab = "login"; // 'login' | 'register'
  let isAuthSubmitting = false;
  let prefillLoginId = "";

  function isConfigured() {
    const url = String(SYNC_API_URL || "").trim();
    return /^https?:\/\//i.test(url) && !url.includes("YOUR-SYNC-WORKER");
  }

  function apiBase() {
    return String(SYNC_API_URL || "").trim().replace(/\/+$/, "");
  }

  function isLoggedIn() {
    return !!(auth.token && auth.userId);
  }

  function toast(msg, type = "info") {
    if (typeof window.showAppToast === "function") {
      window.showAppToast(msg, type);
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRelative(ts) {
    if (!ts) return "Never";
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 10) return "Just now";
    if (diff < 60) return `${diff}s ago`;
    const m = Math.floor(diff / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  /* --------------------------------------------------------------------------
     Header Sync Status Pill
     -------------------------------------------------------------------------- */
  function updateHeaderButton() {
    const btn = document.getElementById("openSyncModalBtn");
    const dot = document.getElementById("syncStatusDot");
    const label = document.getElementById("syncStatusLabel");
    if (!btn || !dot || !label) return;

    dot.className = "sync-dot";
    if (!isLoggedIn()) {
      dot.classList.add("local");
      label.textContent = "Account";
      btn.title = "Sign in or create account for cross-device sync (currently Local Only)";
    } else if (syncStatus === "syncing") {
      dot.classList.add("syncing");
      label.textContent = "Syncing...";
      btn.title = `Syncing progress for ${auth.userId}`;
    } else if (syncStatus === "error") {
      dot.classList.add("error");
      label.textContent = "Sync Err";
      btn.title = syncErrorMsg || "Could not sync — changes remain saved locally";
    } else {
      dot.classList.add("synced");
      label.textContent = auth.userId;
      btn.title = `Synced ✓ as ${auth.userId} (last synced ${formatRelative(auth.lastSyncedAt)})`;
    }
  }

  /* --------------------------------------------------------------------------
     Safe Snapshot Conversion & Merge (Zero Progress Loss)
     -------------------------------------------------------------------------- */
  function getLocalSnapshot() {
    if (window.KTUApp && typeof window.KTUApp.getSyncSnapshot === "function") {
      return window.KTUApp.getSyncSnapshot();
    }
    return {
      completedTopics: {},
      moduleNotes: {},
      customLinks: {},
      timetableAttendance: {},
      settings: {},
      updatedAt: 0
    };
  }

  function applyLocalSnapshot(snapshot, updatedAt) {
    if (window.KTUApp && typeof window.KTUApp.applySyncSnapshot === "function") {
      window.KTUApp.applySyncSnapshot(snapshot, updatedAt);
    }
  }

  function mergeSnapshots(localSnap, localTs, cloudSnap, cloudTs) {
    const localNewer = (localTs || 0) >= (cloudTs || 0);
    const l = localSnap || {};
    const c = cloudSnap || {};

    // 1. Checked topics: union so completed progress is never lost
    const completedTopics = {
      ...(c.completedTopics || {}),
      ...(l.completedTopics || {})
    };

    // 2. Module notes: keep non-empty note; if both exist & differ, prefer newer
    const moduleNotes = {};
    const noteKeys = new Set([...Object.keys(c.moduleNotes || {}), ...Object.keys(l.moduleNotes || {})]);
    for (const k of noteKeys) {
      const lv = String(l.moduleNotes?.[k] || "");
      const cv = String(c.moduleNotes?.[k] || "");
      if (lv && !cv) moduleNotes[k] = lv;
      else if (cv && !lv) moduleNotes[k] = cv;
      else if (lv && cv) moduleNotes[k] = localNewer ? lv : cv;
    }

    // 3. Custom resource links: union deduplicated by id or url
    const customLinks = {};
    const linkKeys = new Set([...Object.keys(c.customLinks || {}), ...Object.keys(l.customLinks || {})]);
    for (const k of linkKeys) {
      const seen = new Set();
      const merged = [];
      const arr = [...(Array.isArray(c.customLinks?.[k]) ? c.customLinks[k] : []), ...(Array.isArray(l.customLinks?.[k]) ? l.customLinks[k] : [])];
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        const dedupeKey = item.id || item.url;
        if (!dedupeKey || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        merged.push(item);
      }
      if (merged.length) customLinks[k] = merged;
    }

    // 4. Timetable attendance: merge by date + slot ID (prefer newer on conflict)
    const timetableAttendance = {};
    const dates = new Set([
      ...Object.keys(c.timetableAttendance || {}),
      ...Object.keys(l.timetableAttendance || {})
    ]);
    for (const d of dates) {
      const cDay = c.timetableAttendance?.[d] || {};
      const lDay = l.timetableAttendance?.[d] || {};
      timetableAttendance[d] = localNewer ? { ...cDay, ...lDay } : { ...lDay, ...cDay };
    }

    // 5. Custom timetable: prefer newer snapshot if present
    const customTimetable = localNewer
      ? (l.customTimetable || c.customTimetable || null)
      : (c.customTimetable || l.customTimetable || null);

    // 6. Settings: prefer newer snapshot
    const settings = localNewer
      ? { ...(c.settings || {}), ...(l.settings || {}) }
      : { ...(l.settings || {}), ...(c.settings || {}) };

    return { completedTopics, moduleNotes, customLinks, timetableAttendance, customTimetable, settings };
  }

  /* --------------------------------------------------------------------------
     HTTP Helper
     -------------------------------------------------------------------------- */
  async function syncFetch(path, options = {}) {
    if (!isConfigured()) {
      throw new Error("Cloud Sync Worker URL is not configured yet in sync.js. Using Local-Only mode.");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const headers = {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}),
        ...(options.headers || {})
      };
      const res = await fetch(`${apiBase()}${path}`, {
        ...options,
        headers,
        signal: controller.signal
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(json?.error || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return json;
    } catch (err) {
      if (err.name === "AbortError") throw new Error("Sync timed out. Saved locally.");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /* --------------------------------------------------------------------------
     Push & Pull Operations
     -------------------------------------------------------------------------- */
  async function pushToCloud(snapshotOverride = null) {
    if (!isLoggedIn() || !isConfigured()) return false;
    syncStatus = "syncing";
    syncErrorMsg = "";
    updateHeaderButton();

    try {
      const snap = snapshotOverride || getLocalSnapshot();
      const payload = {
        completedTopics: snap.completedTopics || {},
        moduleNotes: snap.moduleNotes || {},
        customLinks: snap.customLinks || {},
        timetableAttendance: snap.timetableAttendance || {},
        customTimetable: snap.customTimetable || null,
        settings: snap.settings || {}
      };
      const res = await syncFetch("/api/sync", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      auth.lastSyncedAt = Number(res.updatedAt || Date.now());
      saveAuth();
      syncStatus = "synced";
      updateHeaderButton();
      renderAuthModalContent();
      return true;
    } catch (err) {
      if (err.status === 401) {
        signOut(false);
        toast("Sync session expired. Please sign in again.", "error");
        return false;
      }
      syncStatus = "error";
      syncErrorMsg = err.message || "Sync failed";
      updateHeaderButton();
      renderAuthModalContent();
      return false;
    }
  }

  function schedulePush() {
    if (!isLoggedIn() || !isConfigured()) return;
    syncStatus = "syncing";
    updateHeaderButton();
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushToCloud();
    }, DEBOUNCE_MS);
  }

  async function pullFromCloud(force = false) {
    if (!isLoggedIn() || !isConfigured()) return false;
    if (!force && Date.now() - lastPullAttempt < FOCUS_PULL_MIN_GAP_MS) return false;
    lastPullAttempt = Date.now();

    syncStatus = "syncing";
    syncErrorMsg = "";
    updateHeaderButton();

    try {
      const res = await syncFetch("/api/sync", { method: "GET" });
      const localSnap = getLocalSnapshot();
      if (res.data) {
        const merged = mergeSnapshots(
          localSnap,
          localSnap.updatedAt || 0,
          res.data,
          Number(res.updatedAt || 0)
        );
        const finalTs = Math.max(Number(res.updatedAt || 0), localSnap.updatedAt || 0, Date.now());
        applyLocalSnapshot(merged, finalTs);
      }
      auth.lastSyncedAt = Number(res.updatedAt || Date.now());
      saveAuth();
      syncStatus = "synced";
      updateHeaderButton();
      renderAuthModalContent();
      if (force) toast("Cloud progress synced!", "success");
      return true;
    } catch (err) {
      if (err.status === 401) {
        signOut(false);
        toast("Sync session expired. Please sign in again.", "error");
        return false;
      }
      syncStatus = "error";
      syncErrorMsg = err.message || "Could not pull cloud state";
      updateHeaderButton();
      renderAuthModalContent();
      if (force) toast(syncErrorMsg, "error");
      return false;
    }
  }

  /* --------------------------------------------------------------------------
     Account Actions
     -------------------------------------------------------------------------- */
  async function handleLogin(userId, password) {
    if (isAuthSubmitting) return;
    isAuthSubmitting = true;
    const errBox = document.getElementById("syncAuthError");
    const submitBtn = document.getElementById("syncLoginSubmitBtn");
    if (errBox) errBox.hidden = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";
    }

    try {
      const normalizedId = String(userId || "").trim().toLowerCase();
      const res = await syncFetch("/api/login", {
        method: "POST",
        body: JSON.stringify({ userId: normalizedId, password })
      });

      auth = {
        token: res.token,
        userId: res.userId,
        expiresAt: Number(res.expiresAt || Date.now() + 30 * 86400000),
        lastSyncedAt: Number(res.updatedAt || Date.now())
      };
      saveAuth();
      prefillLoginId = "";

      // Merge any existing local guest progress with cloud progress cleanly
      const localSnap = getLocalSnapshot();
      const merged = mergeSnapshots(
        localSnap,
        localSnap.updatedAt || 0,
        res.data || {},
        Number(res.updatedAt || 0)
      );
      applyLocalSnapshot(merged, Date.now());
      await pushToCloud(merged);

      toast(`Signed in as ${auth.userId} — progress synced!`, "success");
      renderAuthModalContent();
      updateHeaderButton();
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || "Login failed.";
        errBox.hidden = false;
      }
    } finally {
      isAuthSubmitting = false;
      const pw = document.getElementById("syncLoginPassword");
      if (pw) pw.value = "";
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In & Sync";
      }
    }
  }

  async function handleRegister(userId, password, confirmPassword) {
    if (isAuthSubmitting) return;
    const errBox = document.getElementById("syncAuthError");
    const submitBtn = document.getElementById("syncRegisterSubmitBtn");
    if (errBox) {
      errBox.hidden = true;
      errBox.innerHTML = "";
    }

    const idClean = String(userId || "").trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(idClean)) {
      if (errBox) {
        errBox.textContent = "User ID must be 3–24 characters (lowercase letters, numbers, _, ., or -).";
        errBox.hidden = false;
      }
      return;
    }
    if (password.length < 6) {
      if (errBox) {
        errBox.textContent = "Password must be at least 6 characters.";
        errBox.hidden = false;
      }
      return;
    }
    if (password !== confirmPassword) {
      if (errBox) {
        errBox.textContent = "Passwords do not match.";
        errBox.hidden = false;
      }
      return;
    }

    isAuthSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating account...";
    }

    try {
      const res = await syncFetch("/api/register", {
        method: "POST",
        body: JSON.stringify({ userId: idClean, password, confirmPassword })
      });

      auth = {
        token: res.token,
        userId: res.userId,
        expiresAt: Number(res.expiresAt || Date.now() + 30 * 86400000),
        lastSyncedAt: 0
      };
      saveAuth();

      // Upload current local guest progress right away!
      await pushToCloud(getLocalSnapshot());
      toast(`Account "${auth.userId}" created & local progress backed up!`, "success");
      renderAuthModalContent();
      updateHeaderButton();
    } catch (err) {
      if (errBox) {
        if (err.status === 409) {
          errBox.innerHTML = `
            <div>${escapeHtml(err.message || "This User ID is already taken. Please sign in or choose a different ID.")}</div>
            <button type="button" class="btn btn-secondary btn-sm" id="syncSwitchToLoginBtn" style="margin-top:9px;">
              Switch to Login (${escapeHtml(idClean)})
            </button>
          `;
          errBox.hidden = false;
          document.getElementById("syncSwitchToLoginBtn")?.addEventListener("click", () => {
            prefillLoginId = idClean;
            activeAuthTab = "login";
            renderAuthModalContent();
            document.getElementById("syncLoginPassword")?.focus();
          });
        } else {
          errBox.textContent = err.message || "Could not create account.";
          errBox.hidden = false;
        }
      }
    } finally {
      isAuthSubmitting = false;
      const pw1 = document.getElementById("syncRegPassword");
      const pw2 = document.getElementById("syncRegConfirm");
      if (pw1) pw1.value = "";
      if (pw2) pw2.value = "";
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Account & Sync";
      }
    }
  }

  function signOut(notify = true) {
    clearTimeout(pushTimer);
    auth = { token: null, userId: null, expiresAt: 0, lastSyncedAt: 0 };
    saveAuth();
    syncStatus = "local";
    syncErrorMsg = "";
    updateHeaderButton();
    renderAuthModalContent();
    if (notify) toast("Signed out. Your local progress stays saved on this device.");
  }

  /* --------------------------------------------------------------------------
     Modal UI
     -------------------------------------------------------------------------- */
  function openAuthModal() {
    const modal = document.getElementById("syncModal");
    if (!modal) return;
    renderAuthModalContent();
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeAuthModal() {
    const modal = document.getElementById("syncModal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    const anyOpen = Array.from(document.querySelectorAll(".modal-backdrop")).some((m) => !m.hidden);
    if (!anyOpen) document.body.style.overflow = "";
  }

  function renderAuthModalContent() {
    const body = document.getElementById("syncModalBody");
    if (!body) return;

    if (isLoggedIn()) {
      const statusText =
        syncStatus === "syncing"
          ? "Syncing..."
          : syncStatus === "error"
          ? `Sync error: ${syncErrorMsg}`
          : "Synced ✓";
      const statusClass =
        syncStatus === "error" ? "low" : syncStatus === "syncing" ? "warn" : "safe";

      body.innerHTML = `
        <div class="sync-account-card">
          <div class="sync-account-top">
            <div>
              <span class="modal-eyebrow">Cloud Sync Active</span>
              <div class="sync-user-id mono">${escapeHtml(auth.userId)}</div>
            </div>
            <span class="att-badge ${statusClass}">${escapeHtml(statusText)}</span>
          </div>
          <p class="muted-text" style="font-size:0.84rem;margin:8px 0 14px;">
            Last synced: <strong>${escapeHtml(formatRelative(auth.lastSyncedAt))}</strong> · Auto-syncs 3s after any change.
          </p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary btn-sm" id="syncNowManualBtn">Sync Now (Pull &amp; Merge)</button>
            <button type="button" class="btn btn-danger-outline btn-sm" id="syncSignOutBtn">Sign Out</button>
          </div>
        </div>
        <p class="notes-hint" style="margin-top:12px;">
          Signing out keeps all your study progress safely on this device in Local-Only mode.
        </p>
      `;

      document.getElementById("syncNowManualBtn")?.addEventListener("click", () => pullFromCloud(true));
      document.getElementById("syncSignOutBtn")?.addEventListener("click", () => signOut(true));
      return;
    }

    const configNotice = !isConfigured()
      ? `<div class="sync-config-note">
           <strong>Worker URL not set yet.</strong> Deploy <code>sync-worker/</code> to Cloudflare Workers and update <code>SYNC_API_URL</code> at the top of <code>sync.js</code>. You can continue using Local-Only Guest Mode anytime.
         </div>`
      : "";

    body.innerHTML = `
      ${configNotice}
      <div class="sync-auth-tabs" role="tablist">
        <button type="button" class="sync-auth-tab ${activeAuthTab === "login" ? "active" : ""}" data-sync-tab="login" role="tab" aria-selected="${activeAuthTab === "login"}">Login</button>
        <button type="button" class="sync-auth-tab ${activeAuthTab === "register" ? "active" : ""}" data-sync-tab="register" role="tab" aria-selected="${activeAuthTab === "register"}">Create Account</button>
      </div>

      <div id="syncAuthError" class="sync-error-box" hidden></div>

      <form id="syncLoginForm" class="sync-form" ${activeAuthTab !== "login" ? "hidden" : ""}>
        <div class="form-field">
          <label for="syncLoginUserId">User ID</label>
          <input type="text" id="syncLoginUserId" class="form-input mono" placeholder="e.g. cypher_s4" value="${escapeHtml(prefillLoginId)}" autocomplete="username" required />
        </div>
        <div class="form-field">
          <label for="syncLoginPassword">Password</label>
          <input type="password" id="syncLoginPassword" class="form-input" placeholder="Enter your password" autocomplete="current-password" required />
        </div>
        <button type="submit" class="btn btn-primary full-width" id="syncLoginSubmitBtn">Sign In &amp; Sync</button>
      </form>

      <form id="syncRegisterForm" class="sync-form" ${activeAuthTab !== "register" ? "hidden" : ""}>
        <div class="form-field">
          <div class="sync-label-row">
            <label for="syncRegUserId">Choose a User ID</label>
            <span id="syncIdPreview" class="sync-id-preview mono"></span>
          </div>
          <input type="text" id="syncRegUserId" class="form-input mono" placeholder="3–24 chars (a-z, 0-9, _, ., -)" pattern="[A-Za-z0-9_.-]{3,24}" required />
        </div>
        <div class="form-field">
          <label for="syncRegPassword">Password (min 6 chars)</label>
          <input type="password" id="syncRegPassword" class="form-input" placeholder="Create a strong password" minlength="6" autocomplete="new-password" required />
        </div>
        <div class="form-field">
          <div class="sync-label-row">
            <label for="syncRegConfirm">Confirm Password</label>
            <span id="syncMatchIndicator" class="sync-match-pill"></span>
          </div>
          <input type="password" id="syncRegConfirm" class="form-input" placeholder="Re-enter your password" minlength="6" autocomplete="new-password" required />
        </div>
        <button type="submit" class="btn btn-emerald full-width" id="syncRegisterSubmitBtn">Create Account &amp; Sync</button>
      </form>

      <div class="sync-guest-footer">
        <button type="button" class="btn btn-secondary btn-sm full-width" id="syncContinueGuestBtn">
          Continue in Local-Only Guest Mode
        </button>
      </div>
    `;

    body.querySelectorAll("[data-sync-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeAuthTab = btn.getAttribute("data-sync-tab");
        renderAuthModalContent();
      });
    });

    document.getElementById("syncContinueGuestBtn")?.addEventListener("click", closeAuthModal);

    document.getElementById("syncLoginForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      handleLogin(
        document.getElementById("syncLoginUserId").value,
        document.getElementById("syncLoginPassword").value
      );
    });

    const regIdInput = document.getElementById("syncRegUserId");
    const idPreview = document.getElementById("syncIdPreview");
    regIdInput?.addEventListener("input", () => {
      if (!idPreview) return;
      const norm = regIdInput.value.trim().toLowerCase();
      if (!norm) {
        idPreview.textContent = "";
        return;
      }
      const ok = /^[a-z0-9_.-]{3,24}$/.test(norm);
      idPreview.textContent = ok ? `ID: ${norm}` : "Invalid chars";
      idPreview.className = ok ? "sync-id-preview mono match" : "sync-id-preview mono mismatch";
    });

    const pw1 = document.getElementById("syncRegPassword");
    const pw2 = document.getElementById("syncRegConfirm");
    const indicator = document.getElementById("syncMatchIndicator");
    function updateMatch() {
      if (!pw1 || !pw2 || !indicator) return;
      if (!pw2.value) {
        indicator.textContent = "";
        indicator.className = "sync-match-pill";
        return;
      }
      if (pw1.value === pw2.value) {
        indicator.textContent = "✓ Passwords match";
        indicator.className = "sync-match-pill match";
      } else {
        indicator.textContent = "✕ Does not match";
        indicator.className = "sync-match-pill mismatch";
      }
    }
    pw1?.addEventListener("input", updateMatch);
    pw2?.addEventListener("input", updateMatch);

    document.getElementById("syncRegisterForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      handleRegister(
        document.getElementById("syncRegUserId").value,
        pw1.value,
        pw2.value
      );
    });
  }

  /* --------------------------------------------------------------------------
     Wire Events & Lifecycle
     -------------------------------------------------------------------------- */
  function init() {
    document.getElementById("openSyncModalBtn")?.addEventListener("click", openAuthModal);
    updateHeaderButton();

    // Pull latest cloud state on startup if logged in
    if (isLoggedIn() && isConfigured()) {
      pullFromCloud(false);
    }

    // Pull when user switches back to tab / app focus
    window.addEventListener("focus", () => {
      if (isLoggedIn() && isConfigured()) pullFromCloud(false);
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && isLoggedIn() && isConfigured()) pullFromCloud(false);
    });
  }

  window.KTUSync = {
    schedulePush,
    pullFromCloud,
    openAuthModal,
    isLoggedIn,
    getUserId: () => auth.userId
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
