"""Generate public/portfolio.pdf — a polished "best work" showcase for client/freelance pitches.

Usage: python scripts/portfolio/gen.py   (needs Chrome + pip install pymupdf)
"""
import base64, html, os, subprocess, pathlib

SP = pathlib.Path(__file__).parent
REPO = SP.parent.parent
OUT = REPO / "public"
CHROME = r"C:/Program Files/Google/Chrome/Application/chrome.exe"

def b64img(p):
    return "data:image/png;base64," + base64.b64encode(pathlib.Path(p).read_bytes()).decode()

LOGO = b64img(REPO / "public" / "ouss-logo.png")
POSTER_W = b64img(REPO / "public" / "projects" / "wedey-window-poster.jpg")
POSTER_V = b64img(REPO / "public" / "projects" / "voteer-poster.jpg")
POSTER_O = b64img(REPO / "public" / "projects" / "orkestra-cockpit-poster.jpg")

e = html.escape

CSS = """
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 210mm; }
body { font-family: Inter, "Segoe UI", Arial, Helvetica, sans-serif; color: #161512; background: #ECEBE4; }
a { color: inherit; text-decoration: none; }

/* ── cover ── */
.cover {
  width: 210mm; height: 297mm; background: #161512; color: #ECEBE4;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  page-break-after: always; position: relative; overflow: hidden;
}
.cover::before {
  content: ""; position: absolute; top: -60mm; right: -60mm;
  width: 200mm; height: 200mm; border-radius: 50%;
  background: radial-gradient(circle, rgba(31,191,84,0.12) 0%, transparent 70%);
}
.cover::after {
  content: ""; position: absolute; bottom: -80mm; left: -40mm;
  width: 180mm; height: 180mm; border-radius: 50%;
  background: radial-gradient(circle, rgba(31,191,84,0.08) 0%, transparent 70%);
}
.cover .logo { width: 28mm; height: 28mm; border-radius: 50%; border: 0.6mm solid #1FBF54; position: relative; z-index: 1; }
.cover h1 { font-size: 30pt; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; margin-top: 8mm; position: relative; z-index: 1; }
.cover .tagline { font-size: 12pt; font-weight: 400; color: #1FBF54; margin-top: 3mm; letter-spacing: 1px; position: relative; z-index: 1; }
.cover .intro { max-width: 130mm; text-align: center; font-size: 10pt; line-height: 1.6; color: #A4A293; margin-top: 8mm; position: relative; z-index: 1; }
.cover .contact-row { display: flex; gap: 6mm; margin-top: 10mm; font-size: 8pt; color: #767262; position: relative; z-index: 1; }
.cover .contact-row span::before { content: " "; color: #1FBF54; }
.cover .accent-line { width: 20mm; height: 0.8mm; background: #1FBF54; margin-top: 12mm; position: relative; z-index: 1; }
.cover .bottom-tag { position: absolute; bottom: 12mm; font-size: 7pt; color: #585546; letter-spacing: 3px; text-transform: uppercase; }

/* ── project pages ── */
.proj-page {
  width: 210mm; height: 297mm; background: #ECEBE4; padding: 14mm 16mm 14mm 16mm;
  page-break-after: always; position: relative; display: flex; flex-direction: column;
}
.proj-page .page-num { position: absolute; bottom: 8mm; right: 16mm; font-size: 7pt; color: #A4A293; }
.proj-page .page-tag { position: absolute; top: 8mm; right: 16mm; font-size: 6.5pt; color: #1FBF54; letter-spacing: 3px; text-transform: uppercase; font-weight: 700; }
.proj-hero { width: 100%; height: 90mm; border-radius: 3mm; overflow: hidden; margin-bottom: 6mm; border: 0.4mm solid #E2E0D6; }
.proj-hero img { width: 100%; height: 100%; object-fit: cover; display: block; }
.proj-hero img[alt="Wedey"] { object-position: top; }  /* keeps the headline in the picture whole */
.proj-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2mm; }
.proj-header h2 { font-size: 22pt; font-weight: 800; letter-spacing: 1px; }
.proj-header .year { font-size: 10pt; font-weight: 700; color: #1FBF54; }
.proj-url { font-size: 8pt; color: #59574D; margin-bottom: 4mm; font-family: "JetBrains Mono", monospace; }
.proj-url::before { content: "→ "; color: #1FBF54; }
.proj-chips { display: flex; flex-wrap: wrap; gap: 2mm; margin-bottom: 5mm; }
.proj-chips .chip { border: 0.4mm solid #1FBF54; color: #0C5A2A; padding: 1mm 3.5mm; font-size: 7.5pt; font-weight: 600; border-radius: 1.5mm; background: rgba(31,191,84,0.06); }
.proj-desc { font-size: 10.5pt; line-height: 1.65; color: #161512; margin-bottom: 5mm; text-align: justify; }
.proj-metrics { display: flex; gap: 6mm; margin-bottom: 6mm; }
.proj-metrics .metric { background: #161512; color: #ECEBE4; padding: 4mm 5mm; border-radius: 2mm; flex: 1; }
.proj-metrics .metric .val { font-size: 18pt; font-weight: 800; color: #1FBF54; }
.proj-metrics .metric .lbl { font-size: 7.5pt; color: #A4A293; margin-top: 1mm; text-transform: uppercase; letter-spacing: 1px; }
.proj-role { border-top: 0.4mm solid #E2E0D6; padding-top: 4mm; }
.proj-role h3 { font-size: 9pt; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #59574D; margin-bottom: 3mm; }
.proj-role ul { padding-left: 5mm; }
.proj-role li { font-size: 9.5pt; line-height: 1.55; margin-bottom: 2mm; color: #161512; }
.proj-role li::marker { color: #1FBF54; }

/* ── summary page ── */
.summary-page {
  width: 210mm; height: 297mm; background: #ECEBE4; padding: 14mm 16mm;
  display: flex; flex-direction: column; position: relative;
}
.summary-page .page-tag { position: absolute; top: 8mm; right: 16mm; font-size: 6.5pt; color: #1FBF54; letter-spacing: 3px; text-transform: uppercase; font-weight: 700; }
.sum-head { display: flex; align-items: center; gap: 5mm; margin-bottom: 7mm; }
.sum-head .logo-sm { width: 14mm; height: 14mm; border-radius: 50%; border: 0.4mm solid #1FBF54; }
.sum-head h2 { font-size: 18pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
.sum-section { margin-bottom: 6mm; }
.sum-section h3 { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 2.5px; color: #1FBF54; margin-bottom: 3mm; display: flex; align-items: center; gap: 3mm; }
.sum-section h3::after { content: ""; flex: 1; height: 0.3mm; background: #E2E0D6; }
.skill-grid { display: grid; grid-template-columns: 38mm 1fr; row-gap: 2.5mm; column-gap: 4mm; align-items: baseline; }
.skill-grid .sk { font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #59574D; }
.skill-grid .chips { display: flex; flex-wrap: wrap; gap: 1.5mm; }
.skill-grid .chip { border: 0.35mm solid #D6D4CA; padding: 0.8mm 3mm; font-size: 7.5pt; font-weight: 500; border-radius: 1.5mm; color: #161512; }
.skill-grid .chip.hi { border-color: #1FBF54; background: rgba(31,191,84,0.06); color: #0C5A2A; font-weight: 600; }
.exp-item { margin-bottom: 4mm; break-inside: avoid; }
.exp-item .r1 { display: flex; justify-content: space-between; align-items: baseline; gap: 4mm; }
.exp-item .role { font-weight: 700; font-size: 10pt; }
.exp-item .date { font-size: 8pt; font-weight: 700; color: #1FBF54; white-space: nowrap; }
.exp-item .org { font-size: 8.5pt; color: #59574D; font-style: italic; margin-bottom: 1mm; }
.exp-item ul { padding-left: 4mm; margin: 0; }
.exp-item li { font-size: 8.5pt; line-height: 1.45; margin-bottom: 1mm; }
.exp-item li::marker { color: #1FBF54; }
.edu-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2mm; }
.edu-row .deg { font-weight: 700; font-size: 9.5pt; }
.edu-row .date { font-size: 8pt; font-weight: 700; color: #1FBF54; }
.edu-row + .edu-row { margin-top: 1mm; }
.edu-org { font-size: 8.5pt; color: #59574D; font-style: italic; }
.edu-note { font-size: 8pt; color: #59574D; margin-top: 0.5mm; }
.lang-row { display: flex; gap: 5mm; flex-wrap: wrap; }
.lang-row .lang { font-size: 8.5pt; }
.lang-row .lang b { font-weight: 700; }
.lang-row .lang .lv { color: #59574D; }
.sum-footer { margin-top: auto; border-top: 0.4mm solid #E2E0D6; padding-top: 4mm; display: flex; justify-content: space-between; align-items: center; }
.sum-footer .brand { display: flex; align-items: center; gap: 3mm; }
.sum-footer .brand img { width: 8mm; height: 8mm; border-radius: 50%; }
.sum-footer .brand span { font-size: 9pt; font-weight: 700; }
.sum-footer .cta { font-size: 8pt; color: #59574D; }
.sum-footer .cta b { color: #1FBF54; }
"""

