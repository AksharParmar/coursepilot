"""Build the static demo in docs/ for GitHub Pages.

Renders every page of a fresh demo account with Flask's test client, rewrites links
to relative .html files and adds static-demo.js, which stands in for the API in the
browser. Run from the repo root:  python scripts/build_demo.py
"""

import json
import os
import re
import shutil
import sys
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "static-demo"
os.environ["GOOGLE_API_KEY"] = ""

from app import app  # noqa: E402
from models import User  # noqa: E402

OUT = os.path.join(ROOT, "docs")
REPO = "https://github.com/AksharParmar/coursepilot-main"
ROUTES = {"/dashboard": "index.html", "/demo": "index.html", "/": "index.html", "/tasks": "tasks.html",
          "/calendar": "calendar.html", "/courses": "courses.html", "/gpa": "gpa.html",
          "/profile": "profile.html", "/login": "login.html", "/signup": "signup.html",
          "/welcome": "welcome.html"}


def rewrite(html, seed):
    html = re.sub(r'(href|src)="/static/', r'\1="static/', html)
    html = re.sub(r'href="/courses/(\d+)"', r'href="course-\1.html"', html)
    html = re.sub(r'href="/welcome\?step=(\d)[^"]*"', lambda m: f'href="welcome{"" if m[1] == "1" else "-" + m[1]}.html"', html)
    for route, page in sorted(ROUTES.items(), key=lambda kv: -len(kv[0])):
        html = html.replace(f'href="{route}"', f'href="{page}"')
    html = html.replace("</head>", f"<script>window.DEMO_SEED = {json.dumps(seed)};</script>\n"
                                   '<script src="static/js/static-demo.js"></script>\n</head>', 1)
    html = re.sub(r'<div class="demo-bar" id="demo-bar">.*?</div>',
                  '<div class="demo-bar" id="demo-bar"><span>Static demo with sample data'
                  '<span class="hide-sm">. Tasks save in your browser, the assistant needs the full app</span></span>'
                  f'<a href="{REPO}">Get CoursePilot on GitHub</a></div>', html, flags=re.S)
    return html


def main():
    if os.path.exists(OUT):
        for name in os.listdir(OUT):
            if name != "screenshots":
                path = os.path.join(OUT, name)
                shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    os.makedirs(OUT, exist_ok=True)
    shutil.copytree(os.path.join(ROOT, "static"), os.path.join(OUT, "static"))

    with app.app_context():
        guest = app.test_client()
        pages = {"login.html": guest.get("/login"), "signup.html": guest.get("/signup")}

        client = app.test_client()
        client.get("/demo")
        user = User.query.filter_by(is_demo=True).one()
        seed = {"built": date.today().isoformat(),
                "tasks": [t.to_dict() for t in user.tasks],
                "gpa": user.term_gpa(),
                "courses": [{"id": c.id, "code": c.code, "name": c.name, "credits": c.credits,
                             "target": c.target, "percent": c.percent, "letter": c.letter,
                             "needed": c.needed_for_target(), "weight_used": c.weight_used}
                            for c in user.courses]}
        for route, page in ROUTES.items():
            if page not in pages and route not in ("/demo", "/", "/login", "/signup"):
                pages[page] = client.get(route)
        pages["welcome-2.html"] = client.get("/welcome?step=2")
        pages["welcome-3.html"] = client.get("/welcome?step=3")
        for c in user.courses:
            pages[f"course-{c.id}.html"] = client.get(f"/courses/{c.id}")

    for page, res in pages.items():
        assert res.status_code == 200, (page, res.status_code)
        with open(os.path.join(OUT, page), "w") as f:
            f.write(rewrite(res.get_data(as_text=True), seed))
    open(os.path.join(OUT, ".nojekyll"), "w").close()
    print(f"Wrote {len(pages)} pages to {os.path.relpath(OUT, ROOT)}/")


if __name__ == "__main__":
    main()
