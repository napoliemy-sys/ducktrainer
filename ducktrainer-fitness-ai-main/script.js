// DuckTrainer — vanilla JS
const API_BASE = "https://emynapoli.pythonanywhere.com";

const state = {
  user: localStorage.getItem("dt_user") || null,
  level: localStorage.getItem("dt_level") || "beginner",
};

// ---------- AUTH (user + email + password, stored in localStorage) ----------
const loginOverlay = document.getElementById("loginOverlay");
const userLabel = document.getElementById("userLabel");

function getUsers() {
  try { return JSON.parse(localStorage.getItem("dt_users")) || {}; }
  catch { return {}; }
}
function setUsers(u) { localStorage.setItem("dt_users", JSON.stringify(u)); }

function showLogin() { loginOverlay.style.display = "flex"; }
function hideLogin() { loginOverlay.style.display = "none"; }
function refreshUser() {
  if (state.user) {
    userLabel.textContent = state.user;
    hideLogin();
    renderSchedule();
    renderSavedWorkouts();
    syncFromBackend();
  } else {
    userLabel.textContent = "Guest";
    showLogin();
  }
}

// Tabs
document.querySelectorAll(".auth-tab").forEach((t) => {
  t.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach((x) => x.classList.remove("active"));
    document.querySelectorAll(".auth-form").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    document.getElementById(t.dataset.tab + "Form").classList.add("active");
  });
});

// Sign up
document.getElementById("signupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = document.getElementById("signupMsg");
  msg.classList.remove("ok");
  const username = document.getElementById("signupUser").value.trim();
  const email = document.getElementById("signupEmail").value.trim().toLowerCase();
  const password = document.getElementById("signupPassword").value;
  if (!username || !email || !password) { msg.textContent = "All fields are required."; return; }
  if (password.length < 6) { msg.textContent = "Password must be at least 6 characters."; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Invalid email."; return; }
  const users = getUsers();
  if (users[username.toLowerCase()]) { msg.textContent = "Username already taken."; return; }
  if (Object.values(users).some((u) => u.email === email)) { msg.textContent = "Email already used."; return; }
  users[username.toLowerCase()] = { username, email, password };
  setUsers(users);
  state.user = username;
  localStorage.setItem("dt_user", username);
  msg.classList.add("ok");
  msg.textContent = "Account created! Welcome 💪";
  setTimeout(refreshUser, 400);
});

// Log in
document.getElementById("loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = document.getElementById("loginMsg");
  msg.classList.remove("ok");
  const id = document.getElementById("loginIdentifier").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;
  if (!id || !password) { msg.textContent = "Enter username/email and password."; return; }
  const users = getUsers();
  let found = users[id];
  if (!found) found = Object.values(users).find((u) => u.email === id);
  if (!found || found.password !== password) { msg.textContent = "Invalid credentials."; return; }
  state.user = found.username;
  localStorage.setItem("dt_user", found.username);
  refreshUser();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  state.user = null;
  localStorage.removeItem("dt_user");
  refreshUser();
});

// ---------- NAVIGATION ----------
const navLinks = document.querySelectorAll(".nav-link");
const pages = document.querySelectorAll(".page");
navLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    const target = link.dataset.page;
    navLinks.forEach((l) => l.classList.remove("active"));
    link.classList.add("active");
    pages.forEach((p) => p.classList.remove("active"));
    document.getElementById("page-" + target).classList.add("active");
    document.getElementById("sidebar").classList.remove("open");
    if (target === "schedule") { renderSchedule(); renderSavedWorkouts(); }
  });
});

// HAMBURGER
document.getElementById("hamburger").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

// ---------- LEVEL BUTTONS ----------
document.querySelectorAll(".btn-level").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.level = btn.dataset.level;
    localStorage.setItem("dt_level", state.level);
    document.getElementById("levelChosen").textContent =
      `Level selected: ${state.level.toUpperCase()} 💪`;
    document.getElementById("levelSelect").value =
      state.level === "expert" ? "expert" : "beginner";
  });
});