# ──────────────────────── content ────────────────────────
PROJECTS = [
    dict(
        name="Wedey", year="2026", url="wedey.ai", poster=POSTER_W,
        chips=["Next.js 15", "TypeScript", "Supabase", "PostgreSQL", "AI/LLM"],
        desc=("An AI-powered recruitment SaaS that transforms how organizations hire. "
              "Built end to end as a Full-Stack Engineer, Wedey delivers intelligent job management, "
              "skill-based candidate matching, multi-role organization dashboards, and AI-driven screening "
              "that cuts time-to-hire. The platform serves 80+ tenant organizations and is actively growing."),
        metrics=[("80+", "tenant organizations"), ("AI-powered", "candidate screening"), ("Full SaaS", "multi-tenant architecture")],
        role_summary="Full-Stack Engineer — built the entire product from concept to production",
        bullets=[
            "Architected the full-stack application: Next.js 15 frontend with TypeScript, Supabase for auth/database, PostgreSQL for the relational data model.",
            "Designed and implemented the AI-driven candidate screening pipeline using LLM integration, reducing manual resume review by orders of magnitude.",
            "Built the complete multi-role organization dashboard with real-time job management, skill matching algorithms, and interactive onboarding flows.",
        ],
    ),
    dict(
        name="Voteer Platform", year="2024", url="voteer.com", poster=POSTER_V,
        chips=["Java", "Spring Boot", "PostgreSQL", "Hazelcast", "AWS"],
        desc=("A scalable voting backend powering 5 separate frontend applications with real-time "
              "voting capabilities and distributed caching. The platform handles 100+ concurrent users "
              "with low latency, supported by a dedicated staging environment and a cross-region AWS "
              "migration executed from Ireland to Paris."),
        metrics=[("100+", "concurrent users"), ("5", "frontend apps served"), ("Cross-region", "AWS migration")],
        role_summary="Backend Engineer — core platform development and infrastructure",
        bullets=[
            "Developed and optimized the Spring Boot backend serving 5 frontend applications with up to 100 concurrent users; introduced Hazelcast distributed caching to cut response latency.",
            "Led the full AWS migration from the Ireland to the Paris region with zero downtime, and built a dedicated staging environment from scratch.",
            "Designed the backend architecture for the FAST invoicing module including offline-first PWA functionality, and mentored a backend intern on Spring Boot best practices.",
        ],
    ),
    dict(
        name="Orkestra", year="2025", url="orkestra-cockpit.vercel.app", poster=POSTER_O,
        chips=["Next.js", "TypeScript", "Mistral AI", "Odoo", "BrokerStar"],
        desc=("A unified business intelligence cockpit for Swiss insurance brokers, consolidating "
              "data from BrokerStar and Odoo into a single dashboard. AI agents handle automated "
              "renewals, overdue payment follow-ups, and nightly reporting — all while maintaining "
              "strict Swiss data-sovereignty compliance under LPD Article 16."),
        metrics=[("3 min", "data sync interval"), ("AI agents", "automated workflows"), ("LPD Art. 16", "data sovereignty")],
        role_summary="Full Stack Developer — end-to-end product development with AI integration",
        bullets=[
            "Built the unified BI cockpit from scratch: Next.js frontend consolidating BrokerStar and Odoo data into actionable dashboards for insurance brokers.",
            "Implemented AI agents using Mistral for automated renewal processing, overdue payment detection, and nightly report generation — eliminating repetitive manual workflows.",
            "Ensured full Swiss data-sovereignty compliance (LPD Art. 16) across the data pipeline, with every 3-minute sync keeping broker data fresh and accurate.",
        ],
    ),
]

