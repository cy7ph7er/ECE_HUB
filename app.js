/**
 * KTU S4 ECE Hub (2024 Scheme) — Interactive Application Logic
 * Vanilla JS, zero build tools, full localStorage persistence.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "ktu_s4_ece_hub_v1";
  const DATA = window.KTU_DATA;

  if (!DATA || !Array.isArray(DATA.subjects)) {
    console.error("KTU_DATA failed to load.");
    return;
  }

  /* --------------------------------------------------------------------------
     State & Persistence
     -------------------------------------------------------------------------- */
  const cloneDefaultTimings = () =>
    JSON.parse(JSON.stringify(DATA.timetable.defaultTimings));

  const defaultState = () => ({
    theme: "dark",
    checked: {},
    notes: {},
    customResources: {},
    exam: {
      label: "KTU S4 ESE Exams",
      date: DATA.meta.defaultExamDate || "2027-05-15T09:30"
    },
    pomoSessions: 0,
    pomoSound: true,
    activeFilter: "All",
    timings: cloneDefaultTimings(),
    labBatch: "both",
    mhAsFree: false,
    attendance: {},
    customTimetable: null,
    updatedAt: 0
  });

  function mergeTimings(raw) {
    const base = cloneDefaultTimings();
    if (!raw || typeof raw !== "object") return base;
    for (const key of Object.keys(base)) {
      const item = raw[key];
      if (item && typeof item.start === "string" && typeof item.end === "string") {
        if (/^\d{2}:\d{2}$/.test(item.start) && /^\d{2}:\d{2}$/.test(item.end)) {
          base[key].start = item.start;
          base[key].end = item.end;
        }
      }
    }
    return base;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        ...defaultState(),
        ...parsed,
        checked: parsed && typeof parsed.checked === "object" && parsed.checked ? parsed.checked : {},
        notes: parsed && typeof parsed.notes === "object" && parsed.notes ? parsed.notes : {},
        customResources:
          parsed && typeof parsed.customResources === "object" && parsed.customResources
            ? parsed.customResources
            : {},
        exam: {
          ...defaultState().exam,
          ...(parsed && typeof parsed.exam === "object" && parsed.exam ? parsed.exam : {})
        },
        timings: mergeTimings(parsed && parsed.timings),
        labBatch:
          parsed && ["both", "batch1", "batch2"].includes(parsed.labBatch)
            ? parsed.labBatch
            : "both",
        mhAsFree: !!(parsed && parsed.mhAsFree),
        attendance:
          parsed && typeof parsed.attendance === "object" && parsed.attendance && !Array.isArray(parsed.attendance)
            ? parsed.attendance
            : {},
        customTimetable:
          parsed && typeof parsed.customTimetable === "object" && parsed.customTimetable
            ? parsed.customTimetable
            : null
      };
    } catch (err) {
      console.warn("Could not read localStorage:", err);
      return defaultState();
    }
  }

  function saveState(skipCloudSync = false) {
    if (!skipCloudSync) {
      state.updatedAt = Date.now();
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Could not write localStorage:", err);
      showToast("Storage limit reached — export a backup JSON.", "error");
    }
    if (!skipCloudSync && window.KTUSync && typeof window.KTUSync.schedulePush === "function") {
      window.KTUSync.schedulePush();
    }
  }

  let state = loadState();
  let currentView = "dashboard";
  let lastParentView = "dashboard";
  let currentSubjectCode = null;
  let currentModuleNum = 1;
  let scratchpadMode = "edit"; // 'edit' | 'preview'
  let searchActiveIndex = -1;
  let lastSearchResults = [];
  let pendingHighlightKey = null;
  let notesSaveTimer = null;
  let resetConfirmTimer = null;
  let resetConfirmArmed = false;

  // Pomodoro runtime state
  const POMO_MODES = {
    focus: { label: "Focus Session", minutes: 25 },
    short: { label: "Short Break", minutes: 5 },
    long: { label: "Long Break", minutes: 15 }
  };
  let pomoMode = "focus";
  let pomoTotalSec = POMO_MODES.focus.minutes * 60;
  let pomoRemainingSec = pomoTotalSec;
  let pomoInterval = null;
  let pomoRunning = false;

  // Countdown & timetable live runtime intervals
  let countdownInterval = null;
  let timetableClockInterval = null;

  // Timetable runtime UI state
  function getTodayLocalISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getWeekdayCode(dateObj) {
    const map = { 1: "MON", 2: "TUE", 3: "WED", 4: "THU", 5: "FRI", 6: "SAT" };
    const code = map[dateObj.getDay()] || null;
    if (code === "SAT" && !(state.customTimetable && state.customTimetable.enableSaturday)) {
      return null;
    }
    return code;
  }

  const ALL_WEEK_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const DAY_NAMES_FULL = {
    MON: "Monday",
    TUE: "Tuesday",
    WED: "Wednesday",
    THU: "Thursday",
    FRI: "Friday",
    SAT: "Saturday"
  };

  function getEffectiveDays() {
    if (state.customTimetable && state.customTimetable.enableSaturday) {
      return ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
    }
    return ["MON", "TUE", "WED", "THU", "FRI"];
  }

  function getEffectiveSchedule() {
    const custom = state.customTimetable && state.customTimetable.schedule;
    if (!custom || typeof custom !== "object") {
      return DATA.timetable.schedule;
    }
    const merged = {};
    for (const day of ALL_WEEK_DAYS) {
      if (Array.isArray(custom[day])) {
        merged[day] = custom[day];
      } else if (Array.isArray(DATA.timetable.schedule[day])) {
        merged[day] = DATA.timetable.schedule[day];
      } else {
        merged[day] = [];
      }
    }
    return merged;
  }

  function getDayDisplayName(day) {
    return DAY_NAMES_FULL[day] || day;
  }

  let selectedTodayDay = getWeekdayCode(new Date()) || "MON";
  let selectedMobileTtDay = getWeekdayCode(new Date()) || "MON";
  let selectedAttendanceDate = getTodayLocalISO();

  /* --------------------------------------------------------------------------
     DOM References
     -------------------------------------------------------------------------- */
  const el = {
    html: document.documentElement,
    siteHeader: document.getElementById("siteHeader"),
    brandHomeBtn: document.getElementById("brandHomeBtn"),
    globalSearchInput: document.getElementById("globalSearchInput"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    searchResultsDropdown: document.getElementById("searchResultsDropdown"),
    searchWrapper: document.getElementById("searchWrapper"),
    mobileSearchToggleBtn: document.getElementById("mobileSearchToggleBtn"),
    mobileSearchCloseBtn: document.getElementById("mobileSearchCloseBtn"),
    moreMenuWrap: document.getElementById("moreMenuWrap"),
    moreMenuBtn: document.getElementById("moreMenuBtn"),
    moreMenuPopover: document.getElementById("moreMenuPopover"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeToggleLabel: document.getElementById("themeToggleLabel"),
    openDataModalBtn: document.getElementById("openDataModalBtn"),

    dashboardView: document.getElementById("dashboardView"),
    subjectView: document.getElementById("subjectView"),
    timetableView: document.getElementById("timetableView"),

    floatingDockShell: document.getElementById("floatingDockShell"),
    bottomDock: document.getElementById("bottomDock"),
    dockLiquidThumb: document.getElementById("dockLiquidThumb"),
    dockDashboardBtn: document.getElementById("dockDashboardBtn"),
    dockTimetableBtn: document.getElementById("dockTimetableBtn"),

    ttEditScheduleBtn: document.getElementById("ttEditScheduleBtn"),
    timetableEditorModal: document.getElementById("timetableEditorModal"),
    ttEditorDayTabs: document.getElementById("ttEditorDayTabs"),
    ttEnableSatCheckbox: document.getElementById("ttEnableSatCheckbox"),
    ttEditorBudgetText: document.getElementById("ttEditorBudgetText"),
    ttEditorAddSlotBtn: document.getElementById("ttEditorAddSlotBtn"),
    ttEditorSlotsList: document.getElementById("ttEditorSlotsList"),
    ttEditorError: document.getElementById("ttEditorError"),
    ttEditorResetBtn: document.getElementById("ttEditorResetBtn"),
    ttEditorSaveBtn: document.getElementById("ttEditorSaveBtn"),

    todayStatusBadge: document.getElementById("todayStatusBadge"),
    todayClassesHeading: document.getElementById("todayClassesHeading"),
    todayDayPills: document.getElementById("todayDayPills"),
    dashEditTimingsBtn: document.getElementById("dashEditTimingsBtn"),
    viewFullTimetableBtn: document.getElementById("viewFullTimetableBtn"),
    todaySlotsGrid: document.getElementById("todaySlotsGrid"),

    ttLiveClockPill: document.getElementById("ttLiveClockPill"),
    ttEditTimingsBtn: document.getElementById("ttEditTimingsBtn"),
    labBatchControl: document.getElementById("labBatchControl"),
    mhModeToggleBtn: document.getElementById("mhModeToggleBtn"),
    mhModeToggleLabel: document.getElementById("mhModeToggleLabel"),
    ttDesktopGrid: document.getElementById("ttDesktopGrid"),
    ttMobileTabs: document.getElementById("ttMobileTabs"),
    ttMobileList: document.getElementById("ttMobileList"),
    trackTodayTitle: document.getElementById("trackTodayTitle"),
    attendanceDateInput: document.getElementById("attendanceDateInput"),
    trackSlotsList: document.getElementById("trackSlotsList"),
    overallAttendancePill: document.getElementById("overallAttendancePill"),
    attendanceSummaryList: document.getElementById("attendanceSummaryList"),

    timingsModal: document.getElementById("timingsModal"),
    timingsForm: document.getElementById("timingsForm"),
    timingsFormRows: document.getElementById("timingsFormRows"),
    resetTimingsBtn: document.getElementById("resetTimingsBtn"),

    semesterRingFill: document.getElementById("semesterRingFill"),
    semesterPercent: document.getElementById("semesterPercent"),
    metricTopics: document.getElementById("metricTopics"),
    metricModules: document.getElementById("metricModules"),
    metricCredits: document.getElementById("metricCredits"),
    metricSubjects: document.getElementById("metricSubjects"),

    heroCountdownBtn: document.getElementById("heroCountdownBtn"),
    heroCountdownDays: document.getElementById("heroCountdownDays"),
    heroCountdownLabel: document.getElementById("heroCountdownLabel"),
    heroCountdownSub: document.getElementById("heroCountdownSub"),

    portalsPills: document.getElementById("portalsPills"),
    filterChips: document.getElementById("filterChips"),
    visibleSubjectCount: document.getElementById("visibleSubjectCount"),
    subjectsGrid: document.getElementById("subjectsGrid"),

    backToDashboardBtn: document.getElementById("backToDashboardBtn"),
    subjectSwitcher: document.getElementById("subjectSwitcher"),
    subjectHeaderCard: document.getElementById("subjectHeaderCard"),
    moduleTabsBar: document.getElementById("moduleTabsBar"),
    modulePanel: document.getElementById("modulePanel"),

    footerBackupBtn: document.getElementById("footerBackupBtn"),
    footerToolsBtn: document.getElementById("footerToolsBtn"),

    videoModal: document.getElementById("videoModal"),
    videoModalChannel: document.getElementById("videoModalChannel"),
    videoModalTitle: document.getElementById("videoModalTitle"),
    videoModalExternalLink: document.getElementById("videoModalExternalLink"),
    videoEmbedContainer: document.getElementById("videoEmbedContainer"),

    infoModal: document.getElementById("infoModal"),
    infoModalCode: document.getElementById("infoModalCode"),
    infoModalTitle: document.getElementById("infoModalTitle"),
    infoModalBody: document.getElementById("infoModalBody"),

    dataModal: document.getElementById("dataModal"),
    backupSummary: document.getElementById("backupSummary"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    copyJsonBtn: document.getElementById("copyJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    resetAllDataBtn: document.getElementById("resetAllDataBtn"),

    toolsFabBtn: document.getElementById("toolsFabBtn"),
    toolsFabLabel: document.getElementById("toolsFabLabel"),
    toolsDrawer: document.getElementById("toolsDrawer"),
    closeToolsDrawerBtn: document.getElementById("closeToolsDrawerBtn"),
    pomodoroPanel: document.getElementById("pomodoroPanel"),
    countdownPanel: document.getElementById("countdownPanel"),

    pomoRingFill: document.getElementById("pomoRingFill"),
    pomoTimeDisplay: document.getElementById("pomoTimeDisplay"),
    pomoStateLabel: document.getElementById("pomoStateLabel"),
    pomoStartPauseBtn: document.getElementById("pomoStartPauseBtn"),
    pomoResetBtn: document.getElementById("pomoResetBtn"),
    pomoSoundToggle: document.getElementById("pomoSoundToggle"),
    pomoSoundIcon: document.getElementById("pomoSoundIcon"),
    pomoSessionCount: document.getElementById("pomoSessionCount"),

    cdDays: document.getElementById("cdDays"),
    cdHours: document.getElementById("cdHours"),
    cdMinutes: document.getElementById("cdMinutes"),
    cdSeconds: document.getElementById("cdSeconds"),
    countdownForm: document.getElementById("countdownForm"),
    examTitleInput: document.getElementById("examTitleInput"),
    examDateInput: document.getElementById("examDateInput"),

    toastContainer: document.getElementById("toastContainer")
  };

  /* --------------------------------------------------------------------------
     Utilities & Security Helpers
     -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(raw) {
    if (!raw || typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const u = new URL(candidate);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return u.href;
      }
      return null;
    } catch {
      return null;
    }
  }

  function getYouTubeEmbedUrl(rawUrl) {
    const safe = sanitizeUrl(rawUrl);
    if (!safe) return null;
    try {
      const u = new URL(safe);
      const host = u.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "youtu.be") {
        const videoId = u.pathname.slice(1).split("/")[0];
        if (videoId) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`;
      }
      if (host.endsWith("youtube.com")) {
        const listId = u.searchParams.get("list");
        const videoId = u.searchParams.get("v");
        if (videoId && listId) {
          return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?list=${encodeURIComponent(listId)}&rel=0`;
        }
        if (listId) {
          return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0`;
        }
        if (videoId) {
          return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`;
        }
        if (u.pathname.startsWith("/embed/")) {
          return safe;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  function topicKey(code, modNum, idx) {
    return `${code}::m${modNum}::t${idx}`;
  }

  function moduleKey(code, modNum) {
    return `${code}::m${modNum}`;
  }

  function getSubject(code) {
    return DATA.subjects.find((s) => s.code === code) || null;
  }

  function getModuleStats(subject, mod) {
    const total = mod.topics.length;
    let done = 0;
    for (let i = 0; i < total; i++) {
      if (state.checked[topicKey(subject.code, mod.number, i)]) done++;
    }
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function getSubjectStats(subject) {
    let done = 0;
    let total = 0;
    let modulesDone = 0;
    for (const mod of subject.modules) {
      const m = getModuleStats(subject, mod);
      done += m.done;
      total += m.total;
      if (m.total > 0 && m.done === m.total) modulesDone++;
    }
    return {
      done,
      total,
      modulesDone,
      modulesTotal: subject.modules.length,
      pct: total ? Math.round((done / total) * 100) : 0
    };
  }

  function getSemesterStats() {
    let done = 0;
    let total = 0;
    let modulesDone = 0;
    let modulesTotal = 0;
    for (const s of DATA.subjects) {
      const st = getSubjectStats(s);
      done += st.done;
      total += st.total;
      modulesDone += st.modulesDone;
      modulesTotal += st.modulesTotal;
    }
    return {
      done,
      total,
      modulesDone,
      modulesTotal,
      pct: total ? Math.round((done / total) * 100) : 0
    };
  }

  function categoryClass(cat) {
    switch (cat.toLowerCase()) {
      case "core": return "cat-core";
      case "pbl": return "cat-pbl";
      case "elective": return "cat-elective";
      case "humanities": return "cat-humanities";
      case "lab": return "cat-lab";
      default: return "cat-core";
    }
  }

  function renderMarkdownSafe(text) {
    const escaped = escapeHtml(text || "");
    if (!escaped.trim()) {
      return '<p class="muted-text">Nothing here yet. Switch to Edit to jot down key formulas, derivations, or revision reminders.</p>';
    }
    const lines = escaped.split(/\r?\n/);
    let html = "";
    let inList = false;

    const inlineFormat = (line) =>
      line
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (inList) { html += "</ul>"; inList = false; }
        continue;
      }
      if (/^#{1,3}\s+/.test(line)) {
        if (inList) { html += "</ul>"; inList = false; }
        const content = line.replace(/^#{1,3}\s+/, "");
        html += `<h3>${inlineFormat(content)}</h3>`;
      } else if (/^[-*]\s+/.test(line)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += `<li>${inlineFormat(line.replace(/^[-*]\s+/, ""))}</li>`;
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${inlineFormat(line)}</p>`;
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  function highlightMatch(text, query) {
    const safeText = escapeHtml(text);
    const trimmed = query.trim();
    if (!trimmed) return safeText;
    const escapedRegex = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedRegex})`, "ig");
    return safeText.replace(regex, "<mark>$1</mark>");
  }

  function showToast(message, variant = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${variant === "success" ? "toast-success" : variant === "error" ? "toast-error" : ""}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      setTimeout(() => toast.remove(), 260);
    }, 2800);
  }
  window.showAppToast = showToast;

  /* --------------------------------------------------------------------------
     Theme Management
     -------------------------------------------------------------------------- */
  function applyTheme(theme) {
    const valid = theme === "light" ? "light" : "dark";
    state.theme = valid;
    el.html.setAttribute("data-theme", valid);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", valid === "dark" ? "#000000" : "#EDF2FA");
    if (el.themeToggleLabel) {
      el.themeToggleLabel.textContent = valid === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    }
  }

  function toggleTheme() {
    applyTheme(state.theme === "dark" ? "light" : "dark");
    saveState();
    showToast(`Switched to ${state.theme} mode`);
  }

  /* --------------------------------------------------------------------------
     Icons (Inline Crisp SVG)
     -------------------------------------------------------------------------- */
  const ICONS = {
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    youtube: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
    bulb: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    fileText: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    soundOn: `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>`,
    soundOff: `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>`
  };

  /* --------------------------------------------------------------------------
     Dashboard Rendering
     -------------------------------------------------------------------------- */
  const FILTERS = ["All", "Theory", "PBL", "Elective", "Labs"];

  function renderPortals() {
    el.portalsPills.innerHTML = DATA.portals
      .map(
        (p) => `
      <a class="portal-pill" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(p.description)}">
        <span>${escapeHtml(p.label)}</span>
        ${ICONS.external}
      </a>`
      )
      .join("");
  }

  function renderSemesterSummary() {
    const st = getSemesterStats();
    const circumference = 2 * Math.PI * 50; // r = 50
    const offset = circumference * (1 - st.pct / 100);
    el.semesterRingFill.style.strokeDasharray = String(circumference);
    el.semesterRingFill.style.strokeDashoffset = String(offset);
    el.semesterPercent.textContent = `${st.pct}%`;
    el.metricTopics.textContent = `${st.done} / ${st.total}`;
    el.metricModules.textContent = `${st.modulesDone} / ${st.modulesTotal}`;
    el.metricCredits.textContent = String(DATA.meta.totalCredits);
    el.metricSubjects.textContent = String(DATA.subjects.length);
  }

  function getFilteredSubjects() {
    if (state.activeFilter === "All") return DATA.subjects;
    return DATA.subjects.filter((s) => s.filterGroup === state.activeFilter);
  }

  function renderFilterChips() {
    el.filterChips.innerHTML = FILTERS.map((filter) => {
      const count =
        filter === "All"
          ? DATA.subjects.length
          : DATA.subjects.filter((s) => s.filterGroup === filter).length;
      const isActive = state.activeFilter === filter;
      return `
        <button type="button" class="filter-chip ${isActive ? "active" : ""}" role="tab" aria-selected="${isActive}" data-filter="${escapeHtml(filter)}">
          <span>${escapeHtml(filter)}</span>
          <span class="chip-count">${count}</span>
        </button>`;
    }).join("");
  }

  function renderSubjectsGrid() {
    const filtered = getFilteredSubjects();
    el.visibleSubjectCount.textContent = `${filtered.length} shown`;

    el.subjectsGrid.innerHTML = filtered
      .map((subject) => {
        const st = getSubjectStats(subject);
        const modLabel = subject.type === "lab" ? `${st.done}/${st.total} expts` : `${st.done}/${st.total} topics`;
        return `
        <button type="button" class="subject-card" data-open-subject="${escapeHtml(subject.code)}" data-accent="${escapeHtml(subject.accent)}">
          <div class="card-top-row">
            <span class="course-code-badge">${escapeHtml(subject.code)}</span>
            <span class="category-badge ${categoryClass(subject.category)}">${escapeHtml(subject.category)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(subject.title)}</h3>
          <div class="card-meta-row">
            <span class="card-meta-item"><strong class="mono">${subject.credits}</strong> Credits</span>
            <span aria-hidden="true">·</span>
            <span class="card-meta-item">${escapeHtml(subject.markSplit)}</span>
          </div>
          ${subject.note ? `<div class="card-note-chip">${escapeHtml(subject.note)}</div>` : ""}
          <div class="card-progress-section">
            <div class="card-progress-meta">
              <span class="card-progress-label">${modLabel}</span>
              <span class="card-progress-pct">${st.pct}%</span>
            </div>
            <div class="progress-bar-track" role="progressbar" aria-valuenow="${st.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(subject.title)} completion">
              <div class="progress-bar-fill ${st.pct === 100 ? "complete" : ""}" style="width: ${st.pct}%"></div>
            </div>
          </div>
        </button>`;
      })
      .join("");
  }

  function renderDashboard() {
    renderSemesterSummary();
    renderTodayClassesCard();
    renderFilterChips();
    renderSubjectsGrid();
  }

  /* --------------------------------------------------------------------------
     Timetable, Live Period Highlight & Attendance Tracker
     -------------------------------------------------------------------------- */
  function timeStrToMinutes(hhmm) {
    if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return 0;
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }

  function formatTime12h(hhmm) {
    if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm || "";
    const [hStr, mStr] = hhmm.split(":");
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${mStr} ${suffix}`;
  }

  function getSlotTimeRange(slot) {
    const startKey = `P${slot.startPeriod}`;
    const endKey = `P${slot.startPeriod + slot.span - 1}`;
    const s = state.timings[startKey] || DATA.timetable.defaultTimings[startKey];
    const e = state.timings[endKey] || DATA.timetable.defaultTimings[endKey];
    return {
      start: s.start,
      end: e.end,
      label: slot.span > 1 ? `P${slot.startPeriod}–P${slot.startPeriod + slot.span - 1}` : `P${slot.startPeriod}`
    };
  }

  function getSlotLiveState(day, slot, nowDate = new Date()) {
    const actualDay = getWeekdayCode(nowDate);
    if (!actualDay || actualDay !== day) return null;

    const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
    const { start, end } = getSlotTimeRange(slot);
    const sMin = timeStrToMinutes(start);
    const eMin = timeStrToMinutes(end);
    if (nowMin >= sMin && nowMin < eMin) return "current";

    // Determine "next": first slot starting after nowMin on today's schedule
    const daySlots = getEffectiveSchedule()[day] || [];
    const nextSlot = daySlots.find((cand) => timeStrToMinutes(getSlotTimeRange(cand).start) > nowMin);
    if (nextSlot && nextSlot.id === slot.id) return "next";
    return null;
  }

  function getSlotDisplayInfo(slot) {
    if (slot.kind === "mh") {
      if (state.mhAsFree) {
        return {
          codeText: "FREE",
          titleText: "Free / Self-Study Slot",
          colorClass: "subj-free",
          jumpCode: null,
          labBatchLabel: null
        };
      }
      return {
        codeText: "M/H",
        titleText: "Honours: Linear Algebra for Communication",
        colorClass: "subj-mh",
        jumpCode: null,
        labBatchLabel: null
      };
    }

    if (slot.kind === "free") {
      return {
        codeText: "FREE",
        titleText: slot.title || "Free / Break Slot",
        colorClass: "subj-free",
        jumpCode: null,
        labBatchLabel: null
      };
    }

    if (slot.kind === "activity") {
      return {
        codeText: "A",
        titleText: slot.title,
        colorClass: "subj-activity",
        jumpCode: null,
        labBatchLabel: null
      };
    }

    if (slot.kind === "lab") {
      if (state.labBatch === "batch1" && slot.batch1) {
        const isLic = slot.batch1 === "PCECL407";
        return {
          codeText: slot.batch1,
          titleText: isLic ? "Linear Integrated Circuits Lab" : "Microcontrollers Lab",
          colorClass: "subj-lab",
          jumpCode: slot.batch1,
          labBatchLabel: "Batch 1"
        };
      }
      if (state.labBatch === "batch2" && slot.batch2) {
        const isLic = slot.batch2 === "PCECL407";
        return {
          codeText: slot.batch2,
          titleText: isLic ? "Linear Integrated Circuits Lab" : "Microcontrollers Lab",
          colorClass: "subj-lab",
          jumpCode: slot.batch2,
          labBatchLabel: "Batch 2"
        };
      }
      return {
        codeText: "PCECL407 / 408",
        titleText: "LIC Lab / Microcontroller Lab",
        colorClass: "subj-lab",
        jumpCode: null,
        labBatchLabel: "Both Batches"
      };
    }

    const colorMap = {
      PCECT402: "subj-pcect402",
      PCECT403: "subj-pcect403",
      PBECT404: "subj-pbect404",
      GBMAT401: "subj-gbmat401",
      PEECT411: "subj-peect411",
      UCHUT347: "subj-uchut347"
    };
    return {
      codeText: slot.display || slot.code,
      titleText: slot.title,
      colorClass: colorMap[slot.code] || "subj-pcect402",
      jumpCode: slot.code,
      labBatchLabel: null
    };
  }

  function findSlotById(slotId) {
    const sched = getEffectiveSchedule();
    for (const day of getEffectiveDays()) {
      const found = (sched[day] || []).find((s) => s.id === slotId);
      if (found) return { day, slot: found };
    }
    return null;
  }

  function getAttendanceStatus(dateStr, slotId) {
    const dayLog = state.attendance[dateStr];
    return dayLog && dayLog[slotId] ? dayLog[slotId] : null;
  }

  function setAttendanceStatus(dateStr, slotId, status) {
    if (!dateStr || !slotId) return;
    if (!state.attendance[dateStr]) state.attendance[dateStr] = {};

    if (state.attendance[dateStr][slotId] === status) {
      delete state.attendance[dateStr][slotId];
      if (Object.keys(state.attendance[dateStr]).length === 0) {
        delete state.attendance[dateStr];
      }
    } else {
      state.attendance[dateStr][slotId] = status;
    }
    saveState();

    // Re-render affected components
    renderTodayClassesCard();
    if (currentView === "timetable") {
      renderTimetableGridDesktop();
      renderTimetableMobile();
      renderDailyTrackerPanel();
      renderAttendanceSummary();
    }
  }

  function getTrackableSubjectCodesForSlot(slot) {
    if (slot.kind === "subject") return [slot.code];
    if (slot.kind === "lab") {
      if (state.labBatch === "batch1" && slot.batch1) return [slot.batch1];
      if (state.labBatch === "batch2" && slot.batch2) return [slot.batch2];
      return ["PCECL407", "PCECL408"];
    }
    return [];
  }

  function computeAttendanceStats() {
    const bySubject = {};
    for (const s of DATA.subjects) {
      bySubject[s.code] = { present: 0, missed: 0, total: 0, pct: null, level: "none" };
    }

    let overallPresent = 0;
    let overallMissed = 0;

    for (const [, dayLog] of Object.entries(state.attendance || {})) {
      if (!dayLog || typeof dayLog !== "object") continue;
      for (const [slotId, status] of Object.entries(dayLog)) {
        if (status !== "present" && status !== "missed") continue;
        const found = findSlotById(slotId);
        if (!found) continue;
        const codes = getTrackableSubjectCodesForSlot(found.slot);
        if (!codes.length) continue;

        if (status === "present") overallPresent++;
        else overallMissed++;

        for (const code of codes) {
          if (!bySubject[code]) continue;
          if (status === "present") bySubject[code].present++;
          else bySubject[code].missed++;
        }
      }
    }

    for (const code of Object.keys(bySubject)) {
      const rec = bySubject[code];
      rec.total = rec.present + rec.missed;
      if (rec.total > 0) {
        rec.pct = Math.round((rec.present / rec.total) * 100);
        rec.level = rec.pct >= 80 ? "safe" : rec.pct >= 75 ? "warn" : "low";
      }
    }

    const overallTotal = overallPresent + overallMissed;
    const overallPct = overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 100) : null;
    return {
      bySubject,
      overallPresent,
      overallMissed,
      overallTotal,
      overallPct
    };
  }

  function renderTodayClassesCard() {
    const now = new Date();
    const actualDay = getWeekdayCode(now);
    const isWeekend = !actualDay;
    const todayISO = getTodayLocalISO();
    const days = getEffectiveDays();
    const schedule = getEffectiveSchedule();
    const viewingDay = days.includes(selectedTodayDay) ? selectedTodayDay : "MON";
    const isViewingActualToday = actualDay === viewingDay;

    if (isWeekend && viewingDay === "MON") {
      el.todayClassesHeading.textContent = "Weekend — Upcoming Monday Schedule";
      el.todayStatusBadge.textContent = "Weekend";
      el.todayStatusBadge.className = "today-status-pill weekend";
    } else if (isViewingActualToday) {
      el.todayClassesHeading.textContent = `Today's Classes (${getDayDisplayName(viewingDay)})`;
      el.todayStatusBadge.textContent = `LIVE · ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
      el.todayStatusBadge.className = "today-status-pill live";
    } else {
      el.todayClassesHeading.textContent = `${getDayDisplayName(viewingDay)} Schedule`;
      el.todayStatusBadge.textContent = isWeekend ? "Weekend Preview" : "Preview";
      el.todayStatusBadge.className = "today-status-pill";
    }

    el.todayDayPills.innerHTML = days
      .map(
        (d) => `
      <button type="button" class="day-mini-pill ${d === viewingDay ? "active" : ""}" role="tab" aria-selected="${d === viewingDay}" data-today-day="${d}">
        ${d}
      </button>`
      )
      .join("");

    const slots = schedule[viewingDay] || [];
    el.todaySlotsGrid.innerHTML = slots
      .map((slot) => {
        const range = getSlotTimeRange(slot);
        const liveState = getSlotLiveState(viewingDay, slot, now);
        const info = getSlotDisplayInfo(slot);
        const att = isViewingActualToday ? getAttendanceStatus(todayISO, slot.id) : null;

        const tagHtml =
          liveState === "current"
            ? `<span class="slot-live-tag now">Now</span>`
            : liveState === "next"
            ? `<span class="slot-live-tag next">Next</span>`
            : info.labBatchLabel
            ? `<span class="slot-period-badge">${escapeHtml(info.labBatchLabel)}</span>`
            : "";

        const actionContent =
          slot.kind === "lab" && state.labBatch === "both"
            ? `<div>
                 <div class="slot-code-text">${escapeHtml(info.codeText)}</div>
                 <div class="slot-name-text">${escapeHtml(info.titleText)}</div>
                 <div class="tt-lab-jump-row">
                   <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL407">LIC Lab</button>
                   <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL408">MC Lab</button>
                 </div>
               </div>`
            : `<button type="button" class="slot-subject-btn" ${info.jumpCode ? `data-jump-subject="${escapeHtml(info.jumpCode)}"` : "disabled"}>
                 <span class="slot-code-text">${escapeHtml(info.codeText)}</span>
                 <span class="slot-name-text">${escapeHtml(info.titleText)}</span>
               </button>`;

        const attBarHtml = isViewingActualToday
          ? `<div class="slot-att-bar">
               <span class="slot-att-label">${att === "present" ? "Attended" : att === "missed" ? "Missed" : att === "free" ? "Free" : "Log"}</span>
               <div class="att-btn-group">
                 <button type="button" class="att-mini-btn ${att === "present" ? "active-present" : ""}" data-att-date="${todayISO}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="present" title="Mark Attended" aria-label="Mark Attended">✓</button>
                 <button type="button" class="att-mini-btn ${att === "missed" ? "active-missed" : ""}" data-att-date="${todayISO}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="missed" title="Mark Missed" aria-label="Mark Missed">✕</button>
                 <button type="button" class="att-mini-btn ${att === "free" ? "active-free" : ""}" data-att-date="${todayISO}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="free" title="Free / No Class" aria-label="Mark Free or No Class">—</button>
               </div>
             </div>`
          : "";

        return `
        <div class="today-slot-card ${info.colorClass} ${liveState === "current" ? "is-current" : liveState === "next" ? "is-next" : ""}">
          <div class="today-slot-top">
            <span class="slot-period-badge">${escapeHtml(range.label)}</span>
            ${tagHtml}
          </div>
          <div class="slot-time-range">${escapeHtml(formatTime12h(range.start))} – ${escapeHtml(formatTime12h(range.end))}</div>
          ${actionContent}
          ${attBarHtml}
        </div>`;
      })
      .join("");
  }

  function renderTimetableView() {
    const now = new Date();
    el.ttLiveClockPill.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    // Sync Lab Batch control
    el.labBatchControl.querySelectorAll("[data-lab-batch]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lab-batch") === state.labBatch);
    });

    // Sync M/H toggle
    el.mhModeToggleBtn.classList.toggle("is-free", state.mhAsFree);
    el.mhModeToggleBtn.setAttribute("aria-pressed", String(state.mhAsFree));
    el.mhModeToggleLabel.textContent = state.mhAsFree
      ? "Free / Self-Study Slot"
      : "Honours: Linear Algebra for Communication";

    if (el.attendanceDateInput.value !== selectedAttendanceDate) {
      el.attendanceDateInput.value = selectedAttendanceDate;
    }

    renderTimetableGridDesktop();
    renderTimetableMobile();
    renderDailyTrackerPanel();
    renderAttendanceSummary();
  }

  function renderTimetableGridDesktop() {
    const now = new Date();
    const actualDay = getWeekdayCode(now);
    const t = state.timings;
    const stats = computeAttendanceStats();

    const thead = `
      <thead>
        <tr>
          <th class="tt-th-day">Day</th>
          <th>P1<span class="tt-th-time">${escapeHtml(t.P1.start)}–${escapeHtml(t.P1.end)}</span></th>
          <th>P2<span class="tt-th-time">${escapeHtml(t.P2.start)}–${escapeHtml(t.P2.end)}</span></th>
          <th>P3<span class="tt-th-time">${escapeHtml(t.P3.start)}–${escapeHtml(t.P3.end)}</span></th>
          <th class="tt-th-lunch">Lunch<span class="tt-th-time">${escapeHtml(t.LUNCH.start)}–${escapeHtml(t.LUNCH.end)}</span></th>
          <th>P4<span class="tt-th-time">${escapeHtml(t.P4.start)}–${escapeHtml(t.P4.end)}</span></th>
          <th>P5<span class="tt-th-time">${escapeHtml(t.P5.start)}–${escapeHtml(t.P5.end)}</span></th>
          <th>P6<span class="tt-th-time">${escapeHtml(t.P6.start)}–${escapeHtml(t.P6.end)}</span></th>
        </tr>
      </thead>`;

    const days = getEffectiveDays();
    const schedule = getEffectiveSchedule();
    const rows = days
      .map((day, rowIdx) => {
        const slots = schedule[day] || [];
        let cellsHtml = `<td class="tt-day-cell ${actualDay === day ? "is-today" : ""}">${day}</td>`;
        let lunchInserted = false;

        for (const slot of slots) {
          if (!lunchInserted && slot.startPeriod >= 4) {
            lunchInserted = true;
            if (rowIdx === 0) {
              cellsHtml += `<td class="tt-lunch-col" rowspan="${days.length}"><span class="tt-lunch-text">Lunch Break · ${escapeHtml(t.LUNCH.start)}–${escapeHtml(t.LUNCH.end)}</span></td>`;
            }
          }

          const info = getSlotDisplayInfo(slot);
          const liveState = getSlotLiveState(day, slot, now);
          const attRec = info.jumpCode ? stats.bySubject[info.jumpCode] : null;
          const attBadge =
            attRec && attRec.pct !== null
              ? `<span class="tt-att-dot ${attRec.level}">${attRec.pct}%</span>`
              : "";

          const range = getSlotTimeRange(slot);
          const spanAttr = slot.span > 1 ? `colspan="${slot.span}"` : "";

          if (slot.kind === "lab" && state.labBatch === "both") {
            cellsHtml += `
              <td class="tt-cell ${info.colorClass}" ${spanAttr}>
                <div class="tt-pill ${liveState === "current" ? "is-current" : ""}">
                  <div class="tt-pill-top">
                    <span class="tt-pill-code">${escapeHtml(info.codeText)}</span>
                    ${liveState === "current" ? `<span class="slot-live-tag now">Now</span>` : `<span class="slot-period-badge">${slot.span} hrs</span>`}
                  </div>
                  <div class="tt-pill-name">${escapeHtml(info.titleText)}</div>
                  <div class="tt-lab-jump-row">
                    <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL407">LIC Lab</button>
                    <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL408">MC Lab</button>
                  </div>
                </div>
              </td>`;
          } else {
            cellsHtml += `
              <td class="tt-cell ${info.colorClass}" ${spanAttr}>
                <button type="button" class="tt-pill ${liveState === "current" ? "is-current" : ""}" ${info.jumpCode ? `data-jump-subject="${escapeHtml(info.jumpCode)}"` : "disabled"}>
                  <div class="tt-pill-top">
                    <span class="tt-pill-code">${escapeHtml(info.codeText)}</span>
                    ${liveState === "current" ? `<span class="slot-live-tag now">Now</span>` : attBadge}
                  </div>
                  <div class="tt-pill-name">${escapeHtml(info.titleText)}</div>
                  ${slot.span > 1 || info.labBatchLabel ? `<div class="tt-pill-sub">${escapeHtml(info.labBatchLabel ? `${info.labBatchLabel} · ` : "")}${escapeHtml(range.start)}–${escapeHtml(range.end)}</div>` : ""}
                </button>
              </td>`;
          }
        }

        return `<tr>${cellsHtml}</tr>`;
      })
      .join("");

    el.ttDesktopGrid.innerHTML = `<table class="tt-table">${thead}<tbody>${rows}</tbody></table>`;
  }

  function renderTimetableMobile() {
    const now = new Date();
    const days = getEffectiveDays();
    const schedule = getEffectiveSchedule();
    const activeDay = days.includes(selectedMobileTtDay) ? selectedMobileTtDay : "MON";
    el.ttMobileTabs.style.gridTemplateColumns = `repeat(${days.length}, 1fr)`;
    el.ttMobileTabs.innerHTML = days
      .map(
        (d) => `
      <button type="button" class="tt-mobile-tab ${d === activeDay ? "active" : ""}" role="tab" aria-selected="${d === activeDay}" data-mobile-tt-day="${d}">
        ${d}
      </button>`
      )
      .join("");

    const slots = schedule[activeDay] || [];
    let lunchAdded = false;
    let html = "";

    for (const slot of slots) {
      if (!lunchAdded && slot.startPeriod >= 4) {
        lunchAdded = true;
        html += `<div class="tt-mobile-lunch">Lunch Break · ${escapeHtml(formatTime12h(state.timings.LUNCH.start))} – ${escapeHtml(formatTime12h(state.timings.LUNCH.end))}</div>`;
      }

      const range = getSlotTimeRange(slot);
      const info = getSlotDisplayInfo(slot);
      const liveState = getSlotLiveState(activeDay, slot, now);

      html += `
      <div class="today-slot-card ${info.colorClass} ${liveState === "current" ? "is-current" : liveState === "next" ? "is-next" : ""}">
        <div class="today-slot-top">
          <span class="slot-period-badge">${escapeHtml(range.label)} · ${escapeHtml(formatTime12h(range.start))}–${escapeHtml(formatTime12h(range.end))}</span>
          ${liveState === "current" ? `<span class="slot-live-tag now">Now</span>` : liveState === "next" ? `<span class="slot-live-tag next">Next</span>` : ""}
        </div>
        ${
          slot.kind === "lab" && state.labBatch === "both"
            ? `<div>
                 <div class="slot-code-text">${escapeHtml(info.codeText)}</div>
                 <div class="slot-name-text">${escapeHtml(info.titleText)}</div>
                 <div class="tt-lab-jump-row">
                   <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL407">LIC Lab</button>
                   <button type="button" class="tt-lab-mini-link" data-jump-subject="PCECL408">MC Lab</button>
                 </div>
               </div>`
            : `<button type="button" class="slot-subject-btn" ${info.jumpCode ? `data-jump-subject="${escapeHtml(info.jumpCode)}"` : "disabled"}>
                 <span class="slot-code-text">${escapeHtml(info.codeText)}</span>
                 <span class="slot-name-text">${escapeHtml(info.titleText)}</span>
               </button>`
        }
      </div>`;
    }

    el.ttMobileList.innerHTML = html;
  }

  function renderDailyTrackerPanel() {
    const [y, m, d] = selectedAttendanceDate.split("-").map(Number);
    const parsedDate = new Date(y, (m || 1) - 1, d || 1);
    const dayCode = getWeekdayCode(parsedDate);
    const isToday = selectedAttendanceDate === getTodayLocalISO();

    el.trackTodayTitle.textContent = dayCode
      ? `${isToday ? "Track Today" : "Log"} · ${getDayDisplayName(dayCode)}`
      : "Weekend (No Classes)";

    if (!dayCode) {
      el.trackSlotsList.innerHTML = `<div class="muted-text" style="padding:14px;border:1px dashed var(--border-strong);border-radius:var(--radius-md);text-align:center;">No regular classes scheduled on ${parsedDate.toLocaleDateString([], { weekday: "long" })}. Pick a weekday date above to log attendance.</div>`;
      return;
    }

    const slots = getEffectiveSchedule()[dayCode] || [];
    el.trackSlotsList.innerHTML = slots
      .map((slot) => {
        const range = getSlotTimeRange(slot);
        const info = getSlotDisplayInfo(slot);
        const att = getAttendanceStatus(selectedAttendanceDate, slot.id);

        return `
        <div class="track-row ${info.colorClass}">
          <div class="track-row-info">
            <div class="track-row-top">
              <span class="slot-code-text">${escapeHtml(info.codeText)}</span>
              <span class="track-row-time">${escapeHtml(range.label)} · ${escapeHtml(range.start)}–${escapeHtml(range.end)}</span>
            </div>
            <div class="track-row-title">${escapeHtml(info.titleText)}</div>
          </div>
          <div class="track-actions">
            <button type="button" class="track-btn ${att === "present" ? "active-present" : ""}" data-att-date="${selectedAttendanceDate}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="present" title="Attended" aria-label="Attended">✓</button>
            <button type="button" class="track-btn ${att === "missed" ? "active-missed" : ""}" data-att-date="${selectedAttendanceDate}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="missed" title="Missed" aria-label="Missed">✕</button>
            <button type="button" class="track-btn ${att === "free" ? "active-free" : ""}" data-att-date="${selectedAttendanceDate}" data-att-slot="${escapeHtml(slot.id)}" data-att-val="free" title="Free / No Class" aria-label="Free or No Class">—</button>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderAttendanceSummary() {
    const stats = computeAttendanceStats();
    el.overallAttendancePill.textContent =
      stats.overallPct !== null
        ? `Overall ${stats.overallPct}% (${stats.overallPresent}/${stats.overallTotal})`
        : "No logs yet";

    el.attendanceSummaryList.innerHTML = DATA.subjects
      .map((subj) => {
        const rec = stats.bySubject[subj.code];
        const badgeText = rec.pct !== null ? `${rec.pct}%` : "—";
        const metaText = rec.total > 0 ? `${rec.present}/${rec.total} attended` : "No logs";
        const width = rec.pct !== null ? rec.pct : 0;

        return `
        <div class="att-summary-item">
          <div class="att-summary-top">
            <div class="att-summary-left">
              <span class="course-code-badge" style="font-size:0.7rem;padding:2px 7px;">${escapeHtml(subj.code)}</span>
              <span class="att-summary-name">${escapeHtml(subj.shortTitle)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="muted-text" style="font-size:0.72rem;">${metaText}</span>
              <span class="att-badge ${rec.level}">${badgeText}</span>
            </div>
          </div>
          <div class="progress-bar-track" style="height:5px;">
            <div class="progress-bar-fill att-bar-fill ${rec.level}" style="width:${width}%"></div>
          </div>
        </div>`;
      })
      .join("");
  }

  function openTimingsModal() {
    const keys = ["P1", "P2", "P3", "LUNCH", "P4", "P5", "P6"];
    el.timingsFormRows.innerHTML = keys
      .map((key) => {
        const item = state.timings[key] || DATA.timetable.defaultTimings[key];
        const isLunch = key === "LUNCH";
        return `
        <div class="timing-row">
          <span class="timing-row-label ${isLunch ? "lunch" : ""}">${escapeHtml(item.label)}</span>
          <input type="time" name="${key}_start" value="${escapeHtml(item.start)}" required aria-label="${escapeHtml(item.label)} start time" />
          <span class="timing-sep">to</span>
          <input type="time" name="${key}_end" value="${escapeHtml(item.end)}" required aria-label="${escapeHtml(item.label)} end time" />
        </div>`;
      })
      .join("");
    openModal(el.timingsModal);
  }

  /* --------------------------------------------------------------------------
     Full Interactive Timetable Editor (Cloud Synced)
     -------------------------------------------------------------------------- */
  const TT_PRESETS = [
    { value: "PCECT402", label: "PCECT402 — Signals and Systems", code: "PCECT402", display: "PCECT402", title: "Signals and Systems", kind: "subject" },
    { value: "PCECT403", label: "PCECT403 — Linear Integrated Circuits", code: "PCECT403", display: "PCECT403", title: "Linear Integrated Circuits", kind: "subject" },
    { value: "PBECT404", label: "PBECT404 — Microcontrollers", code: "PBECT404", display: "PBECT404", title: "Microcontrollers", kind: "subject" },
    { value: "GBMAT401", label: "GBMAT401 — MATHS (Mathematics 4)", code: "GBMAT401", display: "MATHS", title: "Mathematics for Electrical Science 4", kind: "subject" },
    { value: "PEECT411", label: "PEECT411 — Instrumentation", code: "PEECT411", display: "PEECT411", title: "Instrumentation", kind: "subject" },
    { value: "UCHUT347", label: "UCHUT347 — Ethics & Sustainability", code: "UCHUT347", display: "UCHUT347", title: "Engineering Ethics & Sustainable Development", kind: "subject" },
    { value: "PCECL407", label: "PCECL407 — LIC Lab", code: "PCECL407", display: "PCECL407", title: "Linear Integrated Circuits Lab", kind: "subject" },
    { value: "PCECL408", label: "PCECL408 — Microcontrollers Lab", code: "PCECL408", display: "PCECL408", title: "Microcontrollers Lab", kind: "subject" },
    { value: "PCECL407/PCECL408", label: "PCECL407/PCECL408 — Combined Lab", code: "PCECL407/PCECL408", display: "PCECL407/PCECL408", title: "LIC Lab / Microcontroller Lab", kind: "lab", batch1: "PCECL407", batch2: "PCECL408" },
    { value: "A", label: "A — Advisory / Activity Hour", code: "A", display: "A", title: "Advisory / Activity Hour", kind: "activity" },
    { value: "M/H", label: "M/H — Minor / Honours", code: "M/H", display: "M/H", title: "Minor / Honours — Linear Algebra for Communication", kind: "mh" },
    { value: "FREE", label: "Free / Break Slot", code: "FREE", display: "FREE", title: "Free / Break Slot", kind: "free" },
    { value: "CUSTOM", label: "Custom Subject Code & Title…", code: "", display: "", title: "", kind: "subject" }
  ];

  let ttDraft = null;
  let ttEditorDay = "MON";
  let ttResetConfirmArmed = false;
  let ttResetConfirmTimer = null;

  function cloneEffectiveScheduleToDraft() {
    const eff = getEffectiveSchedule();
    const draftSchedule = {};
    for (const d of ALL_WEEK_DAYS) {
      const arr = Array.isArray(eff[d]) ? eff[d] : [];
      draftSchedule[d] = JSON.parse(JSON.stringify(arr));
    }
    return {
      enableSaturday: Boolean(state.customTimetable && state.customTimetable.enableSaturday),
      schedule: draftSchedule
    };
  }

  function recomputeDayPeriods(day, slots) {
    let cursor = 1;
    return slots.map((slot) => {
      const span = Math.min(3, Math.max(1, Number(slot.span) || 1));
      const startPeriod = cursor;
      cursor += span;
      const suffix = span > 1 ? `P${startPeriod}-${startPeriod + span - 1}` : `P${startPeriod}`;
      return {
        ...slot,
        id: `${day}-${suffix}`,
        startPeriod,
        span
      };
    });
  }

  function getPresetValueForSlot(slot) {
    if (slot.kind === "lab") return "PCECL407/PCECL408";
    if (slot.kind === "mh") return "M/H";
    if (slot.kind === "activity") return "A";
    if (slot.kind === "free") return "FREE";
    const found = TT_PRESETS.find((p) => p.value === slot.code && p.kind === "subject");
    return found ? found.value : "CUSTOM";
  }

  function openTimetableEditor() {
    ttDraft = cloneEffectiveScheduleToDraft();
    ttEditorDay = ttDraft.enableSaturday || selectedMobileTtDay !== "SAT" ? selectedMobileTtDay : "MON";
    ttResetConfirmArmed = false;
    el.ttEditorResetBtn.textContent = "Reset to Default S4 ECE-B";
    el.ttEditorError.hidden = true;
    renderTimetableEditor();
    openModal(el.timetableEditorModal);
  }

  function renderTimetableEditor() {
    if (!ttDraft) return;
    const days = ttDraft.enableSaturday ? ALL_WEEK_DAYS : ["MON", "TUE", "WED", "THU", "FRI"];
    if (!days.includes(ttEditorDay)) ttEditorDay = "MON";

    el.ttEnableSatCheckbox.checked = ttDraft.enableSaturday;
    el.ttEditorDayTabs.innerHTML = days
      .map(
        (d) => `<button type="button" class="tt-editor-day-tab ${d === ttEditorDay ? "active" : ""}" data-editor-day="${d}" role="tab" aria-selected="${d === ttEditorDay}">${d}</button>`
      )
      .join("");

    const daySlots = ttDraft.schedule[ttEditorDay] || [];
    const normalized = recomputeDayPeriods(ttEditorDay, daySlots);
    ttDraft.schedule[ttEditorDay] = normalized;
    const totalSpan = normalized.reduce((sum, s) => sum + s.span, 0);

    el.ttEditorBudgetText.textContent = `${totalSpan} / 6 periods assigned`;
    el.ttEditorBudgetText.style.color = totalSpan > 6 ? "var(--rose)" : totalSpan === 6 ? "var(--emerald)" : "var(--text-secondary)";
    el.ttEditorAddSlotBtn.disabled = totalSpan >= 6;

    if (!normalized.length) {
      el.ttEditorSlotsList.innerHTML = `<div class="muted-text" style="text-align:center;padding:18px;border:1px dashed var(--border-strong);border-radius:12px;">No slots for ${ttEditorDay}. Click <strong>+ Add Slot</strong> to schedule classes.</div>`;
    } else {
      el.ttEditorSlotsList.innerHTML = normalized
        .map((slot, idx) => {
          const presetVal = getPresetValueForSlot(slot);
          const pLabel = slot.span > 1 ? `P${slot.startPeriod}–${slot.startPeriod + slot.span - 1}` : `P${slot.startPeriod}`;
          const optionsHtml = TT_PRESETS.map(
            (p) => `<option value="${escapeHtml(p.value)}" ${p.value === presetVal ? "selected" : ""}>${escapeHtml(p.label)}</option>`
          ).join("");
          return `
          <div class="tt-editor-slot-row" data-slot-idx="${idx}">
            <div class="tt-editor-slot-main">
              <span class="tt-editor-period-tag">${pLabel}</span>
              <select class="form-select" data-slot-preset="${idx}" aria-label="Select subject for ${pLabel}">${optionsHtml}</select>
              <select class="form-select" data-slot-span="${idx}" aria-label="Duration for ${pLabel}">
                <option value="1" ${slot.span === 1 ? "selected" : ""}>1 period</option>
                <option value="2" ${slot.span === 2 ? "selected" : ""}>2 periods</option>
                <option value="3" ${slot.span === 3 ? "selected" : ""}>3 periods</option>
              </select>
              <div class="tt-editor-slot-controls">
                <button type="button" class="icon-btn icon-btn-sm" data-slot-move="-1" data-slot-idx="${idx}" ${idx === 0 ? "disabled" : ""} title="Move Up" aria-label="Move Up">↑</button>
                <button type="button" class="icon-btn icon-btn-sm" data-slot-move="1" data-slot-idx="${idx}" ${idx === normalized.length - 1 ? "disabled" : ""} title="Move Down" aria-label="Move Down">↓</button>
                <button type="button" class="icon-btn icon-btn-sm" data-slot-delete="${idx}" title="Remove Slot" aria-label="Remove Slot">✕</button>
              </div>
            </div>
            ${
              presetVal === "CUSTOM"
                ? `<div class="tt-editor-custom-fields">
                     <input type="text" class="form-input mono" data-custom-code="${idx}" value="${escapeHtml(slot.display || slot.code || "")}" placeholder="Code (e.g. EXTRA)" maxlength="18" />
                     <input type="text" class="form-input" data-custom-title="${idx}" value="${escapeHtml(slot.title || "")}" placeholder="Subject title (e.g. Seminar / Club)" maxlength="60" />
                   </div>`
                : ""
            }
          </div>`;
        })
        .join("");
    }

    if (totalSpan > 6) {
      el.ttEditorError.textContent = `${ttEditorDay} exceeds 6 periods (${totalSpan} / 6). Shorten or remove a slot before saving.`;
      el.ttEditorError.hidden = false;
    } else {
      el.ttEditorError.hidden = true;
    }
  }

  /* --------------------------------------------------------------------------
     View Switching, Floating Liquid-Glass Dock & Slide Animation
     -------------------------------------------------------------------------- */
  function updateHeaderNavState(active) {
    const isTT = active === "timetable";
    const isSubject = active === "subject";
    if (el.bottomDock) {
      const prevIdx = el.bottomDock.getAttribute("data-active-index");
      const nextIdx = isTT ? "1" : "0";
      el.bottomDock.setAttribute("data-active-index", nextIdx);
      if (prevIdx !== nextIdx && el.dockLiquidThumb) {
        el.dockLiquidThumb.classList.remove("stretch-pulse");
        void el.dockLiquidThumb.offsetWidth;
        el.dockLiquidThumb.classList.add("stretch-pulse");
      }
    }
    if (el.dockDashboardBtn) {
      el.dockDashboardBtn.classList.toggle("active", !isTT);
      if (!isTT) el.dockDashboardBtn.setAttribute("aria-current", "page");
      else el.dockDashboardBtn.removeAttribute("aria-current");
    }
    if (el.dockTimetableBtn) {
      el.dockTimetableBtn.classList.toggle("active", isTT);
      if (isTT) el.dockTimetableBtn.setAttribute("aria-current", "page");
      else el.dockTimetableBtn.removeAttribute("aria-current");
    }
    if (el.floatingDockShell) {
      el.floatingDockShell.classList.toggle("dock-hidden", isSubject);
    }
  }

  function applyViewSlideAnim(viewEl, animClass) {
    viewEl.classList.remove("slide-in-from-left", "slide-in-from-right", "fade-in-up");
    void viewEl.offsetWidth;
    if (animClass) viewEl.classList.add(animClass);
  }

  function showDashboard(updateHash = true) {
    const prevView = currentView;
    currentView = "dashboard";
    currentSubjectCode = null;
    el.subjectView.hidden = true;
    el.subjectView.classList.remove("view-active");
    el.timetableView.hidden = true;
    el.timetableView.classList.remove("view-active");
    el.dashboardView.hidden = false;
    el.dashboardView.classList.add("view-active");
    applyViewSlideAnim(el.dashboardView, prevView === "timetable" ? "slide-in-from-left" : prevView === "subject" ? "fade-in-up" : "");
    updateHeaderNavState("dashboard");
    renderDashboard();
    if (updateHash) history.replaceState(null, "", "#dashboard");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showTimetable(updateHash = true) {
    const prevView = currentView;
    currentView = "timetable";
    currentSubjectCode = null;
    el.dashboardView.hidden = true;
    el.dashboardView.classList.remove("view-active");
    el.subjectView.hidden = true;
    el.subjectView.classList.remove("view-active");
    el.timetableView.hidden = false;
    el.timetableView.classList.add("view-active");
    applyViewSlideAnim(el.timetableView, prevView === "dashboard" ? "slide-in-from-right" : prevView === "subject" ? "fade-in-up" : "");
    updateHeaderNavState("timetable");
    renderTimetableView();
    if (updateHash) history.replaceState(null, "", "#timetable");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openSubject(code, moduleNumber = 1, updateHash = true) {
    const subject = getSubject(code);
    if (!subject) {
      showDashboard(updateHash);
      return;
    }
    if (currentView === "dashboard" || currentView === "timetable") {
      lastParentView = currentView;
    }
    currentView = "subject";
    currentSubjectCode = subject.code;
    const validMod = subject.modules.some((m) => m.number === moduleNumber)
      ? moduleNumber
      : subject.modules[0].number;
    currentModuleNum = validMod;

    el.dashboardView.hidden = true;
    el.dashboardView.classList.remove("view-active");
    el.timetableView.hidden = true;
    el.timetableView.classList.remove("view-active");
    el.subjectView.hidden = false;
    el.subjectView.classList.add("view-active");
    applyViewSlideAnim(el.subjectView, "fade-in-up");
    updateHeaderNavState("subject");

    renderSubjectView(subject);
    if (updateHash) history.replaceState(null, "", `#subject/${subject.code}/m${validMod}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleInitialHash() {
    const hash = window.location.hash || "";
    if (hash === "#timetable") {
      showTimetable(false);
      return;
    }
    const match = hash.match(/^#subject\/([A-Z0-9]+)(?:\/m(\d+))?$/i);
    if (match) {
      const code = match[1].toUpperCase();
      const mod = match[2] ? parseInt(match[2], 10) : 1;
      if (getSubject(code)) {
        openSubject(code, mod, false);
        return;
      }
    }
    showDashboard(false);
  }

  /* --------------------------------------------------------------------------
     Subject Deep-Dive Rendering
     -------------------------------------------------------------------------- */
  function renderSubjectView(subject) {
    // Switcher pills
    el.subjectSwitcher.innerHTML = DATA.subjects
      .map(
        (s) => `
      <button type="button" class="switcher-pill ${s.code === subject.code ? "active" : ""}" data-switch-subject="${escapeHtml(s.code)}" title="${escapeHtml(s.title)}">
        ${escapeHtml(s.code)}
      </button>`
      )
      .join("");

    renderSubjectHeader(subject);
    renderModuleTabs(subject);
    renderActiveModulePanel(subject);
  }

  function renderSubjectHeader(subject) {
    const st = getSubjectStats(subject);
    const unitLabel = subject.type === "lab" ? "experiments" : "topics";

    el.subjectHeaderCard.innerHTML = `
      <div class="sh-top">
        <div class="sh-left">
          <div class="sh-badges">
            <span class="course-code-badge">${escapeHtml(subject.code)}</span>
            <span class="category-badge ${categoryClass(subject.category)}">${escapeHtml(subject.category)}</span>
            ${subject.note ? `<span class="card-note-chip" style="margin:0;">${escapeHtml(subject.note)}</span>` : ""}
          </div>
          <h1 class="sh-title">${escapeHtml(subject.title)}</h1>
          <div class="sh-meta-row">
            <span><strong>${subject.credits}</strong> Credits</span>
            <span aria-hidden="true">·</span>
            <span><strong>${escapeHtml(subject.markSplit)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>${subject.type === "lab" ? "Lab Practical" : "4 Modules"}</span>
          </div>
        </div>

        <div class="sh-progress-box">
          <div class="sh-progress-top">
            <span class="muted-text" style="font-size:0.78rem;">${st.done} / ${st.total} ${unitLabel}</span>
            <strong class="mono" id="subjectHeaderPct">${st.pct}%</strong>
          </div>
          <div class="progress-bar-track">
            <div class="progress-bar-fill ${st.pct === 100 ? "complete" : ""}" id="subjectHeaderBar" style="width:${st.pct}%"></div>
          </div>
        </div>
      </div>

      <div class="sh-actions">
        <a href="${escapeHtml(subject.notesUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
          ${ICONS.fileText} Notes ${ICONS.external}
        </a>
        ${
          subject.archivePyqUrl
            ? `<a href="${escapeHtml(subject.archivePyqUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald btn-sm">
                 KTU-Archive PYQs ${ICONS.external}
               </a>`
            : ""
        }
        <a href="${escapeHtml(subject.pyqUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
          PYQs ${ICONS.external}
        </a>
        <a href="${escapeHtml(subject.syllabusUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
          Syllabus ${ICONS.external}
        </a>
        <button type="button" class="btn btn-violet btn-sm" id="openTextbookModalBtn">
          ${ICONS.book} Textbook &amp; Resources
        </button>
      </div>
    `;

    const tbBtn = document.getElementById("openTextbookModalBtn");
    if (tbBtn) {
      tbBtn.addEventListener("click", () => openSubjectInfoModal(subject));
    }
  }

  function renderModuleTabs(subject) {
    if (subject.type === "lab") {
      const st = getModuleStats(subject, subject.modules[0]);
      el.moduleTabsBar.innerHTML = `
        <button type="button" class="module-tab active" role="tab" aria-selected="true" data-mod-tab="1">
          <span>Experiments Checklist</span>
          <span class="mod-tab-count ${st.done === st.total ? "done" : ""}">${st.done}/${st.total}</span>
        </button>`;
      return;
    }

    el.moduleTabsBar.innerHTML = subject.modules
      .map((mod) => {
        const st = getModuleStats(subject, mod);
        const isActive = mod.number === currentModuleNum;
        const isDone = st.total > 0 && st.done === st.total;
        return `
        <button type="button" class="module-tab ${isActive ? "active" : ""}" role="tab" aria-selected="${isActive}" data-mod-tab="${mod.number}">
          <span>Module ${mod.number}</span>
          <span class="mod-tab-count ${isDone ? "done" : ""}">${st.done}/${st.total}</span>
        </button>`;
      })
      .join("");
  }

  function renderActiveModulePanel(subject) {
    const mod = subject.modules.find((m) => m.number === currentModuleNum) || subject.modules[0];
    const st = getModuleStats(subject, mod);
    const allChecked = st.total > 0 && st.done === st.total;
    const mKey = moduleKey(subject.code, mod.number);
    const savedNote = state.notes[mKey] || "";
    const customList = Array.isArray(state.customResources[mKey]) ? state.customResources[mKey] : [];

    const topicsHtml = mod.topics
      .map((topic, idx) => {
        const tKey = topicKey(subject.code, mod.number, idx);
        const isChecked = !!state.checked[tKey];
        const isPulse = pendingHighlightKey === tKey;
        return `
        <label class="topic-item ${isChecked ? "checked" : ""} ${isPulse ? "highlight-pulse" : ""}" data-topic-key="${escapeHtml(tKey)}">
          <input type="checkbox" class="topic-checkbox" data-check-topic="${escapeHtml(tKey)}" ${isChecked ? "checked" : ""} />
          <span class="custom-check" aria-hidden="true">${ICONS.check}</span>
          <span class="topic-text">${escapeHtml(topic)}</span>
          <span class="topic-index">#${idx + 1}</span>
        </label>`;
      })
      .join("");

    const videosHtml = mod.videos
      .map((vid, idx) => {
        const embedUrl = getYouTubeEmbedUrl(vid.url);
        const openLabel =
          vid.kind === "search" ? "Search YouTube" : vid.kind === "video" ? "Watch Video" : "Open Playlist";
        return `
        <div class="video-card">
          <div class="video-card-top">
            <span class="yt-badge-icon">${ICONS.youtube}</span>
            <div class="video-meta">
              <div class="video-channel">${escapeHtml(vid.channel)}</div>
              <h4 class="video-title">${escapeHtml(vid.title)}</h4>
            </div>
          </div>
          <div class="video-card-actions">
            <a href="${escapeHtml(vid.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              ${openLabel} ${ICONS.external}
            </a>
            ${
              embedUrl
                ? `<button type="button" class="btn btn-secondary btn-sm" data-embed-video="${idx}" data-video-title="${escapeHtml(vid.title)}" data-video-channel="${escapeHtml(vid.channel)}" data-video-url="${escapeHtml(vid.url)}">
                    ${ICONS.play} Preview
                  </button>`
                : ""
            }
          </div>
        </div>`;
      })
      .join("");

    const labToolsHtml =
      subject.type === "lab" && Array.isArray(subject.recommendedTools) && subject.recommendedTools.length
        ? `<div class="lab-tools-banner">
             <strong>Recommended Tools:</strong>
             ${subject.recommendedTools.map((t) => `<span class="tool-chip">${escapeHtml(t)}</span>`).join("")}
           </div>`
        : "";

    const customResHtml = customList.length
      ? customList
          .map((item) => {
            const safeUrl = sanitizeUrl(item.url) || "#";
            const embedUrl = getYouTubeEmbedUrl(safeUrl);
            return `
            <div class="custom-res-item">
              <div class="custom-res-link-wrap">
                <span class="custom-res-type">${escapeHtml(item.type || "Link")}</span>
                <a class="custom-res-title" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(safeUrl)}">
                  ${escapeHtml(item.title)}
                </a>
              </div>
              <div class="custom-res-actions">
                ${
                  embedUrl
                    ? `<button type="button" class="icon-btn icon-btn-sm" title="Preview YouTube" aria-label="Preview ${escapeHtml(item.title)}" data-video-title="${escapeHtml(item.title)}" data-video-channel="My Resource" data-video-url="${escapeHtml(safeUrl)}">${ICONS.play}</button>`
                    : ""
                }
                <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="icon-btn icon-btn-sm" title="Open link" aria-label="Open ${escapeHtml(item.title)}">${ICONS.external}</a>
                <button type="button" class="icon-btn icon-btn-sm" title="Remove resource" aria-label="Remove ${escapeHtml(item.title)}" data-delete-custom="${escapeHtml(item.id)}">${ICONS.trash}</button>
              </div>
            </div>`;
          })
          .join("")
      : `<p class="muted-text" style="font-size:0.82rem;margin-bottom:8px;">No personal links added yet. Save extra PDFs, Drive folders, or YouTube videos here.</p>`;

    el.modulePanel.innerHTML = `
      <div class="module-grid">
        <!-- Left Column: Syllabus Checklist, Tip, Scratchpad -->
        <div class="panel-column">
          <div class="panel-card">
            <div class="panel-card-header">
              <div>
                <div class="panel-card-eyebrow">${subject.type === "lab" ? "Lab Practical Checklist" : `Module ${mod.number} · Syllabus`}</div>
                <h2 class="panel-card-title">${escapeHtml(mod.title)}</h2>
              </div>
              <button type="button" class="btn ${allChecked ? "btn-secondary" : "btn-emerald"} btn-sm" id="markModuleBtn">
                ${allChecked ? "Reset Module" : "Mark Module Complete"}
              </button>
            </div>
            ${labToolsHtml}
            <div class="topics-list" id="topicsList">${topicsHtml}</div>
          </div>

          <div class="exam-tip-card">
            <div class="tip-icon-wrap">${ICONS.bulb}</div>
            <div class="tip-content">
              <div class="tip-label">${subject.type === "lab" ? "High-Yield Lab &amp; Viva Tip" : "High-Yield Exam Tip"}</div>
              <p class="tip-text">${escapeHtml(mod.tip)}</p>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-card-header" style="margin-bottom:10px;">
              <div>
                <div class="panel-card-eyebrow">Personal Scratchpad</div>
                <h3 class="panel-card-title">${subject.type === "lab" ? "Lab Notes &amp; Viva Prep" : `Module ${mod.number} Revision Notes`}</h3>
              </div>
              <div class="scratchpad-toolbar">
                <span class="save-status" id="notesSaveStatus">Saved</span>
                <div class="mode-toggle-group" role="group" aria-label="Notes view mode">
                  <button type="button" class="mode-toggle-btn ${scratchpadMode === "edit" ? "active" : ""}" data-note-mode="edit">Edit</button>
                  <button type="button" class="mode-toggle-btn ${scratchpadMode === "preview" ? "active" : ""}" data-note-mode="preview">Preview</button>
                </div>
              </div>
            </div>

            <textarea
              id="moduleNotesTextarea"
              class="notes-textarea"
              placeholder="Write quick formulas, derivations, or important question numbers...&#10;&#10;Supports **bold**, *italic*, \`code\`, # headings, and - bullet lists."
              ${scratchpadMode === "preview" ? "hidden" : ""}
            >${escapeHtml(savedNote)}</textarea>
            <div id="moduleNotesPreview" class="notes-preview" ${scratchpadMode === "edit" ? "hidden" : ""}>${renderMarkdownSafe(savedNote)}</div>
            <p class="notes-hint">Auto-saved per module in your browser's localStorage.</p>
          </div>
        </div>

        <!-- Right Column: Video Playlists & Custom Resources -->
        <div class="panel-column">
          <div class="panel-card">
            <div class="panel-card-header" style="margin-bottom:12px;">
              <div>
                <div class="panel-card-eyebrow">Curated Lectures</div>
                <h3 class="panel-card-title">Video Class Cards</h3>
              </div>
              <span class="grid-count mono">${mod.videos.length} ${mod.videos.length === 1 ? "source" : "sources"}</span>
            </div>
            <div class="video-list">${videosHtml}</div>
          </div>

          <div class="panel-card">
            <div class="panel-card-header" style="margin-bottom:10px;">
              <div>
                <div class="panel-card-eyebrow">Your Study Links</div>
                <h3 class="panel-card-title">Custom Resources</h3>
              </div>
              <span class="grid-count mono">${customList.length} saved</span>
            </div>

            <div class="custom-resources-list">${customResHtml}</div>

            <form class="add-resource-form" id="addCustomResourceForm">
              <div class="add-res-row">
                <input type="text" class="form-input" id="customResTitle" placeholder="Resource title (e.g. Solved PYQ PDF)" maxlength="80" required />
                <select class="form-select" id="customResType" aria-label="Resource type">
                  <option value="Note">Note</option>
                  <option value="Video">Video</option>
                  <option value="PYQ">PYQ</option>
                  <option value="Link">Link</option>
                </select>
              </div>
              <input type="text" class="form-input" id="customResUrl" placeholder="https://... (Google Drive, YouTube, PDF link)" required />
              <button type="submit" class="btn btn-secondary btn-sm full-width">
                ${ICONS.plus} Add Custom Link
              </button>
            </form>
          </div>
        </div>
      </div>
    `;

    // Scroll & clear highlight pulse if navigated from search
    if (pendingHighlightKey) {
      const target = el.modulePanel.querySelector(`[data-topic-key="${CSS.escape(pendingHighlightKey)}"]`);
      pendingHighlightKey = null;
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => target.classList.remove("highlight-pulse"), 1600);
        }, 80);
      }
    }

    bindActiveModuleEvents(subject, mod, mKey);
  }

  function bindActiveModuleEvents(subject, mod, mKey) {
    // Topic checkboxes
    el.modulePanel.querySelectorAll("[data-check-topic]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const key = cb.getAttribute("data-check-topic");
        if (cb.checked) {
          state.checked[key] = true;
        } else {
          delete state.checked[key];
        }
        saveState();

        const label = cb.closest(".topic-item");
        if (label) label.classList.toggle("checked", cb.checked);

        updateProgressIndicatorsOnly(subject, mod);
      });
    });

    // Mark Module Complete / Reset Module
    const markBtn = document.getElementById("markModuleBtn");
    if (markBtn) {
      markBtn.addEventListener("click", () => {
        const st = getModuleStats(subject, mod);
        const setTo = st.done < st.total;
        for (let i = 0; i < mod.topics.length; i++) {
          const key = topicKey(subject.code, mod.number, i);
          if (setTo) state.checked[key] = true;
          else delete state.checked[key];
        }
        saveState();
        renderModuleTabs(subject);
        renderSubjectHeader(subject);
        renderActiveModulePanel(subject);
        renderSemesterSummary();
        showToast(
          setTo
            ? `${subject.type === "lab" ? "All lab experiments" : `Module ${mod.number}`} marked complete!`
            : `${subject.type === "lab" ? "Lab checklist" : `Module ${mod.number}`} reset.`,
          setTo ? "success" : "info"
        );
      });
    }

    // Video preview modal triggers (both curated & custom YouTube links)
    el.modulePanel.querySelectorAll("[data-video-url]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openVideoModal(
          btn.getAttribute("data-video-url"),
          btn.getAttribute("data-video-title"),
          btn.getAttribute("data-video-channel")
        );
      });
    });

    // Scratchpad Edit / Preview mode toggle
    const textarea = document.getElementById("moduleNotesTextarea");
    const preview = document.getElementById("moduleNotesPreview");
    const saveStatus = document.getElementById("notesSaveStatus");

    el.modulePanel.querySelectorAll("[data-note-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        scratchpadMode = btn.getAttribute("data-note-mode");
        el.modulePanel.querySelectorAll("[data-note-mode]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        if (scratchpadMode === "preview") {
          preview.innerHTML = renderMarkdownSafe(textarea.value);
          textarea.hidden = true;
          preview.hidden = false;
        } else {
          textarea.hidden = false;
          preview.hidden = true;
          textarea.focus();
        }
      });
    });

    if (textarea) {
      textarea.addEventListener("input", () => {
        if (saveStatus) saveStatus.textContent = "Saving...";
        clearTimeout(notesSaveTimer);
        notesSaveTimer = setTimeout(() => {
          const val = textarea.value;
          if (val.trim()) state.notes[mKey] = val;
          else delete state.notes[mKey];
          saveState();
          if (saveStatus) saveStatus.textContent = "Saved";
        }, 280);
      });
    }

    // Add Custom Resource form
    const addForm = document.getElementById("addCustomResourceForm");
    if (addForm) {
      addForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const titleInput = document.getElementById("customResTitle");
        const typeInput = document.getElementById("customResType");
        const urlInput = document.getElementById("customResUrl");

        const title = titleInput.value.trim();
        const safeUrl = sanitizeUrl(urlInput.value);
        if (!title) {
          showToast("Please enter a resource title.", "error");
          titleInput.focus();
          return;
        }
        if (!safeUrl) {
          showToast("Please enter a valid http/https URL.", "error");
          urlInput.focus();
          return;
        }

        if (!Array.isArray(state.customResources[mKey])) {
          state.customResources[mKey] = [];
        }
        state.customResources[mKey].push({
          id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title,
          url: safeUrl,
          type: typeInput.value || "Link"
        });
        saveState();
        renderActiveModulePanel(subject);
        showToast("Custom resource added!", "success");
      });
    }

    // Delete Custom Resource
    el.modulePanel.querySelectorAll("[data-delete-custom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-custom");
        if (Array.isArray(state.customResources[mKey])) {
          state.customResources[mKey] = state.customResources[mKey].filter((item) => item.id !== id);
          if (state.customResources[mKey].length === 0) delete state.customResources[mKey];
          saveState();
          renderActiveModulePanel(subject);
          showToast("Custom resource removed.");
        }
      });
    });
  }

  function updateProgressIndicatorsOnly(subject, mod) {
    const subSt = getSubjectStats(subject);
    const modSt = getModuleStats(subject, mod);

    // Update Subject Header bar & percentage
    const bar = document.getElementById("subjectHeaderBar");
    const pct = document.getElementById("subjectHeaderPct");
    if (bar) {
      bar.style.width = `${subSt.pct}%`;
      bar.classList.toggle("complete", subSt.pct === 100);
    }
    if (pct) pct.textContent = `${subSt.pct}%`;

    const subText = el.subjectHeaderCard.querySelector(".sh-progress-top .muted-text");
    if (subText) {
      subText.textContent = `${subSt.done} / ${subSt.total} ${subject.type === "lab" ? "experiments" : "topics"}`;
    }

    // Update active module tab badge
    const activeTabCount = el.moduleTabsBar.querySelector(`[data-mod-tab="${mod.number}"] .mod-tab-count`);
    if (activeTabCount) {
      activeTabCount.textContent = `${modSt.done}/${modSt.total}`;
      activeTabCount.classList.toggle("done", modSt.total > 0 && modSt.done === modSt.total);
    }

    // Update Mark Module Complete button
    const markBtn = document.getElementById("markModuleBtn");
    if (markBtn) {
      const doneAll = modSt.total > 0 && modSt.done === modSt.total;
      markBtn.textContent = doneAll ? "Reset Module" : "Mark Module Complete";
      markBtn.classList.toggle("btn-emerald", !doneAll);
      markBtn.classList.toggle("btn-secondary", doneAll);
    }

    // Update Semester summary silently too
    renderSemesterSummary();
  }

  /* --------------------------------------------------------------------------
     Global Real-Time Search
     -------------------------------------------------------------------------- */
  function buildSearchIndex() {
    const items = [];
    for (const s of DATA.subjects) {
      items.push({
        kind: "Subject",
        code: s.code,
        subjectTitle: s.title,
        moduleNum: s.modules[0].number,
        title: `${s.title}`,
        sub: `${s.category} · ${s.credits} Credits · ${s.markSplit}`,
        haystack: `${s.code} ${s.title} ${s.shortTitle} ${s.category} ${s.textbook}`.toLowerCase(),
        topicKey: null
      });

      for (const m of s.modules) {
        items.push({
          kind: s.type === "lab" ? "Lab" : `Module ${m.number}`,
          code: s.code,
          subjectTitle: s.title,
          moduleNum: m.number,
          title: m.title,
          sub: `${s.shortTitle} · ${m.topics.length} items`,
          haystack: `${s.code} ${s.title} module ${m.number} ${m.title}`.toLowerCase(),
          topicKey: null
        });

        m.topics.forEach((t, idx) => {
          items.push({
            kind: s.type === "lab" ? "Experiment" : `Mod ${m.number} Topic`,
            code: s.code,
            subjectTitle: s.title,
            moduleNum: m.number,
            title: t,
            sub: `${s.shortTitle} → ${m.title}`,
            haystack: `${s.code} ${s.shortTitle} ${t} ${m.title}`.toLowerCase(),
            topicKey: topicKey(s.code, m.number, idx)
          });
        });
      }
    }
    return items;
  }

  const SEARCH_INDEX = buildSearchIndex();

  function runSearch(query) {
    const q = query.trim().toLowerCase();
    el.searchClearBtn.hidden = !query.length;

    if (!q) {
      closeSearchDropdown();
      return;
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = [];

    for (const item of SEARCH_INDEX) {
      if (!terms.every((t) => item.haystack.includes(t))) continue;
      let score = 0;
      if (item.code.toLowerCase().includes(q)) score += 30;
      if (item.title.toLowerCase().includes(q)) score += 20;
      if (item.title.toLowerCase().startsWith(q)) score += 12;
      if (item.kind === "Subject") score += 8;
      else if (item.kind.startsWith("Module")) score += 4;
      scored.push({ item, score });
    }

    scored.sort((a, b) => b.score - a.score);
    lastSearchResults = scored.slice(0, 14).map((x) => x.item);
    searchActiveIndex = -1;

    if (!lastSearchResults.length) {
      el.searchResultsDropdown.innerHTML = `<div class="search-empty">No matches for "<strong>${escapeHtml(query.trim())}</strong>". Try a course code, module, or topic keyword.</div>`;
    } else {
      el.searchResultsDropdown.innerHTML = lastSearchResults
        .map(
          (res, i) => `
        <button type="button" class="search-result-item" role="option" data-search-idx="${i}">
          <div class="search-result-top">
            <span class="search-res-code">${highlightMatch(res.code, query)}</span>
            <span class="search-res-kind">${escapeHtml(res.kind)}</span>
          </div>
          <div class="search-res-title">${highlightMatch(res.title, query)}</div>
          <div class="search-res-sub">${escapeHtml(res.sub)}</div>
        </button>`
        )
        .join("");
    }

    el.searchResultsDropdown.hidden = false;
    el.globalSearchInput.setAttribute("aria-expanded", "true");
  }

  function closeSearchDropdown() {
    el.searchResultsDropdown.hidden = true;
    el.globalSearchInput.setAttribute("aria-expanded", "false");
    searchActiveIndex = -1;
  }

  function selectSearchResult(item) {
    if (!item) return;
    pendingHighlightKey = item.topicKey || null;
    closeSearchDropdown();
    el.siteHeader.classList.remove("search-open");
    el.mobileSearchToggleBtn.setAttribute("aria-expanded", "false");
    el.globalSearchInput.blur();
    openSubject(item.code, item.moduleNum);
  }

  function updateSearchActiveItem() {
    const nodes = el.searchResultsDropdown.querySelectorAll(".search-result-item");
    nodes.forEach((n, idx) => n.classList.toggle("active", idx === searchActiveIndex));
    if (nodes[searchActiveIndex]) {
      nodes[searchActiveIndex].scrollIntoView({ block: "nearest" });
    }
  }

  /* --------------------------------------------------------------------------
     Modals
     -------------------------------------------------------------------------- */
  function openModal(modalEl) {
    modalEl.hidden = false;
    modalEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
    modalEl.setAttribute("aria-hidden", "true");
    if (modalEl === el.videoModal) {
      el.videoEmbedContainer.innerHTML = "";
    }
    const anyOpen = Array.from(document.querySelectorAll(".modal-backdrop")).some((m) => !m.hidden);
    if (!anyOpen) document.body.style.overflow = "";
  }

  function openVideoModal(url, title, channel) {
    const safeUrl = sanitizeUrl(url);
    const embedUrl = getYouTubeEmbedUrl(safeUrl);
    if (!embedUrl || !safeUrl) {
      if (safeUrl) window.open(safeUrl, "_blank", "noopener,noreferrer");
      return;
    }

    el.videoModalChannel.textContent = channel || "YouTube Preview";
    el.videoModalTitle.textContent = title || "Video Playlist";
    el.videoModalExternalLink.href = safeUrl;
    el.videoEmbedContainer.innerHTML = `
      <iframe
        src="${escapeHtml(embedUrl)}"
        title="${escapeHtml(title || "YouTube Video Player")}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>`;
    openModal(el.videoModal);
  }

  function openSubjectInfoModal(subject) {
    el.infoModalCode.textContent = subject.code;
    el.infoModalTitle.textContent = subject.title;

    const resourcesHtml = subject.resources
      .map(
        (r) => `
      <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
        <span>${escapeHtml(r.type)}: ${escapeHtml(r.label)}</span>
        ${ICONS.external}
      </a>`
      )
      .join("");

    el.infoModalBody.innerHTML = `
      <div class="info-list">
        <div class="info-row">
          <div class="info-row-label">${subject.type === "lab" ? "Recommended Tools &amp; Lab Reference" : "Recommended Textbook"}</div>
          <div class="info-row-value">${escapeHtml(subject.textbook)}</div>
        </div>
        <div class="info-row">
          <div class="info-row-label">Evaluation &amp; Credits</div>
          <div class="info-row-value">${subject.credits} Credits · ${escapeHtml(subject.markSplit)} · ${escapeHtml(subject.category)}</div>
        </div>
        ${
          subject.note
            ? `<div class="info-row">
                 <div class="info-row-label">Course Note</div>
                 <div class="info-row-value">${escapeHtml(subject.note)}</div>
               </div>`
            : ""
        }
        <div class="info-row">
          <div class="info-row-label">All Direct Links</div>
          <div class="btn-row" style="margin-top:6px;">${resourcesHtml}</div>
        </div>
      </div>
    `;
    openModal(el.infoModal);
  }

  function openDataModal() {
    const checkedCount = Object.keys(state.checked).length;
    const notesCount = Object.keys(state.notes).length;
    const customLinksCount = Object.values(state.customResources).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    const attDaysCount = Object.keys(state.attendance || {}).length;

    el.backupSummary.innerHTML = `
      <div class="backup-stat"><strong>${checkedCount}</strong><span>Topics Checked</span></div>
      <div class="backup-stat"><strong>${notesCount}</strong><span>Module Notes</span></div>
      <div class="backup-stat"><strong>${customLinksCount + attDaysCount}</strong><span>Links &amp; Att. Days</span></div>
    `;

    // Reset danger confirmation state
    resetConfirmArmed = false;
    el.resetAllDataBtn.textContent = "Reset Data";
    openModal(el.dataModal);
  }

  function buildExportPayload() {
    return {
      app: "KTU S4 ECE Hub (2024 Scheme)",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    };
  }

  function downloadBackupJson() {
    const payload = JSON.stringify(buildExportPayload(), null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ktu-s4-ece-progress-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup JSON downloaded!", "success");
  }

  async function copyBackupJson() {
    const payload = JSON.stringify(buildExportPayload(), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      showToast("Progress JSON copied to clipboard!", "success");
    } catch {
      showToast("Could not copy automatically — use Download instead.", "error");
    }
  }

  function importBackupFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed && typeof parsed.data === "object" ? parsed.data : parsed;
        if (!incoming || typeof incoming !== "object") {
          throw new Error("Invalid backup format");
        }
        state = {
          ...defaultState(),
          theme: incoming.theme === "light" ? "light" : "dark",
          checked: incoming.checked && typeof incoming.checked === "object" ? incoming.checked : {},
          notes: incoming.notes && typeof incoming.notes === "object" ? incoming.notes : {},
          customResources:
            incoming.customResources && typeof incoming.customResources === "object"
              ? incoming.customResources
              : {},
          exam: {
            ...defaultState().exam,
            ...(incoming.exam && typeof incoming.exam === "object" ? incoming.exam : {})
          },
          pomoSessions: Number.isFinite(incoming.pomoSessions) ? Math.max(0, Math.floor(incoming.pomoSessions)) : 0,
          pomoSound: typeof incoming.pomoSound === "boolean" ? incoming.pomoSound : true,
          activeFilter: FILTERS.includes(incoming.activeFilter) ? incoming.activeFilter : "All",
          timings: mergeTimings(incoming.timings),
          labBatch: ["both", "batch1", "batch2"].includes(incoming.labBatch) ? incoming.labBatch : "both",
          mhAsFree: !!incoming.mhAsFree,
          attendance:
            incoming.attendance && typeof incoming.attendance === "object" && !Array.isArray(incoming.attendance)
              ? incoming.attendance
              : {},
          customTimetable:
            incoming.customTimetable && typeof incoming.customTimetable === "object"
              ? incoming.customTimetable
              : null
        };
        applyTheme(state.theme);
        saveState();
        syncCountdownInputs();
        updateCountdownDisplay();
        el.pomoSessionCount.textContent = String(state.pomoSessions);

        if (currentView === "subject" && currentSubjectCode) {
          const s = getSubject(currentSubjectCode);
          if (s) renderSubjectView(s);
        } else if (currentView === "timetable") {
          renderTimetableView();
        } else {
          renderDashboard();
        }
        closeModal(el.dataModal);
        showToast("Progress restored from backup!", "success");
      } catch (err) {
        console.error(err);
        showToast("Invalid JSON backup file.", "error");
      } finally {
        el.importJsonInput.value = "";
      }
    };
    reader.readAsText(file);
  }

  /* --------------------------------------------------------------------------
     Study Tools Drawer (Pomodoro & Exam Countdown)
     -------------------------------------------------------------------------- */
  function toggleToolsDrawer(forceOpen, tabName) {
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : el.toolsDrawer.hidden;
    el.toolsDrawer.hidden = !shouldOpen;
    el.toolsFabBtn.setAttribute("aria-expanded", String(shouldOpen));
    if (tabName) switchToolsTab(tabName);
  }

  function switchToolsTab(tabName) {
    document.querySelectorAll("[data-tools-tab]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-tools-tab") === tabName;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", String(isMatch));
    });
    el.pomodoroPanel.hidden = tabName !== "pomodoro";
    el.countdownPanel.hidden = tabName !== "countdown";
  }

  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updatePomoUI() {
    const circ = 2 * Math.PI * 52; // r = 52
    const progress = pomoTotalSec > 0 ? (pomoTotalSec - pomoRemainingSec) / pomoTotalSec : 0;
    el.pomoRingFill.style.strokeDasharray = String(circ);
    el.pomoRingFill.style.strokeDashoffset = String(circ * progress);
    el.pomoRingFill.classList.toggle("break-mode", pomoMode !== "focus");

    const formatted = formatMMSS(pomoRemainingSec);
    el.pomoTimeDisplay.textContent = formatted;
    el.pomoStateLabel.textContent = POMO_MODES[pomoMode].label;
    el.pomoStartPauseBtn.textContent = pomoRunning ? "Pause" : "Start";
    el.pomoSessionCount.textContent = String(state.pomoSessions);
    el.pomoSoundIcon.innerHTML = state.pomoSound ? ICONS.soundOn : ICONS.soundOff;

    el.toolsFabBtn.classList.toggle("running", pomoRunning);
    el.toolsFabLabel.hidden = !pomoRunning;
    if (pomoRunning) el.toolsFabLabel.textContent = formatted;
  }

  function playChime() {
    if (!state.pomoSound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    } catch {
      // Ignore Web Audio errors in locked contexts
    }
  }

  function startPausePomo() {
    if (pomoRunning) {
      clearInterval(pomoInterval);
      pomoRunning = false;
      updatePomoUI();
      return;
    }

    pomoRunning = true;
    updatePomoUI();
    pomoInterval = setInterval(() => {
      pomoRemainingSec--;
      if (pomoRemainingSec <= 0) {
        clearInterval(pomoInterval);
        pomoRunning = false;
        pomoRemainingSec = 0;
        playChime();
        if (pomoMode === "focus") {
          state.pomoSessions += 1;
          saveState();
          showToast("Focus session complete! Take a short break.", "success");
          setPomoMode("short");
        } else {
          showToast("Break over — ready for the next focus block!", "info");
          setPomoMode("focus");
        }
        return;
      }
      updatePomoUI();
    }, 1000);
  }

  function setPomoMode(mode) {
    if (!POMO_MODES[mode]) return;
    clearInterval(pomoInterval);
    pomoRunning = false;
    pomoMode = mode;
    pomoTotalSec = POMO_MODES[mode].minutes * 60;
    pomoRemainingSec = pomoTotalSec;
    document.querySelectorAll(".pomo-mode-btn").forEach((b) =>
      b.classList.toggle("active", b.getAttribute("data-mode") === mode)
    );
    updatePomoUI();
  }

  function syncCountdownInputs() {
    el.examTitleInput.value = state.exam.label || "KTU S4 ESE Exams";
    el.examDateInput.value = state.exam.date || DATA.meta.defaultExamDate;
  }

  function updateCountdownDisplay() {
    const label = state.exam.label || "KTU S4 ESE Exams";
    el.heroCountdownLabel.textContent = label;

    const target = new Date(state.exam.date);
    if (Number.isNaN(target.getTime())) {
      el.heroCountdownDays.textContent = "--d";
      el.heroCountdownSub.textContent = "Set exam date";
      el.cdDays.textContent = "--";
      el.cdHours.textContent = "--";
      el.cdMinutes.textContent = "--";
      el.cdSeconds.textContent = "--";
      return;
    }

    const diff = target.getTime() - Date.now();
    if (diff <= 0) {
      el.heroCountdownDays.textContent = "0d";
      el.heroCountdownSub.textContent = "Exam day is here!";
      el.cdDays.textContent = "00";
      el.cdHours.textContent = "00";
      el.cdMinutes.textContent = "00";
      el.cdSeconds.textContent = "00";
      return;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    el.heroCountdownDays.textContent = `${days}d`;
    el.heroCountdownSub.textContent = `${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m remaining`;

    el.cdDays.textContent = String(days).padStart(2, "0");
    el.cdHours.textContent = String(hours).padStart(2, "0");
    el.cdMinutes.textContent = String(mins).padStart(2, "0");
    el.cdSeconds.textContent = String(secs).padStart(2, "0");
  }

  /* --------------------------------------------------------------------------
     Global Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    el.brandHomeBtn.addEventListener("click", () => showDashboard());
    el.backToDashboardBtn.addEventListener("click", () => showDashboard());
    // Bottom dock tap + touch-slidable drag interaction
    let suppressDockClick = false;
    el.dockDashboardBtn.addEventListener("click", (e) => {
      if (suppressDockClick) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (currentView !== "dashboard") showDashboard();
    });
    el.dockTimetableBtn.addEventListener("click", (e) => {
      if (suppressDockClick) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (currentView !== "timetable") showTimetable();
    });

    if (el.bottomDock && el.dockLiquidThumb) {
      let dragActive = false;
      let dragPointerId = null;
      let dragStartX = 0;
      let dragStartThumbX = 0;
      let dragCurrentX = 0;
      let dragMaxX = 0;
      let dragMoved = false;
      let lastMoveX = 0;
      let lastMoveT = 0;
      let velocityX = 0;

      const getThumbMaxX = () => {
        const dockWidth = el.bottomDock.clientWidth;
        const thumbWidth = el.dockLiquidThumb.offsetWidth;
        const pad = Math.max(0, (dockWidth - thumbWidth * 2) / 2);
        return Math.max(1, dockWidth - thumbWidth - pad * 2);
      };

      const finishDockDrag = (e, cancelled) => {
        if (!dragActive || (e && dragPointerId !== null && e.pointerId !== dragPointerId)) return;
        const capturedId = dragPointerId;
        dragActive = false;
        dragPointerId = null;

        if (capturedId !== null && el.bottomDock.hasPointerCapture && el.bottomDock.hasPointerCapture(capturedId)) {
          try { el.bottomDock.releasePointerCapture(capturedId); } catch {}
        }

        el.bottomDock.classList.remove("is-dragging");
        el.dockLiquidThumb.classList.remove("is-dragging");
        el.dockLiquidThumb.style.transform = "";

        if (!dragMoved) return;

        // Suppress synthetic trailing click after a drag so no ghost tap fires
        suppressDockClick = true;
        setTimeout(() => { suppressDockClick = false; }, 120);

        const ratio = dragMaxX > 0 ? dragCurrentX / dragMaxX : 0;
        let targetView = currentView === "timetable" ? "timetable" : "dashboard";

        if (!cancelled) {
          if (velocityX > 0.32) {
            targetView = "timetable";
          } else if (velocityX < -0.32) {
            targetView = "dashboard";
          } else {
            targetView = ratio >= 0.5 ? "timetable" : "dashboard";
          }
        }

        // Sync active tab visuals & switch view cleanly
        if (targetView === "timetable") {
          if (currentView !== "timetable") showTimetable();
          else updateHeaderNavState("timetable");
        } else {
          if (currentView !== "dashboard") showDashboard();
          else updateHeaderNavState("dashboard");
        }
      };

      el.bottomDock.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
        if (currentView !== "dashboard" && currentView !== "timetable") return;

        dragActive = true;
        dragPointerId = e.pointerId;
        dragStartX = e.clientX;
        dragMoved = false;
        dragMaxX = getThumbMaxX();
        dragStartThumbX = currentView === "timetable" ? dragMaxX : 0;
        dragCurrentX = dragStartThumbX;
        lastMoveX = e.clientX;
        lastMoveT = performance.now();
        velocityX = 0;
      });

      el.bottomDock.addEventListener("pointermove", (e) => {
        if (!dragActive || e.pointerId !== dragPointerId) return;
        const dx = e.clientX - dragStartX;
        if (!dragMoved) {
          if (Math.abs(dx) < 6) return;
          dragMoved = true;
          if (el.bottomDock.setPointerCapture) {
            try { el.bottomDock.setPointerCapture(e.pointerId); } catch {}
          }
          el.bottomDock.classList.add("is-dragging");
          el.dockLiquidThumb.classList.add("is-dragging");
        }

        e.preventDefault();
        const now = performance.now();
        const dt = now - lastMoveT;
        if (dt > 0) {
          velocityX = (e.clientX - lastMoveX) / dt;
          lastMoveX = e.clientX;
          lastMoveT = now;
        }

        dragCurrentX = Math.min(dragMaxX, Math.max(0, dragStartThumbX + dx));
        el.dockLiquidThumb.style.transform = `translateX(${dragCurrentX}px)`;

        // Live preview active tab highlight while crossing midpoint
        const previewTT = dragCurrentX / dragMaxX >= 0.5;
        el.dockDashboardBtn.classList.toggle("active", !previewTT);
        el.dockTimetableBtn.classList.toggle("active", previewTT);
      });

      el.bottomDock.addEventListener("pointerup", (e) => finishDockDrag(e, false));
      el.bottomDock.addEventListener("pointercancel", (e) => finishDockDrag(e, true));
    }
    el.viewFullTimetableBtn.addEventListener("click", () => showTimetable());
    el.dashEditTimingsBtn.addEventListener("click", openTimingsModal);
    el.ttEditTimingsBtn.addEventListener("click", openTimingsModal);
    el.ttEditScheduleBtn.addEventListener("click", openTimetableEditor);
    el.themeToggleBtn.addEventListener("click", () => {
      toggleTheme();
      el.moreMenuPopover.hidden = true;
      el.moreMenuBtn.setAttribute("aria-expanded", "false");
    });

    // Mobile expandable search overlay
    el.mobileSearchToggleBtn.addEventListener("click", () => {
      el.siteHeader.classList.add("search-open");
      el.mobileSearchToggleBtn.setAttribute("aria-expanded", "true");
      setTimeout(() => el.globalSearchInput.focus(), 60);
    });
    el.mobileSearchCloseBtn.addEventListener("click", () => {
      el.siteHeader.classList.remove("search-open");
      el.mobileSearchToggleBtn.setAttribute("aria-expanded", "false");
      closeSearchDropdown();
    });

    // More / Settings liquid-glass popover
    el.moreMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = el.moreMenuPopover.hidden;
      el.moreMenuPopover.hidden = !willOpen;
      el.moreMenuBtn.setAttribute("aria-expanded", String(willOpen));
    });
    document.addEventListener("click", (e) => {
      if (!el.moreMenuWrap.contains(e.target)) {
        el.moreMenuPopover.hidden = true;
        el.moreMenuBtn.setAttribute("aria-expanded", "false");
      }
    });

    // Timetable Editor Modal events
    el.ttEditorDayTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-editor-day]");
      if (!btn) return;
      ttEditorDay = btn.getAttribute("data-editor-day");
      renderTimetableEditor();
    });

    el.ttEnableSatCheckbox.addEventListener("change", () => {
      if (!ttDraft) return;
      ttDraft.enableSaturday = el.ttEnableSatCheckbox.checked;
      renderTimetableEditor();
    });

    el.ttEditorAddSlotBtn.addEventListener("click", () => {
      if (!ttDraft) return;
      const arr = ttDraft.schedule[ttEditorDay] || [];
      const used = arr.reduce((s, x) => s + x.span, 0);
      if (used >= 6) return;
      arr.push({
        id: `${ttEditorDay}-P${used + 1}`,
        startPeriod: used + 1,
        span: 1,
        code: "FREE",
        display: "FREE",
        title: "Free / Break Slot",
        kind: "free"
      });
      ttDraft.schedule[ttEditorDay] = recomputeDayPeriods(ttEditorDay, arr);
      renderTimetableEditor();
    });

    el.ttEditorSlotsList.addEventListener("change", (e) => {
      if (!ttDraft) return;
      const arr = ttDraft.schedule[ttEditorDay] || [];
      const presetSel = e.target.closest("[data-slot-preset]");
      if (presetSel) {
        const idx = parseInt(presetSel.getAttribute("data-slot-preset"), 10);
        const val = presetSel.value;
        const preset = TT_PRESETS.find((p) => p.value === val);
        if (arr[idx] && preset) {
          if (val === "CUSTOM") {
            arr[idx] = { ...arr[idx], code: "CUSTOM", display: "CUSTOM", title: "Custom Class", kind: "subject" };
          } else {
            arr[idx] = {
              ...arr[idx],
              code: preset.code,
              display: preset.display,
              title: preset.title,
              kind: preset.kind,
              ...(preset.batch1 ? { batch1: preset.batch1, batch2: preset.batch2 } : { batch1: undefined, batch2: undefined })
            };
          }
          renderTimetableEditor();
        }
        return;
      }

      const spanSel = e.target.closest("[data-slot-span]");
      if (spanSel) {
        const idx = parseInt(spanSel.getAttribute("data-slot-span"), 10);
        if (arr[idx]) {
          arr[idx].span = Math.min(3, Math.max(1, parseInt(spanSel.value, 10) || 1));
          renderTimetableEditor();
        }
      }
    });

    el.ttEditorSlotsList.addEventListener("input", (e) => {
      if (!ttDraft) return;
      const arr = ttDraft.schedule[ttEditorDay] || [];
      const codeInput = e.target.closest("[data-custom-code]");
      if (codeInput) {
        const idx = parseInt(codeInput.getAttribute("data-custom-code"), 10);
        const val = codeInput.value.trim().toUpperCase();
        if (arr[idx]) {
          arr[idx].code = val || "CUSTOM";
          arr[idx].display = val || "CUSTOM";
        }
        return;
      }
      const titleInput = e.target.closest("[data-custom-title]");
      if (titleInput) {
        const idx = parseInt(titleInput.getAttribute("data-custom-title"), 10);
        if (arr[idx]) arr[idx].title = titleInput.value;
      }
    });

    el.ttEditorSlotsList.addEventListener("click", (e) => {
      if (!ttDraft) return;
      const arr = ttDraft.schedule[ttEditorDay] || [];
      const moveBtn = e.target.closest("[data-slot-move]");
      if (moveBtn) {
        const idx = parseInt(moveBtn.getAttribute("data-slot-idx"), 10);
        const dir = parseInt(moveBtn.getAttribute("data-slot-move"), 10);
        const target = idx + dir;
        if (target >= 0 && target < arr.length) {
          const tmp = arr[idx];
          arr[idx] = arr[target];
          arr[target] = tmp;
          renderTimetableEditor();
        }
        return;
      }

      const delBtn = e.target.closest("[data-slot-delete]");
      if (delBtn) {
        const idx = parseInt(delBtn.getAttribute("data-slot-delete"), 10);
        arr.splice(idx, 1);
        ttDraft.schedule[ttEditorDay] = recomputeDayPeriods(ttEditorDay, arr);
        renderTimetableEditor();
      }
    });

    el.ttEditorResetBtn.addEventListener("click", () => {
      if (!ttResetConfirmArmed) {
        ttResetConfirmArmed = true;
        el.ttEditorResetBtn.textContent = "Confirm Reset?";
        clearTimeout(ttResetConfirmTimer);
        ttResetConfirmTimer = setTimeout(() => {
          ttResetConfirmArmed = false;
          el.ttEditorResetBtn.textContent = "Reset to Default S4 ECE-B";
        }, 4000);
        return;
      }
      clearTimeout(ttResetConfirmTimer);
      ttResetConfirmArmed = false;
      state.customTimetable = null;
      saveState();
      closeModal(el.timetableEditorModal);
      renderTodayClassesCard();
      renderTimetableView();
      showToast("Timetable reset to default S4 ECE-B schedule.");
    });

    el.ttEditorSaveBtn.addEventListener("click", () => {
      if (!ttDraft) return;
      const daysToValidate = ttDraft.enableSaturday ? ALL_WEEK_DAYS : ["MON", "TUE", "WED", "THU", "FRI"];
      for (const d of daysToValidate) {
        const slots = recomputeDayPeriods(d, ttDraft.schedule[d] || []);
        const total = slots.reduce((s, x) => s + x.span, 0);
        if (total > 6) {
          ttEditorDay = d;
          renderTimetableEditor();
          showToast(`${d} exceeds 6 periods (${total}/6).`, "error");
          return;
        }
        ttDraft.schedule[d] = slots;
      }
      state.customTimetable = ttDraft;
      saveState();
      closeModal(el.timetableEditorModal);
      renderTodayClassesCard();
      renderTimetableView();
      showToast("Timetable saved & queued for cloud sync!", "success");
    });

    // Natural horizontal touch swipe between Dashboard <-> Timetable
    let touchStartX = 0;
    let touchStartY = 0;
    let touchAllowed = false;
    const mainEl = document.querySelector(".main-container");
    if (mainEl) {
      mainEl.addEventListener(
        "touchstart",
        (e) => {
          if (currentView !== "dashboard" && currentView !== "timetable") {
            touchAllowed = false;
            return;
          }
          const t = e.target;
          if (
            t.closest(".portals-pills, .today-slots-grid, .tt-desktop-wrap, .subject-switcher, .module-tabs-bar, input, textarea, select, .modal-backdrop")
          ) {
            touchAllowed = false;
            return;
          }
          touchAllowed = true;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        },
        { passive: true }
      );

      mainEl.addEventListener(
        "touchend",
        (e) => {
          if (!touchAllowed) return;
          touchAllowed = false;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.45) return;
          if (dx < 0 && currentView === "dashboard") {
            showTimetable();
          } else if (dx > 0 && currentView === "timetable") {
            showDashboard();
          }
        },
        { passive: true }
      );
    }

    // Delegated clicks for Today's Card & Timetable (subject jumps, attendance logs, day pills)
    document.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest("[data-jump-subject]");
      if (jumpBtn) {
        openSubject(jumpBtn.getAttribute("data-jump-subject"), 1);
        return;
      }

      const attBtn = e.target.closest("[data-att-slot]");
      if (attBtn) {
        setAttendanceStatus(
          attBtn.getAttribute("data-att-date"),
          attBtn.getAttribute("data-att-slot"),
          attBtn.getAttribute("data-att-val")
        );
        return;
      }

      const todayDayBtn = e.target.closest("[data-today-day]");
      if (todayDayBtn) {
        selectedTodayDay = todayDayBtn.getAttribute("data-today-day");
        renderTodayClassesCard();
        return;
      }

      const mobileDayBtn = e.target.closest("[data-mobile-tt-day]");
      if (mobileDayBtn) {
        selectedMobileTtDay = mobileDayBtn.getAttribute("data-mobile-tt-day");
        renderTimetableMobile();
        return;
      }
    });

    // Lab batch selector
    el.labBatchControl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lab-batch]");
      if (!btn) return;
      state.labBatch = btn.getAttribute("data-lab-batch");
      saveState();
      renderTodayClassesCard();
      renderTimetableView();
      showToast(
        state.labBatch === "both"
          ? "Showing both lab batches"
          : state.labBatch === "batch1"
          ? "Lab Batch 1 set (Wed LIC · Thu MC)"
          : "Lab Batch 2 set (Wed MC · Thu LIC)"
      );
    });

    // Minor / Honours toggle
    el.mhModeToggleBtn.addEventListener("click", () => {
      state.mhAsFree = !state.mhAsFree;
      saveState();
      renderTodayClassesCard();
      renderTimetableView();
      showToast(
        state.mhAsFree
          ? "M/H set as Free / Self-Study slot"
          : "M/H set as Honours: Linear Algebra"
      );
    });

    // Attendance date picker
    el.attendanceDateInput.addEventListener("change", () => {
      if (el.attendanceDateInput.value) {
        selectedAttendanceDate = el.attendanceDateInput.value;
        renderDailyTrackerPanel();
      }
    });

    // Edit Period Timings form
    el.timingsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const formData = new FormData(el.timingsForm);
      const keys = ["P1", "P2", "P3", "LUNCH", "P4", "P5", "P6"];
      const updated = cloneDefaultTimings();
      for (const key of keys) {
        const s = formData.get(`${key}_start`);
        const end = formData.get(`${key}_end`);
        if (!s || !end || timeStrToMinutes(end) <= timeStrToMinutes(s)) {
          showToast(`${updated[key].label}: end time must be after start time.`, "error");
          return;
        }
        updated[key].start = String(s);
        updated[key].end = String(end);
      }
      state.timings = updated;
      saveState();
      closeModal(el.timingsModal);
      renderTodayClassesCard();
      if (currentView === "timetable") renderTimetableView();
      showToast("Period timings updated!", "success");
    });

    el.resetTimingsBtn.addEventListener("click", () => {
      state.timings = cloneDefaultTimings();
      saveState();
      openTimingsModal();
      renderTodayClassesCard();
      if (currentView === "timetable") renderTimetableView();
      showToast("Timings reset to defaults.");
    });

    // Filter chips (delegated)
    el.filterChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-filter]");
      if (!chip) return;
      state.activeFilter = chip.getAttribute("data-filter");
      saveState();
      renderFilterChips();
      renderSubjectsGrid();
    });

    // Subject card open (delegated)
    el.subjectsGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-subject]");
      if (!card) return;
      openSubject(card.getAttribute("data-open-subject"), 1);
    });

    // Subject switcher pills (delegated)
    el.subjectSwitcher.addEventListener("click", (e) => {
      const pill = e.target.closest("[data-switch-subject]");
      if (!pill) return;
      openSubject(pill.getAttribute("data-switch-subject"), 1);
    });

    // Module tabs (delegated)
    el.moduleTabsBar.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-mod-tab]");
      if (!tab) return;
      const num = parseInt(tab.getAttribute("data-mod-tab"), 10);
      const subject = getSubject(currentSubjectCode);
      if (!subject || num === currentModuleNum) return;
      currentModuleNum = num;
      history.replaceState(null, "", `#subject/${subject.code}/m${num}`);
      renderModuleTabs(subject);
      renderActiveModulePanel(subject);
    });

    // Search input
    el.globalSearchInput.addEventListener("input", () => runSearch(el.globalSearchInput.value));
    el.globalSearchInput.addEventListener("focus", () => {
      if (el.globalSearchInput.value.trim()) runSearch(el.globalSearchInput.value);
    });
    el.globalSearchInput.addEventListener("keydown", (e) => {
      if (el.searchResultsDropdown.hidden || !lastSearchResults.length) {
        if (e.key === "Escape") closeSearchDropdown();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        searchActiveIndex = (searchActiveIndex + 1) % lastSearchResults.length;
        updateSearchActiveItem();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        searchActiveIndex = (searchActiveIndex - 1 + lastSearchResults.length) % lastSearchResults.length;
        updateSearchActiveItem();
      } else if (e.key === "Enter" && searchActiveIndex >= 0) {
        e.preventDefault();
        selectSearchResult(lastSearchResults[searchActiveIndex]);
      } else if (e.key === "Escape") {
        closeSearchDropdown();
      }
    });

    el.searchClearBtn.addEventListener("click", () => {
      el.globalSearchInput.value = "";
      el.searchClearBtn.hidden = true;
      closeSearchDropdown();
      el.globalSearchInput.focus();
    });

    el.searchResultsDropdown.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-search-idx]");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-search-idx"), 10);
      selectSearchResult(lastSearchResults[idx]);
    });

    document.addEventListener("click", (e) => {
      if (!el.searchWrapper.contains(e.target)) {
        closeSearchDropdown();
      }
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.key === "/" && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        el.globalSearchInput.focus();
        el.globalSearchInput.select();
      } else if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop").forEach((m) => {
          if (!m.hidden) closeModal(m);
        });
        closeSearchDropdown();
        el.siteHeader.classList.remove("search-open");
        el.mobileSearchToggleBtn.setAttribute("aria-expanded", "false");
        el.moreMenuPopover.hidden = true;
        el.moreMenuBtn.setAttribute("aria-expanded", "false");
      }
    });

    // Modals close
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.getAttribute("data-close-modal"));
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    // Backup modal triggers
    el.openDataModalBtn.addEventListener("click", () => {
      el.moreMenuPopover.hidden = true;
      el.moreMenuBtn.setAttribute("aria-expanded", "false");
      openDataModal();
    });
    el.footerBackupBtn.addEventListener("click", openDataModal);
    el.exportJsonBtn.addEventListener("click", downloadBackupJson);
    el.copyJsonBtn.addEventListener("click", copyBackupJson);
    el.importJsonInput.addEventListener("change", (e) => importBackupFile(e.target.files?.[0]));

    el.resetAllDataBtn.addEventListener("click", () => {
      if (!resetConfirmArmed) {
        resetConfirmArmed = true;
        el.resetAllDataBtn.textContent = "Confirm Reset?";
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          resetConfirmArmed = false;
          el.resetAllDataBtn.textContent = "Reset Data";
        }, 4000);
        return;
      }
      clearTimeout(resetConfirmTimer);
      resetConfirmArmed = false;
      const keepTheme = state.theme;
      state = defaultState();
      state.theme = keepTheme;
      saveState();
      syncCountdownInputs();
      updateCountdownDisplay();
      el.pomoSessionCount.textContent = "0";
      if (currentView === "subject" && currentSubjectCode) {
        const s = getSubject(currentSubjectCode);
        if (s) renderSubjectView(s);
      } else if (currentView === "timetable") {
        renderTimetableView();
      } else {
        renderDashboard();
      }
      closeModal(el.dataModal);
      showToast("All progress reset.", "info");
    });

    // Study tools drawer
    el.toolsFabBtn.addEventListener("click", () => toggleToolsDrawer());
    el.closeToolsDrawerBtn.addEventListener("click", () => toggleToolsDrawer(false));
    el.heroCountdownBtn.addEventListener("click", () => toggleToolsDrawer(true, "countdown"));
    el.footerToolsBtn.addEventListener("click", () => toggleToolsDrawer(true, "pomodoro"));

    document.querySelectorAll("[data-tools-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchToolsTab(btn.getAttribute("data-tools-tab")));
    });

    // Pomodoro events
    document.querySelectorAll(".pomo-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => setPomoMode(btn.getAttribute("data-mode")));
    });
    el.pomoStartPauseBtn.addEventListener("click", startPausePomo);
    el.pomoResetBtn.addEventListener("click", () => setPomoMode(pomoMode));
    el.pomoSoundToggle.addEventListener("click", () => {
      state.pomoSound = !state.pomoSound;
      saveState();
      updatePomoUI();
      showToast(state.pomoSound ? "Timer chime unmuted" : "Timer chime muted");
    });

    // Countdown form
    el.countdownForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const label = el.examTitleInput.value.trim() || "KTU S4 ESE Exams";
      const dateVal = el.examDateInput.value;
      if (!dateVal) {
        showToast("Please choose a target exam date.", "error");
        return;
      }
      state.exam = { label, date: dateVal };
      saveState();
      updateCountdownDisplay();
      showToast("Exam countdown updated!", "success");
    });

    // Hash change listener
    window.addEventListener("hashchange", handleInitialHash);

    // Hardware back button listener lifecycle cleanup
    window.addEventListener("beforeunload", cleanupHardwareBackButton);
    window.addEventListener("pagehide", cleanupHardwareBackButton);
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) setupHardwareBackButton();
    });
  }

  /* --------------------------------------------------------------------------
     Android Hardware Back Button Handler (@capacitor/app)
     Priority:
       1. Close any open modal, popup, edit sheet, search overlay, menu, or drawer
       2. Navigate back from nested subject detail screen to previous view
       3. Switch from any secondary bottom-nav tab (e.g. Timetable) to Dashboard
       4. On root Dashboard: double-back within 2s to exit via App.exitApp()
     -------------------------------------------------------------------------- */
  let lastBackPressAt = 0;
  let backButtonListenerHandle = null;
  let backButtonDisposed = false;
  let backButtonSetupActive = false;

  function getCapacitorAppPlugin() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins || !cap.Plugins.App) return null;
    if (typeof cap.isNativePlatform === "function" && !cap.isNativePlatform()) {
      return null;
    }
    return cap.Plugins.App;
  }

  function handleHardwareBackButton() {
    const capApp = getCapacitorAppPlugin();

    // If launch splash is still visible, dismiss it instead of exiting
    const splash = document.getElementById("launch-splash");
    if (splash && !splash.hidden) {
      lastBackPressAt = 0;
      splash.click();
      return;
    }

    // 1. Close topmost open modal / edit sheet
    const openModals = Array.from(document.querySelectorAll(".modal-backdrop")).filter((m) => !m.hidden);
    if (openModals.length > 0) {
      lastBackPressAt = 0;
      closeModal(openModals[openModals.length - 1]);
      return;
    }

    // 1b. Close mobile search overlay
    if (el.siteHeader && el.siteHeader.classList.contains("search-open")) {
      lastBackPressAt = 0;
      closeSearchDropdown();
      el.siteHeader.classList.remove("search-open");
      if (el.mobileSearchToggleBtn) el.mobileSearchToggleBtn.setAttribute("aria-expanded", "false");
      if (el.globalSearchInput) el.globalSearchInput.blur();
      return;
    }

    // 1c. Close desktop search dropdown
    if (el.searchResultsDropdown && !el.searchResultsDropdown.hidden) {
      lastBackPressAt = 0;
      closeSearchDropdown();
      if (el.globalSearchInput) el.globalSearchInput.blur();
      return;
    }

    // 1d. Close More / Settings popover menu
    if (el.moreMenuPopover && !el.moreMenuPopover.hidden) {
      lastBackPressAt = 0;
      el.moreMenuPopover.hidden = true;
      if (el.moreMenuBtn) el.moreMenuBtn.setAttribute("aria-expanded", "false");
      return;
    }

    // 1e. Close Study Tools (Pomodoro / Countdown) drawer
    if (el.toolsDrawer && !el.toolsDrawer.hidden) {
      lastBackPressAt = 0;
      toggleToolsDrawer(false);
      return;
    }

    // 2. Inside nested subject detail screen: return to previous screen
    if (currentView === "subject") {
      lastBackPressAt = 0;
      if (lastParentView === "timetable") {
        showTimetable();
      } else {
        showDashboard();
      }
      return;
    }

    // 3. On any secondary bottom-nav tab (e.g. Timetable): return to Dashboard
    if (currentView !== "dashboard") {
      lastBackPressAt = 0;
      showDashboard();
      return;
    }

    // 4. Root Dashboard with no overlays open: double-back within 2 seconds to exit
    const now = Date.now();
    if (now - lastBackPressAt < 2000) {
      lastBackPressAt = 0;
      if (capApp && typeof capApp.exitApp === "function") {
        capApp.exitApp();
      }
      return;
    }

    lastBackPressAt = now;
    showToast("Press back again to exit", "info");
  }

  function cleanupHardwareBackButton() {
    backButtonDisposed = true;
    backButtonSetupActive = false;
    if (backButtonListenerHandle && typeof backButtonListenerHandle.remove === "function") {
      const handle = backButtonListenerHandle;
      backButtonListenerHandle = null;
      Promise.resolve(handle.remove()).catch(() => {});
    }
  }

  function setupHardwareBackButton() {
    const capApp = getCapacitorAppPlugin();
    if (!capApp || typeof capApp.addListener !== "function") return;
    if (backButtonSetupActive || backButtonListenerHandle) return;

    backButtonDisposed = false;
    backButtonSetupActive = true;

    Promise.resolve(capApp.addListener("backButton", handleHardwareBackButton))
      .then((handle) => {
        if (backButtonDisposed) {
          if (handle && typeof handle.remove === "function") {
            Promise.resolve(handle.remove()).catch(() => {});
          }
          return;
        }
        backButtonListenerHandle = handle;
      })
      .catch((err) => {
        backButtonSetupActive = false;
        console.warn("Could not register Capacitor backButton listener:", err);
      });
  }

  /* --------------------------------------------------------------------------
     Cloud Sync Bridge & Launch Splash
     -------------------------------------------------------------------------- */
  window.KTUApp = {
    getSyncSnapshot() {
      return {
        completedTopics: state.checked || {},
        moduleNotes: state.notes || {},
        customLinks: state.customResources || {},
        timetableAttendance: state.attendance || {},
        customTimetable: state.customTimetable || null,
        settings: {
          theme: state.theme,
          exam: state.exam,
          timings: state.timings,
          labBatch: state.labBatch,
          mhAsFree: state.mhAsFree,
          pomoSessions: state.pomoSessions,
          pomoSound: state.pomoSound,
          activeFilter: state.activeFilter
        },
        updatedAt: Number(state.updatedAt || 0)
      };
    },
    applySyncSnapshot(snapshot, updatedAt) {
      if (!snapshot || typeof snapshot !== "object") return;
      const st = snapshot.settings || {};
      state = {
        ...defaultState(),
        checked: snapshot.completedTopics && typeof snapshot.completedTopics === "object" ? snapshot.completedTopics : {},
        notes: snapshot.moduleNotes && typeof snapshot.moduleNotes === "object" ? snapshot.moduleNotes : {},
        customResources: snapshot.customLinks && typeof snapshot.customLinks === "object" ? snapshot.customLinks : {},
        attendance:
          snapshot.timetableAttendance && typeof snapshot.timetableAttendance === "object"
            ? snapshot.timetableAttendance
            : {},
        customTimetable:
          snapshot.customTimetable && typeof snapshot.customTimetable === "object"
            ? snapshot.customTimetable
            : state.customTimetable,
        theme: st.theme === "light" ? "light" : state.theme,
        exam: st.exam && typeof st.exam === "object" ? { ...defaultState().exam, ...st.exam } : state.exam,
        timings: mergeTimings(st.timings || state.timings),
        labBatch: ["both", "batch1", "batch2"].includes(st.labBatch) ? st.labBatch : state.labBatch,
        mhAsFree: typeof st.mhAsFree === "boolean" ? st.mhAsFree : state.mhAsFree,
        pomoSessions: Number.isFinite(st.pomoSessions) ? Math.max(0, Math.floor(st.pomoSessions)) : state.pomoSessions,
        pomoSound: typeof st.pomoSound === "boolean" ? st.pomoSound : state.pomoSound,
        activeFilter: FILTERS.includes(st.activeFilter) ? st.activeFilter : state.activeFilter,
        updatedAt: Number(updatedAt || Date.now())
      };
      applyTheme(state.theme);
      saveState(true);
      syncCountdownInputs();
      updateCountdownDisplay();
      el.pomoSessionCount.textContent = String(state.pomoSessions);

      if (currentView === "subject" && currentSubjectCode) {
        const s = getSubject(currentSubjectCode);
        if (s) renderSubjectView(s);
      } else if (currentView === "timetable") {
        renderTimetableView();
      } else {
        renderDashboard();
      }
    }
  };

  function runLaunchSplashOnce() {
    const splash = document.getElementById("launch-splash");
    if (!splash) {
      document.body.classList.remove("splash-active");
      return;
    }

    const reduced = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    let alreadyShown = false;
    try {
      alreadyShown = sessionStorage.getItem("ktu_s4_splash_shown") === "1";
    } catch {
      alreadyShown = false;
    }

    if (alreadyShown) {
      splash.remove();
      document.body.classList.remove("splash-active");
      return;
    }

    try {
      sessionStorage.setItem("ktu_s4_splash_shown", "1");
    } catch {
      // Proceed gracefully if sessionStorage is unavailable
    }

    document.body.classList.add("splash-active");
    let exiting = false;
    let exitTimer = null;

    const finishSplash = (instant = false) => {
      if (exiting) return;
      exiting = true;
      clearTimeout(exitTimer);

      const exitClass = reduced && !instant ? "splash-exit-reduced" : "splash-exit";
      const exitDurationMs = instant ? 180 : reduced ? 250 : 410;

      if (instant) {
        splash.style.transition = "opacity 0.18s ease, transform 0.18s ease";
      }
      splash.classList.add(exitClass);
      document.body.classList.remove("splash-active");

      if (!reduced) {
        document.body.classList.add("dashboard-reveal");
        setTimeout(() => document.body.classList.remove("dashboard-reveal"), 560);
      }

      setTimeout(() => {
        splash.hidden = true;
        splash.remove();
      }, exitDurationMs + 30);
    };

    // Tap / click / key anywhere to skip immediately
    splash.addEventListener("click", () => finishSplash(true), { once: true });
    splash.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        finishSplash(true);
      }
    });

    // Stage 4 exit timing (~1.35s start -> ~1.75s done; or instant 250ms fade for reduced motion)
    exitTimer = setTimeout(() => finishSplash(false), reduced ? 120 : 1350);
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function init() {
    runLaunchSplashOnce();
    applyTheme(state.theme);
    renderPortals();
    renderDashboard();
    syncCountdownInputs();
    updateCountdownDisplay();
    updatePomoUI();
    bindEvents();
    setupHardwareBackButton();
    handleInitialHash();

    clearInterval(countdownInterval);
    countdownInterval = setInterval(updateCountdownDisplay, 1000);

    clearInterval(timetableClockInterval);
    timetableClockInterval = setInterval(() => {
      if (currentView === "dashboard") renderTodayClassesCard();
      else if (currentView === "timetable") {
        const now = new Date();
        el.ttLiveClockPill.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        renderTimetableGridDesktop();
        renderTimetableMobile();
      }
    }, 30000);
  }

  init();
})();
