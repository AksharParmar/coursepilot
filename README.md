<h1 align="center">
  <img src="static/img/logo.png" width="360" alt="CoursePilot">
</h1>

<p align="center">
  A term planner for university students that keeps grades, deadlines and GPA in one place.<br>
  Flask · SQLite · vanilla JS
</p>

<p align="center">
  <a href="https://coursepilot-main.vercel.app"><b>Open the live demo</b></a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-grades-are-calculated">Grade math</a>
</p>

<p align="center">
  <a href="https://coursepilot-main.vercel.app"><img src="docs/screenshots/demo.gif" alt="CoursePilot in use: the guided tour, the dashboard, ticking off a task, asking the assistant what's due and which course needs attention, a course gradebook, the calendar in month and week view, and a GPA what-if" width="100%"></a>
</p>

<p align="center"><b><a href="https://coursepilot-main.vercel.app">Try the live demo</a></b>. It opens straight into the app with a sample term, no sign-in needed</p>

## Try it

- **Live demo, no account:** [coursepilot-main.vercel.app](https://coursepilot-main.vercel.app) is a static build of the app with a sample term (mirrored on [GitHub Pages](https://aksharparmar.github.io/coursepilot/)). Tasks can be added, edited, completed and deleted, and they're saved in your browser. The assistant answers questions about the sample term. Saving courses and grades needs the Flask server.
- **Full app:** run it locally (about a minute, see below) and open `/demo`. Every visitor to `/demo` gets their own private copy of the sample term with everything working.

## At a glance

| Area | What you can do |
|---|---|
| [Dashboard](#dashboard) | See GPA, open, due-this-week and overdue counts, grades against targets, a day-by-day agenda and a month calendar |
| [Courses and gradebook](#courses-and-gradebook) | Add courses with credits and a target, enter weighted or points-based scores, see the score you need on the rest of the term |
| [GPA calculator](#gpa-calculator) | Start from your current letters, try what-if grades, add earlier terms for a cumulative GPA |
| [Tasks](#tasks) | Due dates, priorities, course tags and notes, with filters, sorting and in-place editing |
| [Calendar](#calendar) | Month and week views, add a task by clicking a day |
| [Assistant](#assistant) | Ask what's due, what to focus on, for a study plan or your GPA, answered from your own data |
| [Guided tour](#guided-tour) | An animated walkthrough of the dashboard on the first visit, replayable from the sidebar |
| [Accounts](#onboarding-demo-and-accounts) | Three-step setup, a one-click demo, profile with photo, password changes, works on phones |

## Features

### Dashboard
![Dashboard](docs/screenshots/dashboard.png)

The home screen for the term, laid out like a paper planner:

- **Term header:** the term name and today's date, with four figures beside them: estimated GPA, open tasks, due this week, and overdue (red when anything is late). The figures update as you tick tasks off
- **Grades:** every course's current grade as a bar against the target you set, with the letter grade and how far off target it is. Courses at or above target turn teal. Click one for its gradebook
- **Coming up:** an agenda of the next two weeks grouped by day, each day with a date block, and overdue work pinned at the top. Complete, edit or delete tasks in place, or add one with the quick-add row
- **Month calendar:** a dot on each day with something due. Click a day to see its tasks or add one
- **Getting-started checklist** for new accounts: set your term, add a course, enter a grade, add a task. It disappears once it's done or dismissed

### Courses and gradebook
| Courses | Course detail |
|---|---|
| ![Courses](docs/screenshots/courses.png) | ![Course detail](docs/screenshots/course-detail.png) |

- Add courses with a code, name, credits, instructor and **target grade**
- Enter graded items (score, points possible, category and an optional **weight** from the syllabus)
- The current grade updates as you add items. It's **weighted** when every item has a weight, otherwise it's **total points**
- **What you need:** for weighted courses CoursePilot tells you the average you need on the rest of the term to finish at your target, for example *"To finish at 93%, average 96.9% on the remaining 55% of the grade"*. It also says when the target is already locked in or out of reach
- Each course page lists its linked tasks. Edit or delete a course from the same page

### GPA calculator
![GPA calculator](docs/screenshots/gpa.png)

- Starts from the letter grade you currently have in each course, with its credits
- Change any grade or credit value to run **what-if** scenarios. *Reset to my courses* brings back the real numbers
- Add your GPA and credits from earlier terms to get a **cumulative GPA**. Those two numbers are remembered in your browser
- Uses the 4.0 scale with thirds (A- 3.67, B+ 3.33 and so on), shown next to the result

### Tasks
| Task list | Task editor |
|---|---|
| ![Tasks](docs/screenshots/tasks.png) | ![Task editor](docs/screenshots/task-editor.png) |

- Tasks have a title, due date, **priority** (high, medium, low), an optional course and notes
- Filters: **Open, Next 7 days, Overdue, Done, All**, each with a live count, plus a course filter
- Sort by due date, priority or course
- Complete, edit or delete from the list without reloading. Due dates read as *Today, Tomorrow, Friday, Dec 29*, and they turn amber when close and red when overdue

### Calendar
![Calendar](docs/screenshots/calendar.png)

- **Month** and **week** views with previous, next and today controls
- Every task with a due date, colored by priority and tagged with its course. Completed tasks are struck through
- Click an empty day to add a task already dated for it. Click a task to edit it

### Assistant
![Assistant](docs/screenshots/assistant.png)

- A side panel available on every page. Open it with the **/** key or the *Ask the assistant* button
- Answers from the student's own courses, grades, graded items and tasks: *"What's due this week?"*, *"Which course needs the most attention?"*, *"Make me a study plan for tomorrow"*, *"What's my GPA?"* or *"How am I doing in MATH 122?"*
- **Demo mode** (the default) answers those questions with built-in logic in [`demo_assistant.py`](demo_assistant.py), with no API or key. The static demo runs the same logic in the browser
- **Gemini mode** is optional: set `GOOGLE_API_KEY` and each question goes to Google Gemini (`gemini-2.5-flash`) through the `google-genai` SDK, with the student's data as context and the conversation history. If Gemini fails, the assistant falls back to demo mode

### Guided tour
| Welcome | A step |
|---|---|
| ![Tour welcome](docs/screenshots/tour-welcome.png) | ![Tour step](docs/screenshots/tour-step.png) |

- Opens on the first visit to the dashboard, in the live demo and in the full app
- A welcome card springs in with a small animated preview of grade bars filling to their targets
- A spotlight glides from the term figures to grades, the agenda, the calendar, the assistant and the sidebar, and the step card follows it. The text slides in from the direction you're moving, and the step dots stretch to show where you are
- Ends with a checkmark that draws itself. Use the arrow keys to move between steps and Esc to close. Replay it any time from **Tour** in the sidebar
- With reduced motion turned on in the system settings, the movement is switched off
- Lives in [`static/js/tour.js`](static/js/tour.js)

### Onboarding, demo and accounts
| Sign in | Onboarding |
|---|---|
| ![Sign in](docs/screenshots/login.png) | ![Onboarding](docs/screenshots/onboarding.png) |

- **Three-step setup** after sign-up: about you (school, major, term, with the current Drexel quarter suggested), your courses, and what's due. Every step can be skipped, and there's an option to fill the account with a sample term instead
- **One-click demo** from the sign-in page. Demo accounts are isolated per visitor and cleaned up after 24 hours
- Accounts with hashed passwords, *keep me signed in for 30 days*, a profile (name, school, major, term, photo upload) and password changes

### Works on phones
<img src="docs/screenshots/mobile.png" width="320" alt="CoursePilot on a phone">

The sidebar folds into a menu, stat cards stack two by two, and the calendar switches to dots.

## How grades are calculated

The grade math lives in [`grading.py`](grading.py), separate from Flask so it can be tested on its own.

| Percent | Letter | Points | | Percent | Letter | Points |
|---|---|---|---|---|---|---|
| 97+ | A+ | 4.00 | | 77+ | C+ | 2.33 |
| 93+ | A | 4.00 | | 73+ | C | 2.00 |
| 90+ | A- | 3.67 | | 70+ | C- | 1.67 |
| 87+ | B+ | 3.33 | | 67+ | D+ | 1.33 |
| 83+ | B | 3.00 | | 60+ | D | 1.00 |
| 80+ | B- | 2.67 | | below 60 | F | 0.00 |

- **Weighted course** (every item has a weight): `Σ(weight × score / max) / Σ weight`
- **Points course** (any item without a weight): `Σ score / Σ max`
- **Needed on the rest:** `(target − Σ(weight × score / max)) / (100 − Σ weight)`
- **GPA:** `Σ(points × credits) / Σ credits`, using each course's current letter

## Run it locally

You need Python 3.10 or newer.

```bash
git clone https://github.com/AksharParmar/coursepilot.git
cd coursepilot
python3 -m venv venv
source venv/bin/activate            # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                # optional settings
flask --app app run
```

Open <http://localhost:5000>. From there you can:

- click **Explore the demo** for a pre-filled account, or
- create an account and go through setup, or
- create a fixed demo login with `flask --app app seed-demo`, which gives you `demo@coursepilot.app` / `coursepilot`

### Configuration

| Variable | What it does | Default |
|---|---|---|
| `GOOGLE_API_KEY` | Optional. Switches the assistant from demo mode to Gemini | demo mode |
| `GEMINI_MODEL` | Gemini model for the assistant | `gemini-2.5-flash` |
| `SECRET_KEY` | Signs session cookies. Set it so sign-ins survive restarts | random per run |
| `DATABASE_URL` | Any SQLAlchemy URL | `sqlite:///coursepilot.db` in `instance/` |

### Tests

```bash
pip install -r requirements-dev.txt
pytest
```

The tests cover the grade and GPA math, sign-up and onboarding, CSRF protection, task CRUD scoped to each user, the gradebook flow, the demo, the demo-mode assistant, and that every page renders.

## The static demo and hosting

`python scripts/build_demo.py` renders every page of a demo account into `docs/` as plain HTML. [`static/js/static-demo.js`](static/js/static-demo.js) stands in for the server in the browser: it stores tasks in `localStorage`, shifts the sample dates so the term always sits around today, answers assistant questions with the demo-mode logic, and explains anything that needs the server instead of failing.

- **Vercel:** [`vercel.json`](vercel.json) and [`.vercelignore`](.vercelignore) deploy only `docs/` as a static site, so there's no Python build. Run `vercel deploy --prod` or import the repo in the Vercel dashboard
- **GitHub Pages** serves the same `docs/` folder from the `main` branch
- **From another site**, link to the demo or redirect a path to it. In a Next.js site:
  ```js
  // next.config.mjs
  async redirects() {
    return [{ source: "/coursepilot", destination: "https://coursepilot-main.vercel.app", permanent: false }];
  }
  ```

Rebuild and commit `docs/` after changing templates or styles. The full Flask app needs a host with a persistent database: set `DATABASE_URL` to a hosted Postgres and add a Postgres driver to `requirements.txt`.

## Project structure

```
app.py               routes, auth, CSRF, JSON API, onboarding, demo, CLI
models.py            User, Course, Assessment, Task (SQLAlchemy)
grading.py           letter scale, course percent, needed-on-remaining, GPA
assistant.py         optional Gemini client and the student context it sends
demo_assistant.py    demo-mode answers built from the student's data
sample_data.py       the sample term, dated relative to today
templates/           Jinja templates: layout, pages, macros, modals
static/css/app.css   the whole design system
static/js/           app.js (shared), dashboard, tasks, calendar, gpa, tour, static-demo
scripts/build_demo.py  builds the static demo into docs/
tests/               pytest suite
```

### JSON API

All write requests need the `X-CSRF-Token` header (the token is in a `<meta name="csrf-token">` tag), and every route only sees the signed-in user's data.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/tasks` | List your tasks |
| `POST` | `/api/tasks` | Create a task: `title`, `due_date`, `priority`, `course_id`, `notes` |
| `PATCH` | `/api/tasks/<id>` | Update any of those fields or `is_done` |
| `DELETE` | `/api/tasks/<id>` | Delete a task |
| `POST` | `/api/chat` | Ask the assistant: `message`, optional `history`. Returns `reply` and `mode` (`demo` or `gemini`) |

Courses, graded items and the profile use plain HTML forms with redirects, so they work without JavaScript.

## Design

The interface was rebuilt from a set of separate pages, each with its own styles and emoji icons, into one design system:

- graphite neutrals with the CoursePilot teal as the only accent
- [Geist](https://vercel.com/font) for the interface and Geist Mono for course codes and meta
- [Lucide](https://lucide.dev) line icons at one size and stroke
- a 4px spacing grid and one easing curve
- a letter-grade badge used wherever a grade appears

The original CoursePilot wordmark is kept as the logo ([`static/img/logo.png`](static/img/logo.png)), and its teal *C* is the app icon.

<details>
<summary>Before the redesign</summary>

![The original dashboard](docs/screenshots/before-dashboard.png)

</details>

## Credits

CoursePilot started as a Drexel University class project and was rebuilt as a full app. Built by [Akshar Parmar](https://github.com/AksharParmar).