EXPERIENCE = [
    dict(role="Full Stack Engineer · AI & Automation", org="Global Immo Béjaïa · Béjaïa · Hybrid", date="Nov 2026 — Present",
         b=["Sila and EimaraCo platforms on Next.js, PostgreSQL and Redis; AI integration and workflow automation."]),
    dict(role="Full-Stack Engineer", org="Wedey (wedey.ai) · Remote", date="Jan 2026 — Nov 2026",
         b=["Built an AI-powered recruitment SaaS end to end — 80+ tenant organizations."]),
    dict(role="Backend Engineer · Java / Spring Boot", org="Tech-Instinct · Béjaïa", date="Nov 2023 — Jan 2026",
         b=["Voteer platform (5 frontends, 100+ users), AWS cross-region migration, intern mentoring."]),
    dict(role="Full Stack Developer", org="MSolution · Béjaïa", date="Jan 2023 — Nov 2023",
         b=["barreaubejaia.com — official portal for 1,000+ regional lawyers."]),
    dict(role="Data Science Intern", org="University Hospital Center · Béjaïa", date="May — June 2023",
         b=["CNN models on 1,700 MRI images, 93% accuracy, Django decision-support tool."]),
]

SKILLS = [
    ("Backend", ["Java", "Spring Boot", "REST APIs", "PostgreSQL", "Hazelcast", "Docker"], True),
    ("Frontend", ["TypeScript", "React", "Next.js", "React Native", "Tailwind CSS", "Node.js"], True),
    ("AI & Data", ["LLM Integration", "Mistral AI", "TensorFlow", "Supabase", "AWS", "CI/CD"], False),
    ("Also", ["Python", "Django", "Git", "Linux", "PWA", "OOP & Design Patterns"], False),
]