// ---------- WORKOUT GENERATION ----------
let lastWorkout = null;
document.getElementById("generateBtn").addEventListener("click", async () => {
  const goalsText = document.getElementById("goalsInput").value.trim();
  const level = document.getElementById("levelSelect").value;
  const duration = parseInt(document.getElementById("durationInput").value, 10) || 45;
  const cats = Array.from(document.querySelectorAll("#categoryChips input:checked")).map((i) => i.value);
  if (!cats.length) return alert("Pick at least one category");

  const body = {
    level,
    goals: goalsText ? goalsText.split(/[,\n]/).map((s) => s.trim()).filter(Boolean) : ["strength"],
    categories: cats,
    duration_minutes: duration,
  };

  const result = document.getElementById("workoutResult");
  result.innerHTML = `<p class="muted">🦆 Duck is cooking your plan...</p>`;
  try {
    const res = await fetch(`${API_BASE}/api/generate-workout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    lastWorkout = data;
    renderWorkout(data);
  } catch (err) {
    result.innerHTML = `<p style="color:var(--danger)">Error contacting backend: ${err.message}</p>`;
  }
});

function renderWorkout(data) {
  const result = document.getElementById("workoutResult");
  const exercises = data.exercises || data.workout || [];
  const name = data.name || data.workout_name || "Custom Workout";
  const lvl = data.level || state.level;
  const time = data.duration_minutes || data.estimated_time || "—";
  const tip = data.duck_tip || data.tip || "Keep going, gorilla in the making!";

  result.innerHTML = `
    <div class="result-header">
      <h2>${name}</h2>
      <div class="result-meta">
        <span>🎯 Level: <b>${lvl}</b></span>
        <span>⏱ ${time} min</span>
        <span>🏋️ ${exercises.length} exercises</span>
      </div>
      <div class="duck-tip">🦆 ${tip}</div>
      <button class="btn-primary save-result-btn" id="saveWorkoutBtn">💾 Save to My Schedule</button>
    </div>
    <div class="exercise-grid">
      ${exercises.map((ex, i) => `
        <div class="exercise-card" data-idx="${i}">
          <span class="cat">${ex.category || "general"}</span>
          <h4>${ex.name || "Exercise"}</h4>
          <p>💪 ${(ex.muscles || ex.muscle_groups || []).join(", ") || "—"}</p>
          <p>🔁 ${ex.sets || 3} sets × ${ex.reps || ex.repetitions || "10"} reps</p>
        </div>`).join("")}
    </div>`;

  document.querySelectorAll(".exercise-card").forEach((card) => {
    card.addEventListener("click", () => openExerciseModal(exercises[+card.dataset.idx]));
  });
  document.getElementById("saveWorkoutBtn").addEventListener("click", saveCurrentWorkout);
}

// ---------- EXERCISE MODAL ----------
const modal = document.getElementById("modal");
document.getElementById("modalClose").addEventListener("click", () => modal.classList.remove("open"));
modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });

function openExerciseModal(ex) {
  document.getElementById("modalBody").innerHTML = `
    <h2>${ex.name || "Exercise"}</h2>
    <div class="placeholder-img">
      <img src="gorilla-1.png" alt="Gorilla exercise frame 1" />
      <img src="gorilla-2.png" alt="Gorilla exercise frame 2" class="frame-2" />
    </div>
    <p>${ex.description || "Perform the movement with controlled tempo and full range of motion."}</p>
    <div class="meta">
      <span>📂 ${ex.category || "general"}</span>
      <span>🏷 ${ex.type || ex.exercise_type || "strength"}</span>
      <span>💤 Rest: ${ex.rest || ex.recovery_time || "60"}s</span>
    </div>
    <p>💪 Muscles: ${(ex.muscles || ex.muscle_groups || []).join(", ") || "—"}</p>
    <p>🔁 ${ex.sets || 3} sets × ${ex.reps || ex.repetitions || "10"} reps</p>`;
  modal.classList.add("open");
}

// ---------- CHAT ----------
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
function addChat(who, text) {
  const div = document.createElement("div");
  div.className = "chat-msg " + (who === "user" ? "user" : "duck");
  div.innerHTML = `<div class="who">${who === "user" ? (state.user || "You") : "🦆 Duck AI"}</div>${text}`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}
addChat("duck", "Quack! I'm DuckTrainer AI 🦆💪 Ask me anything about training!");
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("chatInput");
  const msg = input.value.trim();
  if (!msg) return;
  addChat("user", msg);
  input.value = "";
  try {
    const res = await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: msg, session_id: state.user || "default" }),
    });
    const data = await res.json();
    addChat("duck", data.reply || data.response || data.message || "Quack! (no reply)");
  } catch (err) {
    addChat("duck", `⚠️ Couldn't reach the gym: ${err.message}`);
  }
});

// ---------- SCHEDULE (per-user localStorage + Flask backend sync) ----------
function userKey(suffix) { return `dt_${suffix}_${state.user || "guest"}`; }

function getSchedule() {
  try { return JSON.parse(localStorage.getItem(userKey("schedule"))) || []; }
  catch { return []; }
}
function setSchedule(arr) { localStorage.setItem(userKey("schedule"), JSON.stringify(arr)); }
function getSavedWorkouts() {
  try { return JSON.parse(localStorage.getItem(userKey("workouts"))) || []; }
  catch { return []; }
}
function setSavedWorkouts(arr) { localStorage.setItem(userKey("workouts"), JSON.stringify(arr)); }

// ----- Backend sync helpers (best-effort, non-blocking) -----
async function backendSync(path, payload) {
  if (!state.user) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: state.user, ...payload }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json().catch(() => ({}));
  } catch (err) {
    console.warn("[DuckTrainer] backend sync failed:", err.message);
    return null;
  }
}

