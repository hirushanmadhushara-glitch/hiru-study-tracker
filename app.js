const SUPABASE_URL = "https://cfjnnztpyomufcimpqyb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_x-MyJT6tbCsjFdDeJWUZ9g_GAD0nBht";

const $ = id => document.getElementById(id);
const THEME_KEY = "hiru_theme_mode";

let db = null, rows = [], running = false, startAt = 0, elapsed = 0, tick = null, period = "daily", bar = null, pie = null;
let timerMode = "stopwatch";
let targetSeconds = 25 * 60;
let remainingSeconds = 25 * 60;
let alarmMuted = false;
let audioCtx = null;

const configured = !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");
const total = a => a.reduce((n, x) => n + (x.duration_seconds || 0), 0);
const today = () => new Date().toLocaleDateString("en-CA");
const fmt = s => [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(x => String(x).padStart(2, "0")).join(":");
const mins = s => {
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

function message(id, t, err = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = t;
  el.style.color = err ? "#ff9ca9" : "";
}

function applyTheme(mode) {
  const selected = mode || "auto";
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = selected === "auto" ? (prefersDark ? "dark" : "light") : selected;
  document.documentElement.setAttribute("data-theme", resolved);
  if ($("themeSelect")) $("themeSelect").value = selected;
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "auto";
  applyTheme(saved);
  if ($("themeSelect")) {
    $("themeSelect").addEventListener("change", e => {
      const mode = e.target.value;
      localStorage.setItem(THEME_KEY, mode);
      applyTheme(mode);
    });
  }
}

function initManualDefaults() {
  if ($("manualDate") && !$("manualDate").value) {
    $("manualDate").value = today();
  }
}

function playAlarmSound() {
  if (alarmMuted) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  if (!audioCtx) audioCtx = new AudioContextClass();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const beeps = [0, 0.35, 0.7];
  beeps.forEach(offset => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + offset);

    gain.gain.setValueAtTime(0.001, audioCtx.currentTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + offset + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + offset + 0.25);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + offset);
    osc.stop(audioCtx.currentTime + offset + 0.26);
  });
}

function syncTimerDisplay() {
  if (timerMode === "countdown") {
    $("timer").textContent = fmt(Math.max(0, remainingSeconds));
  } else {
    $("timer").textContent = fmt(elapsed);
  }
}

if (configured && window.supabase) {
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
  message("authmsg", "Supabase client load වුණේ නැහැ. Connection check කරන්න.", true);
}

async function init() {
  if (!db) return;
  const { data: { session } } = await db.auth.getSession();
  show(session?.user);
  db.auth.onAuthStateChange((_e, s) => show(s?.user));
}

function show(u) {
  $("auth").classList.toggle("hidden", !!u);
  $("app").classList.toggle("hidden", !u);
  $("userbar").classList.toggle("hidden", !u);
  if (u) {
    $("useremail").textContent = u.email;
    initManualDefaults();
    load();
  }
}

$("login").onclick = async () => {
  if (!db) return;
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || !password) {
    message("authmsg", "Email සහ password දෙකම ඇතුළත් කරන්න.", true);
    return;
  }
  message("authmsg", "Logging in...");
  const { error } = await db.auth.signInWithPassword({ email, password });
  message("authmsg", error?.message || "Login successful", !!error);
};

$("signup").onclick = async () => {
  if (!db) return;
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || password.length < 6) {
    message("authmsg", "Email සහ අවම අක්ෂර 6ක password එකක් දෙන්න.", true);
    return;
  }
  const { data, error } = await db.auth.signUp({ email, password });
  message("authmsg", error?.message || (data.session ? "Account created" : "Account created. Email confirmation check කරන්න."), !!error);
};

$("logout").onclick = async () => {
  if (!db) return;
  await db.auth.signOut();
  show(null);
};

async function load() {
  const { data, error } = await db.from("study_sessions").select("*").order("started_at", { ascending: false });
  if (error) {
    message("globalmsg", error.message, true);
    return;
  }
  rows = data || [];
  const { data: p } = await db.from("study_settings").select("*").maybeSingle();
  if (p) {
    $("dailyTarget").value = p.daily_target;
    $("weeklyTarget").value = p.weekly_target;
  }
  render();
  graphs();
  history();
}

function weekStart(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return x;
}