# ──────────────────────── render ────────────────────────
def render_cover():
    return f"""
<div class="cover">
  <img class="logo" src="{LOGO}" alt="Logo">
  <h1>Oussama Benberkane</h1>
  <div class="tagline">Full Stack Engineer · Building AI-powered products end to end</div>
  <div class="intro">
    I design, build and ship production software — from database schema to polished UI.
    My work spans AI-powered SaaS, enterprise backends and data platforms for clients
    in Switzerland, Canada and Algeria. Here are some of the projects I'm most proud of.
  </div>
  <div class="contact-row">
    <span>oussamabenberkane.pro@gmail.com</span>
    <span>oussamabenberkane.com</span>
    <span>linkedin.com/in/oussama-benberkane</span>
  </div>
  <div class="accent-line"></div>
  <div class="bottom-tag">Selected Work · 2024 — 2026</div>
</div>"""


def render_project(p, idx, total):
    metrics_html = "".join(
        f'<div class="metric"><div class="val">{e(v)}</div><div class="lbl">{e(l)}</div></div>'
        for v, l in p["metrics"]
    )
    chips_html = "".join(f'<span class="chip">{e(c)}</span>' for c in p["chips"])
    bullets_html = "".join(f"<li>{e(b)}</li>" for b in p["bullets"])
    return f"""
<div class="proj-page">
  <span class="page-tag">Project {idx:02d} / {total:02d}</span>
  <div class="proj-hero"><img src="{p['poster']}" alt="{e(p['name'])}"></div>
  <div class="proj-header">
    <h2>{e(p['name'])}</h2>
    <span class="year">{e(p['year'])}</span>
  </div>
  <div class="proj-url">{e(p['url'])}</div>
  <div class="proj-chips">{chips_html}</div>
  <div class="proj-desc">{e(p['desc'])}</div>
  <div class="proj-metrics">{metrics_html}</div>
  <div class="proj-role">
    <h3>{e(p['role_summary'])}</h3>
    <ul>{bullets_html}</ul>
  </div>
  <span class="page-num">Oussama Benberkane</span>
</div>"""