async function backendFetch(path) {
  if (!state.user) return null;
  try {
    const res = await fetch(`${API_BASE}${path}?user=${encodeURIComponent(state.user)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn("[DuckTrainer] backend fetch failed:", err.message);
    return null;
  }
}

// Pull from backend on login and merge with local cache (backend wins on conflicts)
async function syncFromBackend() {
  if (!state.user) return;
  const [workoutsResp, scheduleResp] = await Promise.all([
    backendFetch("/api/workouts"),
    backendFetch("/api/schedule"),
  ]);
  if (workoutsResp) {
    const remote = workoutsResp.workouts || workoutsResp.data || workoutsResp || [];
    if (Array.isArray(remote) && remote.length) {
      const local = getSavedWorkouts();
      const map = new Map(local.map((x) => [x.id, x]));
      remote.forEach((x) => map.set(x.id, x));
      setSavedWorkouts(Array.from(map.values()));
      renderSavedWorkouts();
    }
  }
  if (scheduleResp) {
    const remote = scheduleResp.schedule || scheduleResp.data || scheduleResp || [];
    if (Array.isArray(remote) && remote.length) {
      const local = getSchedule();
      const map = new Map(local.map((x) => [x.id, x]));
      remote.forEach((x) => map.set(x.id, x));
      setSchedule(Array.from(map.values()));
      renderSchedule();
    }
  }
}

document.getElementById("addScheduleBtn").addEventListener("click", () => {
  if (!state.user) return alert("Please log in first");
  const item = {
    id: Date.now(),
    day: document.getElementById("dayInput").value,
    type: document.getElementById("typeInput").value.trim() || "Workout",
    notes: document.getElementById("notesInput").value.trim(),
  };
  const arr = getSchedule();
  arr.push(item);
  setSchedule(arr);
  document.getElementById("typeInput").value = "";
  document.getElementById("notesInput").value = "";
  renderSchedule();
  // mirror to backend
  backendSync("/api/schedule", { item });
});

function renderSchedule() {
  const list = document.getElementById("scheduleList");
  if (!list) return;
  const arr = getSchedule();
  if (!arr.length) { list.innerHTML = `<p class="muted">No workout days added yet.</p>`; return; }
  list.innerHTML = arr.map((it) => `
    <div class="saved-item">
      <div>
        <h4>${it.day} — ${it.type}</h4>
        ${it.notes ? `<small>${it.notes}</small>` : ""}
      </div>
      <div class="actions">
        <button class="btn-small" data-del="${it.id}">Delete</button>
      </div>
    </div>`).join("");
  list.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    const id = +b.dataset.del;
    setSchedule(getSchedule().filter((x) => x.id !== id));
    renderSchedule();
    backendSync("/api/schedule/delete", { id });
  }));
}

function saveCurrentWorkout() {
  if (!state.user) return alert("Please log in to save workouts");
  if (!lastWorkout) return;
  const entry = { id: Date.now(), savedAt: new Date().toISOString(), workout: lastWorkout };
  const arr = getSavedWorkouts();
  arr.push(entry);
  setSavedWorkouts(arr);
  alert("✅ Workout saved to My Schedule!");
  renderSavedWorkouts();
  // mirror to backend
  backendSync("/api/workouts", { entry });
}

function renderSavedWorkouts() {
  const list = document.getElementById("savedWorkouts");
  if (!list) return;
  const arr = getSavedWorkouts();
  if (!arr.length) { list.innerHTML = `<p class="muted">No saved workouts yet. Generate one!</p>`; return; }
  list.innerHTML = arr.map((it) => {
    const w = it.workout;
    const name = w.name || w.workout_name || "Workout";
    const count = (w.exercises || w.workout || []).length;
    const date = new Date(it.savedAt).toLocaleDateString();
    return `
      <div class="saved-item">
        <div>
          <h4>${name}</h4>
          <small>${count} exercises · saved ${date}</small>
        </div>
        <div class="actions">
          <button class="btn-small" data-view="${it.id}">View</button>
          <button class="btn-small" data-del-w="${it.id}">Delete</button>
        </div>
      </div>`;
  }).join("");
  list.querySelectorAll("[data-del-w]").forEach((b) => b.addEventListener("click", () => {
    const id = +b.dataset.delW;
    setSavedWorkouts(getSavedWorkouts().filter((x) => x.id !== id));
    renderSavedWorkouts();
    backendSync("/api/workouts/delete", { id });
  }));
  list.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
    const it = getSavedWorkouts().find((x) => x.id === +b.dataset.view);
    if (it) {
      lastWorkout = it.workout;
      renderWorkout(it.workout);
      document.querySelector('.nav-link[data-page="workout"]').click();
      window.scrollTo({ top: document.getElementById("workoutResult").offsetTop - 20, behavior: "smooth" });
    }
  }));
}

// ---------- CONTACT FORM ----------
document.getElementById("contactForm").addEventListener("submit", (e) => {
  e.preventDefault();
  document.getElementById("contactSuccess").textContent =
    "✅ Message sent! The duck will quack back soon.";
  e.target.reset();
});

// ---------- INIT ----------
refreshUser();