function render() {
  const d = today(), w = weekStart(new Date());
  const day = rows.filter(x => new Date(x.started_at).toLocaleDateString("en-CA") === d);
  const week = rows.filter(x => new Date(x.started_at) >= w);
  const a = total(rows), t = total(day), v = total(week);
  $("todayTotal").textContent = mins(t);
  $("weekTotal").textContent = mins(v);
  $("allTotal").textContent = mins(a);
  $("count").textContent = rows.length;
  $("dailyProgress").textContent = `Daily: ${Math.floor(t / 60)} / ${$("dailyTarget").value} min`;
  $("weeklyProgress").textContent = `Weekly: ${Math.floor(v / 60)} / ${$("weeklyTarget").value} min`;
}

$("timerMode").onchange = () => {
  if (running) return;
  timerMode = $("timerMode").value;
  $("countdownBox").classList.toggle("hidden", timerMode !== "countdown");
  elapsed = 0;
  targetSeconds = Math.max(1, +$("countdownMins").value || 25) * 60;
  remainingSeconds = targetSeconds;
  syncTimerDisplay();
};

$("countdownMins").onchange = () => {
  if (running || timerMode !== "countdown") return;
  targetSeconds = Math.max(1, +$("countdownMins").value || 25) * 60;
  remainingSeconds = targetSeconds;
  syncTimerDisplay();
};

$("testAlarm").onclick = () => {
  playAlarmSound();
  message("timerMsg", alarmMuted ? "Sound OFF කරලා තියෙන්නේ." : "Alarm sound test කළා 🔔");
};

$("muteAlarm").onclick = () => {
  alarmMuted = !alarmMuted;
  $("muteAlarm").textContent = alarmMuted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
};

$("start").onclick = () => {
  if (running) return;
  running = true;
  startAt = Date.now();
  $("start").disabled = true;
  $("pause").disabled = false;
  $("finish").disabled = false;

  if (timerMode === "countdown" && remainingSeconds <= 0) {
    targetSeconds = Math.max(1, +$("countdownMins").value || 25) * 60;
    remainingSeconds = targetSeconds;
  }

  tick = setInterval(() => {
    const delta = Math.floor((Date.now() - startAt) / 1000);
    if (timerMode === "countdown") {
      const left = Math.max(0, remainingSeconds - delta);
      $("timer").textContent = fmt(left);
      if (left === 0) {
        clearInterval(tick);
        running = false;
        elapsed += targetSeconds - remainingSeconds;
        remainingSeconds = 0;
        $("start").disabled = false;
        $("pause").disabled = true;
        playAlarmSound();
        message("timerMsg", "⏰ Time up! 'Finish & Save' ඔබා session එක save කරන්න.");
      }
    } else {
      $("timer").textContent = fmt(elapsed + delta);
    }
  }, 500);

  message("timerMsg", timerMode === "countdown" ? "Countdown running…" : "Timer running…");
};

$("pause").onclick = () => {
  if (!running) return;
  const delta = Math.floor((Date.now() - startAt) / 1000);
  elapsed += delta;
  if (timerMode === "countdown") {
    remainingSeconds = Math.max(0, remainingSeconds - delta);
  }
  running = false;
  clearInterval(tick);
  syncTimerDisplay();
  $("start").disabled = false;
  $("pause").disabled = true;
  message("timerMsg", "Paused. නැවත Start කරන්න.");
};

$("finish").onclick = async () => {
  if (running) {
    const delta = Math.floor((Date.now() - startAt) / 1000);
    elapsed += delta;
    clearInterval(tick);
  }
  const dur = elapsed;
  running = false;
  elapsed = 0;
  remainingSeconds = Math.max(1, +$("countdownMins").value || 25) * 60;
  syncTimerDisplay();
  $("start").disabled = false;
  $("pause").disabled = true;
  $("finish").disabled = true;

  if (dur < 10) {
    message("timerMsg", "තත්පර 10කට අඩු නිසා save කළේ නැහැ.");
    return;
  }

  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from("study_sessions").insert({
    user_id: user.id,
    subject: $("subject").value,
    topic: $("topic").value.trim(),
    notes: $("notes").value.trim(),
    started_at: new Date(Date.now() - dur * 1000).toISOString(),
    ended_at: new Date().toISOString(),
    duration_seconds: dur
  });
  if (error) {
    message("timerMsg", error.message, true);
    return;
  }
  $("topic").value = "";
  $("notes").value = "";
  message("timerMsg", "Cloud එකට Save වුණා ✓");
  load();
};