def render_summary():
    skills_html = "".join(
        f'<div class="sk">{e(k)}</div><div class="chips">' +
        "".join(f'<span class="chip{" hi" if hi else ""}">{e(x)}</span>' for x in xs) +
        "</div>"
        for k, xs, hi in SKILLS
    )
    exp_html = ""
    for j in EXPERIENCE:
        exp_html += f"""<div class="exp-item">
  <div class="r1"><span class="role">{e(j['role'])}</span><span class="date">{e(j['date'])}</span></div>
  <div class="org">{e(j['org'])}</div>
  <ul>{"".join(f"<li>{e(b)}</li>" for b in j['b'])}</ul>
</div>"""
    return f"""
<div class="summary-page">
  <span class="page-tag">Summary</span>
  <div class="sum-head">
    <img class="logo-sm" src="{LOGO}" alt="">
    <h2>Skills & Experience</h2>
  </div>

  <div class="sum-section">
    <h3>Core Skills</h3>
    <div class="skill-grid">{skills_html}</div>
  </div>

  <div class="sum-section">
    <h3>Experience</h3>
    {exp_html}
  </div>

  <div class="sum-section">
    <h3>Education</h3>
    <div class="edu-row"><span class="deg">Master of Artificial Intelligence</span><span class="date">2021 — 2023</span></div>
    <div class="edu-org">Abderrahmane Mira University, Béjaïa · Grade: 17/20</div>
    <div class="edu-note">Thesis: Deep Learning-based prediction of the surgical approach for petrous tumours</div>
    <div class="edu-row" style="margin-top:3mm"><span class="deg">Bachelor of Computer Science</span><span class="date">2018 — 2021</span></div>
    <div class="edu-org">Abderrahmane Mira University, Béjaïa · Grade: 17/20</div>
  </div>

  <div class="sum-section">
    <h3>Languages</h3>
    <div class="lang-row">
      <div class="lang"><b>English</b> <span class="lv">— fluent</span></div>
      <div class="lang"><b>Arabic</b> <span class="lv">— fluent</span></div>
      <div class="lang"><b>French</b> <span class="lv">— professional</span></div>
      <div class="lang"><b>Kabyle</b> <span class="lv">— native</span></div>
    </div>
  </div>

  <div class="sum-footer">
    <div class="brand">
      <img src="{LOGO}" alt="">
      <span>Oussama Benberkane</span>
    </div>
    <div class="cta">Let's build something together → <b>oussamabenberkane.pro@gmail.com</b></div>
  </div>
</div>"""


def render():
    n = len(PROJECTS)
    parts = ["<!doctype html><html lang='en'><head><meta charset='utf-8'>",
             "<title>Oussama Benberkane — Portfolio</title>",
             "<link rel='preconnect' href='https://fonts.googleapis.com'>",
             "<link href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap' rel='stylesheet'>",
             f"<style>{CSS}</style></head><body>"]
    parts.append(render_cover())
    for i, p in enumerate(PROJECTS, 1):
        parts.append(render_project(p, i, n))
    parts.append(render_summary())
    parts.append("</body></html>")
    return "\n".join(parts)


# ──────────────────────── generate ────────────────────────
import pymupdf

html_content = render()
html_path = SP / "portfolio.html"
pdf_path = OUT / "portfolio.pdf"

html_path.write_text(html_content, encoding="utf-8")
subprocess.run(
    [CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
     f"--print-to-pdf={pdf_path}", html_path.as_uri()],
    check=True, capture_output=True,
)
doc = pymupdf.open(pdf_path)
print(f"portfolio.pdf — pages: {len(doc)}, bytes: {pdf_path.stat().st_size}")
for i, pg in enumerate(doc):
    pg.get_pixmap(dpi=85).save(SP / f"preview-portfolio-{i+1}.png")
    print(f"  preview-portfolio-{i+1}.png")
html_path.unlink()
print("Done.")
