document.addEventListener("DOMContentLoaded", () => {
  const { esc, icons } = window.CP;
  const POINTS = window.POINTS;
  const LETTERS = Object.keys(POINTS).filter((l) => l !== "A+");
  const tbody = document.getElementById("gpa-rows");
  const prevGpa = document.getElementById("prev-gpa");
  const prevCredits = document.getElementById("prev-credits");
  const KEY = "cp_gpa_prev";
  const $ = (id) => document.getElementById(id);

  const normalize = (l) => (l === "A+" ? "A" : l);

  function row(r) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="input" data-k="name" value="${esc(r.name)}" placeholder="Course" aria-label="Course"></td>
      <td><select class="select" data-k="letter" aria-label="Grade">${LETTERS.map((l) => `<option ${l === normalize(r.letter) ? "selected" : ""}>${l}</option>`).join("")}</select></td>
      <td><input class="input" data-k="credits" type="number" min="0" step="0.5" value="${r.credits ?? 3}" aria-label="Credits"></td>
      <td class="r num hide-sm" data-points></td>
      <td class="r"><button class="btn btn-ghost icon-btn" data-remove aria-label="Remove"><i data-lucide="x"></i></button></td>`;
    return tr;
  }

  function load(data) {
    tbody.innerHTML = "";
    (data.length ? data : [{ name: "", letter: "A", credits: 3 }]).forEach((r) => tbody.append(row(r)));
    icons();
    compute();
  }

  const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  function compute() {
    let credits = 0, points = 0;
    tbody.querySelectorAll("tr").forEach((tr) => {
      const c = parseFloat(tr.querySelector('[data-k="credits"]').value) || 0;
      const p = POINTS[tr.querySelector('[data-k="letter"]').value] * c;
      tr.querySelector("[data-points]").textContent = p.toFixed(2);
      credits += c;
      points += p;
    });
    const n = tbody.rows.length;
    $("row-count").textContent = `${n} course${n === 1 ? "" : "s"}`;
    $("term-gpa").textContent = credits ? (points / credits).toFixed(2) : "—";
    $("term-credits").textContent = fmt(credits);
    $("term-points").textContent = points.toFixed(2);

    const pg = parseFloat(prevGpa.value), pc = parseFloat(prevCredits.value);
    if (!isNaN(pg) && pc > 0) {
      const total = pc + credits;
      $("cum-gpa").textContent = ((pg * pc + points) / total).toFixed(2);
      $("cum-credits").textContent = fmt(total);
    } else {
      $("cum-gpa").textContent = "—";
      $("cum-credits").textContent = "—";
    }
    try { localStorage.setItem(KEY, JSON.stringify({ gpa: prevGpa.value, credits: prevCredits.value })); } catch {}
  }

  tbody.addEventListener("input", compute);
  tbody.addEventListener("click", (e) => {
    if (!e.target.closest("[data-remove]")) return;
    e.target.closest("tr").remove();
    compute();
  });
  $("add-row").addEventListener("click", () => {
    tbody.append(row({ name: "", letter: "A", credits: 3 }));
    icons();
    compute();
    tbody.lastElementChild.querySelector("input").focus();
  });
  $("reset").addEventListener("click", () => load(window.GPA_ROWS));
  [prevGpa, prevCredits].forEach((el) => el.addEventListener("input", compute));

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    prevGpa.value = saved.gpa || "";
    prevCredits.value = saved.credits || "";
  } catch {}
  load(window.GPA_ROWS);
});
