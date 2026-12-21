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

  // ---------- Demo assistant, mirrors demo_assistant.py ----------
  const PRIO = { high: 0, medium: 1, low: 2 };
  const n1 = (x) => x.toFixed(1);
  const g = (x) => String(Number(x));
  function duePhrase(s) {
    const n = dayDiff(s, today);
    if (n === 0) return "today";
    if (n === 1) return "tomorrow";
    if (n < 0) return `${-n} day${n !== -1 ? "s" : ""} overdue`;
    const d = parse(s);
    return n < 7 ? d.toLocaleDateString("en-US", { weekday: "long" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  const line = (t) => `- ${t.course_code ? t.course_code + ": " : ""}${t.title}, ${t.due_date ? duePhrase(t.due_date) : "no date"} (${t.priority})`;
  const within = (t, days) => t.due_date && dayDiff(t.due_date, today) <= days;

  function courseSummary(c) {
    if (c.percent == null) return `${c.code} ${c.name} has no grades yet. Add a graded item on its course page to see where you stand.`;
    const out = [`${c.code} ${c.name}: ${n1(c.percent)}% (${c.letter}), target ${g(c.target)}%.`];
    if (c.percent >= c.target) out.push("You're on target.");
    if (c.needed != null) {
      const rem = g(100 - c.weight_used);
      if (c.needed <= 0) out.push(`You've locked in ${g(c.target)}% even with zeros on the remaining ${rem}%.`);
      else if (c.needed > 100) out.push(`Reaching ${g(c.target)}% would take ${n1(c.needed)}% on the remaining ${rem}%, so it may be worth adjusting the target or asking about extra credit.`);
      else out.push(`To finish at ${g(c.target)}%, average ${n1(c.needed)}% on the remaining ${rem}% of the grade.`);
    }
    const open = store.tasks.filter((t) => !t.is_done && t.course_id === c.id).length;
    if (open) out.push(`${open} open task${open !== 1 ? "s" : ""} for this course.`);
    return out.join(" ");
  }

  function demoReply(message) {
    const text = message.toLowerCase();
    const has = (words) => words.some((w) => text.includes(w));
    const open = store.tasks.map(finish).filter((t) => !t.is_done)
      .sort((a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999") || PRIO[a.priority] - PRIO[b.priority]);
    const courses = seed.courses;
    const graded = courses.filter((c) => c.percent != null);
    const gap = (c) => c.target - c.percent;
    const worstOf = (list) => list.reduce((a, b) => (gap(b) > gap(a) ? b : a));

    const squashed = text.replace(/\s+/g, "");
    const named = courses.find((c) => squashed.includes(c.code.toLowerCase().replace(/\s+/g, "")));
    if (named) return courseSummary(named);

    if (has(["overdue", "late", "missed"])) {
      const late = open.filter((t) => t.is_overdue);
      return late.length ? "Overdue and still open:\n" + late.map(line).join("\n") : "Nothing is overdue. You're caught up.";
    }
    if (has(["plan", "schedule", "study", "prioriti", "what should i"])) {
      const soon = open.filter((t) => within(t, 7))
        .sort((a, b) => (b.is_overdue - a.is_overdue) || PRIO[a.priority] - PRIO[b.priority] || a.due_date.localeCompare(b.due_date));
      if (!soon.length) return "Nothing is due in the next week, so it's a good time to review. " + (graded.length ? `Start with ${worstOf(graded).code}, which is furthest from its target.` : "");
      const out = ["Here's a plan built from what's due soonest and matters most:"];
      ["9:00", "11:00", "14:00", "16:00"].forEach((slot, i) => {
        const t = soon[i];
        if (t) out.push(`- ${slot} ${t.course_code ? t.course_code + ": " : ""}${t.title} (${duePhrase(t.due_date)})`);
      });
      const behind = graded.filter((c) => c.percent < c.target);
      if (behind.length) { const w = worstOf(behind); out.push(`- 18:00 Review for ${w.code}, it's ${n1(gap(w))} points below your target`); }
      out.push("Take a break between blocks, and tick tasks off on the dashboard as you finish them.");
      return out.join("\n");
    }
    if (has(["due", "deadline", "this week", "upcoming", "coming up", "next"])) {
      const week = open.filter((t) => within(t, 7) && !t.is_overdue);
      const late = open.filter((t) => t.is_overdue);
      let answer = week.length ? `${week.length} open task${week.length !== 1 ? "s" : ""} due in the next 7 days:\n` + week.map(line).join("\n") : "Nothing is due in the next 7 days.";
      if (late.length) answer += "\n\nAlso overdue:\n" + late.map(line).join("\n");
      return answer;
    }
    if (has(["attention", "struggl", "worst", "behind", "focus", "weak", "hardest", "help with"])) {
      if (!graded.length) return "None of your courses have grades yet. Add scores on a course page and I can tell you where to focus.";
      const behind = graded.filter((c) => c.percent < c.target);
      if (!behind.length) {
        const close = graded.reduce((a, b) => (b.percent - b.target < a.percent - a.target ? b : a));
        return `Every course is at or above its target. The closest call is ${close.code} at ${n1(close.percent)}% against ${g(close.target)}%.`;
      }
      const w = worstOf(behind);
      return "Focus on this one first. " + courseSummary(w);
    }
    if (has(["gpa", "grade point"])) {
      if (seed.gpa == null) return "Add grades to a course and I can estimate your GPA.";
      return [`Your estimated term GPA is ${seed.gpa.toFixed(2)}, from current grades:`,
        ...graded.map((c) => `- ${c.code}: ${c.letter} (${n1(c.percent)}%), ${g(c.credits)} credits`),
        "Try what-if changes on the GPA calculator page."].join("\n");
    }
    if (has(["grade", "standing", "how am i doing", "courses", "classes"])) {
      return "Where each course stands:\n" + courses.map((c) => c.percent != null ? `- ${c.code}: ${n1(c.percent)}% (${c.letter}), target ${g(c.target)}%` : `- ${c.code}: no grades yet`).join("\n");
    }
    if (/\b(hi|hello|hey|thanks|thank you)\b/.test(text)) return "Hi. Ask me about your deadlines, grades, GPA, or for a study plan.";
    return "I'm running in demo mode, so I answer questions about your own term. Try:\n- What's due this week?\n- Which course needs the most attention?\n- Make me a study plan for tomorrow\n- What's my GPA?" +
      (courses.length ? `\n- How am I doing in ${courses[0].code}?` : "");
  }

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
    if (path === "/api/chat") return json({ reply: demoReply(body.message || ""), mode: "demo" });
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
