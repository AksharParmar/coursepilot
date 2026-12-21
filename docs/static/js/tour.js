// Guided tour: a welcome card, then a spotlight that glides between parts of the dashboard.
// Opens on the first dashboard visit, and again from "Tour" in the sidebar.
(() => {
  const KEY = "cp_tour_done";
  const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };
  const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };

  const STEPS = [
    { sel: ".term-figures", title: "Your term at a glance", body: "Estimated GPA from your current grades, plus what's open, due this week and overdue. These update the moment you tick a task off." },
    { sel: ".standing", card: true, title: "Every course against its target", body: "The bar is your current grade and the dark tick is the grade you're aiming for. Teal means you're on target. Click a course to open its gradebook." },
    { sel: "#agenda", card: true, title: "A planner for the next two weeks", body: "Tasks are grouped by day with anything overdue at the top. Tick the box to finish one, or add a task in the row below." },
    { sel: "#mini-cal-card", title: "The month at a glance", body: "A dot marks every day with something due. Click a day to see what's on it or add a task." },
    { sel: ".topbar [data-open-assistant]", title: "Ask the assistant", body: "Press / anywhere. It answers from your own data, like what's due this week or which course needs attention.", action: "Try it" },
    { sel: "#sidebar .nav-label + .nav", title: "Everything else lives here", body: "Tasks with filters, a full calendar, each course's gradebook and a GPA calculator with what-if grades." },
  ];

  let root, spot, card, index = -1, steps = [];

  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const target = (s) => { const el = document.querySelector(s.sel); return s.card ? el?.closest(".card") : el; };

  function build() {
    root = document.createElement("div");
    root.className = "tour";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "CoursePilot tour");
    root.innerHTML = `<div class="tour-spot"></div><div class="tour-card" tabindex="-1"></div>`;
    document.body.append(root);
    spot = root.querySelector(".tour-spot");
    card = root.querySelector(".tour-card");
    root.addEventListener("click", (e) => {
      const act = e.target.closest("[data-tour]")?.dataset.tour;
      if (act === "next") go(index + 1);
      else if (act === "back") go(index - 1);
      else if (act === "skip" || act === "done") close();
      else if (act === "try") { close(); document.querySelector("[data-open-assistant]")?.click(); }
      else if (act === "start") go(0);
    });
    document.addEventListener("keydown", onKey);
    addEventListener("resize", place);
    addEventListener("scroll", place, { passive: true });
    requestAnimationFrame(() => root.classList.add("in"));
  }

  function onKey(e) {
    if (!root) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight" && index >= 0) go(index + 1);
    if (e.key === "ArrowLeft" && index > 0) go(index - 1);
  }

  function welcome() {
    build();
    root.classList.add("is-welcome");
    card.className = "tour-card welcome";
    const logo = document.querySelector(".brand img")?.getAttribute("src") || "";
    card.innerHTML = `
      <div class="tour-art" aria-hidden="true">
        ${[["CS 171", 77, 86, "B+"], ["CI 102", 84, 80, "A-"], ["MATH 122", 56, 70, "C+"]].map(([c, w, t, l], i) => `
          <div class="tour-art-row" style="--i:${i}">
            <span class="code">${c}</span>
            <span class="bar"><span class="fill ${w >= t ? "on" : ""}" style="--w:${w}%"></span><span class="tick" style="--t:${t}%"></span></span>
            <span class="grade ${w >= t ? "on-track" : ""}">${l}</span>
          </div>`).join("")}
      </div>
      ${logo ? `<img class="tour-logo" src="${logo}" alt="CoursePilot">` : ""}
      <h2>Welcome to your term</h2>
      <p>A quick tour of where your grades, deadlines and GPA live. It takes about 30 seconds.</p>
      <div class="tour-actions">
        <button class="btn btn-ghost" data-tour="skip">Skip</button>
        <button class="btn btn-primary btn-lg" data-tour="start">Start the tour</button>
      </div>`;
    card.focus({ preventScroll: true });
  }

  function go(i) {
    if (i >= steps.length) return finish();
    if (i < 0) return;
    const forward = i > index;
    index = i;
    root.classList.remove("is-welcome", "is-finish");
    const s = steps[i];
    const el = target(s);
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    card.className = `tour-card step ${forward ? "from-right" : "from-left"}`;
    card.innerHTML = `
      <div class="tour-count mono">${i + 1} of ${steps.length}</div>
      <h2>${s.title}</h2>
      <p>${s.body}</p>
      <div class="tour-foot">
        <div class="tour-dots">${steps.map((_, j) => `<i class="${j === i ? "on" : j < i ? "past" : ""}"></i>`).join("")}</div>
        <div class="tour-actions">
          ${i > 0 ? `<button class="btn btn-ghost btn-sm" data-tour="back">Back</button>` : `<button class="btn btn-ghost btn-sm" data-tour="skip">Skip</button>`}
          ${s.action ? `<button class="btn btn-secondary btn-sm" data-tour="try">${s.action}</button>` : ""}
          <button class="btn btn-primary btn-sm" data-tour="next">${i === steps.length - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>`;
    void card.offsetWidth; // restart the entrance animation
    card.classList.add("enter-step");
    setTimeout(place, 60);
    setTimeout(place, 420); // again once smooth scrolling settles
    card.querySelector('[data-tour="next"]').focus({ preventScroll: true });
  }

  function place() {
    if (!root || index < 0 || root.classList.contains("is-finish")) return;
    const el = target(steps[index]);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 8;
    spot.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
    spot.style.width = `${r.width + pad * 2}px`;
    spot.style.height = `${r.height + pad * 2}px`;

    const cw = card.offsetWidth, ch = card.offsetHeight, gap = 20, vw = innerWidth, vh = innerHeight;
    if (vw < 640) { card.style.transform = ""; card.classList.add("docked"); return; }
    card.classList.remove("docked");
    let x, y;
    if (r.bottom + gap + ch < vh) { y = r.bottom + gap; x = r.left; }               // below
    else if (r.top - gap - ch > 0) { y = r.top - gap - ch; x = r.left; }            // above
    else if (r.right + gap + cw < vw) { x = r.right + gap; y = r.top; }             // right
    else { x = r.left - gap - cw; y = r.top; }                                      // left
    x = Math.max(16, Math.min(x, vw - cw - 16));
    y = Math.max(16, Math.min(y, vh - ch - 16));
    card.style.transform = `translate(${x}px, ${y}px)`;
  }

  function finish() {
    index = steps.length;
    root.classList.add("is-finish");
    card.className = "tour-card welcome finish";
    card.style.transform = "";
    card.innerHTML = `
      <svg class="tour-check" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>
      <h2>You're set</h2>
      <p>Open the tour again any time from Tour in the sidebar.</p>
      <div class="tour-actions"><button class="btn btn-primary btn-lg" data-tour="done">Go to my dashboard</button></div>`;
    card.querySelector("button").focus({ preventScroll: true });
  }

  function close() {
    markSeen();
    if (!root) return;
    const r = root;
    root = null;
    index = -1;
    document.removeEventListener("keydown", onKey);
    removeEventListener("resize", place);
    removeEventListener("scroll", place);
    r.classList.add("out");
    setTimeout(() => r.remove(), 320);
  }

  function start() {
    if (root) return;
    steps = STEPS.filter((s) => visible(target(s)));
    if (!steps.length) return;
    index = -1;
    markSeen();
    welcome();
  }

  document.addEventListener("DOMContentLoaded", () => {
    const onDashboard = !!document.getElementById("agenda");
    document.querySelectorAll("[data-start-tour]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      if (onDashboard) { document.getElementById("sidebar")?.classList.remove("open"); start(); }
      else location.href = `${document.querySelector(".brand")?.getAttribute("href") || "/dashboard"}?tour=1`;
    }));
    if (!onDashboard) return;
    const asked = new URLSearchParams(location.search).has("tour");
    if (asked || !seen()) setTimeout(start, asked ? 300 : 900);
  });

  window.CPTour = { start };
})();
