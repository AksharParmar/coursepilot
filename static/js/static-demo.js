// Stand-in for the Flask server in the static demo (GitHub Pages).
// Tasks live in localStorage, dates shift so the sample term always sits around today,
// and anything that needs the server explains itself instead of failing.
(() => {
  window.CP_STATIC = true;
  const KEY = "cp_static_demo_v1";
  const seed = window.DEMO_SEED || { built: null, tasks: [], courses: [] };
  const codes = Object.fromEntries(seed.courses.map((c) => [c.id, c.code]));

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = iso(new Date());
  const shiftDate = (s, n) => { if (!s) return s; const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const dayDiff = (a, b) => Math.round((parse(a) - parse(b)) / 86400000);

  let store;
  try { store = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { store = null; }
  if (!store) store = { anchor: seed.built || today, tasks: seed.tasks, nextId: 1000 };
  const drift = dayDiff(today, store.anchor);
  if (drift) {
    store.tasks = store.tasks.map((t) => ({ ...t, due_date: shiftDate(t.due_date, drift) }));
    store.anchor = today;
  }

  const finish = (t) => ({
    ...t,
    course_code: t.course_id ? codes[t.course_id] || null : null,
    is_overdue: Boolean(t.due_date && !t.is_done && t.due_date < today),
  });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  store.tasks = store.tasks.map(finish);
  save();

  // Page scripts read these on DOMContentLoaded
  if ("TASKS" in window) window.TASKS = store.tasks;
  if ("CAL_TASKS" in window) window.CAL_TASKS = store.tasks.filter((t) => t.due_date);

  const json = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
  const realFetch = window.fetch.bind(window);

  window.fetch = (url, opts = {}) => {
    const path = String(url);
    const method = (opts.method || "GET").toUpperCase();
    const body = opts.body ? JSON.parse(opts.body) : {};
    if (path === "/api/tasks" && method === "GET") return json(store.tasks);
    if (path === "/api/tasks" && method === "POST") {
      if (!(body.title || "").trim()) return json({ error: "Give the task a title" }, 400);
      const t = finish({ id: store.nextId++, notes: "", priority: "medium", is_done: false, due_date: null, course_id: null, ...body, course_id: body.course_id ? Number(body.course_id) : null });
      store.tasks.push(t);
      save();
      return json(t, 201);
    }
    const m = path.match(/^\/api\/tasks\/(\d+)$/);
    if (m) {
      const id = Number(m[1]);
      const i = store.tasks.findIndex((t) => t.id === id);
      if (i < 0) return json({ error: "Not found" }, 404);
      if (method === "DELETE") { store.tasks.splice(i, 1); save(); return json({ ok: true }); }
      if ("course_id" in body) body.course_id = body.course_id ? Number(body.course_id) : null;
      store.tasks[i] = finish({ ...store.tasks[i], ...body });
      save();
      return json(store.tasks[i]);
    }
    if (path === "/api/chat") {
      return json({ error: "The assistant runs on Gemini through the Flask server, so it's off in this static demo. Run the app locally with a GOOGLE_API_KEY to try it" }, 503);
    }
    return realFetch(url, opts);
  };

  // Forms that would post to the server: walk the demo forward, or explain
  const NEXT = { "login.html": "index.html", "signup.html": "welcome.html", "welcome.html": "welcome-2.html", "welcome-2.html": "welcome-3.html", "welcome-3.html": "index.html" };
  document.addEventListener("submit", (e) => {
    const form = e.target;
    if ((form.getAttribute("method") || "").toLowerCase() !== "post") return;
    e.preventDefault();
    const page = location.pathname.split("/").pop() || "index.html";
    if ((form.getAttribute("action") || "").includes("logout")) return (location.href = "login.html");
    if (NEXT[page]) return (location.href = NEXT[page]);
    window.CP?.toast("Saving grades and courses needs the Flask server. Tasks still work here", "error");
  }, true);

  // Server-rendered relative dates were computed on the build day
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-due]").forEach((el) => {
      const due = shiftDate(el.dataset.due, dayDiff(today, seed.built || today));
      el.textContent = window.CP.relativeDue(due);
    });
  });
})();