$("addManualBtn").onclick = async () => {
  if (!db) return;
  const h = Math.max(0, parseInt($("manualHours").value, 10) || 0);
  const m = Math.max(0, Math.min(59, parseInt($("manualMins").value, 10) || 0));
  const dur = (h * 3600) + (m * 60);
  const topic = $("manualTopic").value.trim();
  const notes = $("manualNotes").value.trim();
  const dateStr = $("manualDate").value || today();

  if (!topic) {
    message("manualMsg", "කරුණාකර වැඩේ නම / Topic ඇතුළත් කරන්න.", true);
    return;
  }
  if (dur <= 0) {
    message("manualMsg", "පැය හෝ මිනිත්තු ගණන 0ට වඩා වැඩි විය යුතුයි.", true);
    return;
  }

  const now = new Date();
  const [y, mo, da] = dateStr.split("-").map(Number);
  const endDt = new Date(y, (mo || 1) - 1, da || 1, now.getHours(), now.getMinutes(), now.getSeconds());
  const startDt = new Date(endDt.getTime() - dur * 1000);

  message("manualMsg", "Saving...");
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from("study_sessions").insert({
    user_id: user.id,
    subject: $("manualSubject").value,
    topic,
    notes,
    started_at: startDt.toISOString(),
    ended_at: endDt.toISOString(),
    duration_seconds: dur
  });

  if (error) {
    message("manualMsg", error.message, true);
    return;
  }
  $("manualTopic").value = "";
  $("manualNotes").value = "";
  message("manualMsg", "Manual session එක cloud එකට add වුණා ✓");
  load();
};

$("saveTargets").onclick = async () => {
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from("study_settings").upsert({
    user_id: user.id,
    daily_target: +$("dailyTarget").value,
    weekly_target: +$("weeklyTarget").value,
    updated_at: new Date().toISOString()
  }, { onConflict: "user_id" });
  message("targetMsg", error?.message || "Targets saved ✓", !!error);
  if (!error) render();
};

function key(date, p) {
  const d = new Date(date);
  if (p === "daily") return d.toLocaleDateString("en-CA");
  if (p === "weekly") return weekStart(d).toLocaleDateString("en-CA");
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function labels() {
  const out = [], now = new Date();
  if (period === "daily") {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      out.push([d.toLocaleDateString("en-CA"), d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })]);
    }
  } else if (period === "weekly") {
    for (let i = 7; i >= 0; i--) {
      const d = weekStart(now);
      d.setDate(d.getDate() - 7 * i);
      out.push([d.toLocaleDateString("en-CA"), d.toLocaleDateString(undefined, { day: "numeric", month: "short" })]);
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push([`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, d.toLocaleDateString(undefined, { month: "short", year: "2-digit" })]);
    }
  }
  return out;
}

function graphs() {
  const l = labels();
  if (bar) bar.destroy();
  bar = new Chart($("studyChart"), {
    type: "bar",
    data: {
      labels: l.map(x => x[1]),
      datasets: [{
        label: "Study minutes",
        data: l.map(x => Math.round(total(rows.filter(r => key(r.started_at, period) === x[0])) / 60)),
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, title: { display: true, text: "Minutes" } } }
    }
  });

  const subs = ["Biology", "Chemistry", "Physics", "General English", "Other"];
  if (pie) pie.destroy();
  pie = new Chart($("subjectChart"), {
    type: "doughnut",
    data: {
      labels: subs,
      datasets: [{ data: subs.map(s => Math.round(total(rows.filter(r => r.subject === s)) / 60)) }]
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } }
  });
}

document.querySelectorAll("[data-period]").forEach(b => {
  b.onclick = () => {
    period = b.dataset.period;
    document.querySelectorAll("[data-period]").forEach(x => {
      x.classList.toggle("active", x === b);
      x.classList.toggle("secondary", x !== b);
    });
    graphs();
  };
});

function esc(s) {
  return String(s || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function history() {
  const sub = $("filterSubject").value, from = $("fromDate").value, to = $("toDate").value;
  const a = rows.filter(r => (!sub || r.subject === sub) && (!from || r.started_at.slice(0, 10) >= from) && (!to || r.started_at.slice(0, 10) <= to));
  $("history").innerHTML = a.map(r => `<tr><td>${new Date(r.started_at).toLocaleString()}</td><td>${esc(r.subject)}</td><td>${esc(r.topic) || "—"}</td><td>${mins(r.duration_seconds)}</td><td>${esc(r.notes)}</td><td><button class="danger" data-delete="${r.id}">Delete</button></td></tr>`).join("");
  $("historyMsg").textContent = `${a.length} sessions`;
  document.querySelectorAll("[data-delete]").forEach(b => {
    b.onclick = async () => {
      if (confirm("මෙම session එක delete කරන්නද?")) {
        const { error } = await db.from("study_sessions").delete().eq("id", b.dataset.delete);
        if (error) alert(error.message);
        else load();
      }
    };
  });
}

$("filterBtn").onclick = history;
$("refresh").onclick = load;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

initTheme();
syncTimerDisplay();
init();
