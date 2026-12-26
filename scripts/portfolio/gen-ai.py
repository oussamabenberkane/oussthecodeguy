"""Generate public/portfolio-ai.pdf — an AI-focused "best work" showcase.

Usage: python scripts/portfolio/gen-ai.py   (needs Chrome + pip install pymupdf)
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
  width: 210mm; height: 297mm; background: #090A06; color: #E8E6DB;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  page-break-after: always; position: relative; overflow: hidden;
}
.cover::before {
  content: ""; position: absolute; top: -40mm; right: -40mm;
  width: 180mm; height: 180mm; border-radius: 50%;
  background: radial-gradient(circle, rgba(31,191,84,0.18) 0%, transparent 65%);
}
.cover::after {
  content: ""; position: absolute; bottom: -60mm; left: -30mm;
  width: 160mm; height: 160mm; border-radius: 50%;
  background: radial-gradient(circle, rgba(65,203,109,0.10) 0%, transparent 65%);
}
.cover .grid-bg {
  position: absolute; inset: 0; opacity: 0.04;
  background-image:
    linear-gradient(rgba(31,191,84,0.5) 1px, transparent 1px),
    linear-gradient(90deg, rgba(31,191,84,0.5) 1px, transparent 1px);
  background-size: 12mm 12mm;
}
.cover .logo { width: 26mm; height: 26mm; border-radius: 50%; border: 0.5mm solid #1FBF54; position: relative; z-index: 1; box-shadow: 0 0 20mm rgba(31,191,84,0.25); }
.cover h1 { font-size: 30pt; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; margin-top: 7mm; position: relative; z-index: 1; }
.cover .tagline { font-size: 12pt; font-weight: 500; color: #1FBF54; margin-top: 3mm; letter-spacing: 1.5px; position: relative; z-index: 1; }
.cover .intro { max-width: 125mm; text-align: center; font-size: 9.5pt; line-height: 1.65; color: #A4A293; margin-top: 8mm; position: relative; z-index: 1; }
.cover .pill-row { display: flex; gap: 3mm; margin-top: 8mm; position: relative; z-index: 1; }
.cover .pill { border: 0.4mm solid #1FBF54; color: #1FBF54; padding: 1.5mm 4mm; font-size: 7.5pt; font-weight: 600; border-radius: 2mm; letter-spacing: 0.5px; }
.cover .contact-row { display: flex; gap: 5mm; margin-top: 8mm; font-size: 7.5pt; color: #767262; position: relative; z-index: 1; }
.cover .contact-row span::before { content: "▪ "; color: #1FBF54; font-size: 6pt; }
.cover .bottom-tag { position: absolute; bottom: 12mm; font-size: 6.5pt; color: #585546; letter-spacing: 3px; text-transform: uppercase; }
.cover .accent-line { width: 16mm; height: 0.6mm; background: #1FBF54; margin-top: 10mm; position: relative; z-index: 1; }

/* ── project pages ── */
.proj-page {
  width: 210mm; height: 297mm; background: #ECEBE4; padding: 14mm 16mm 14mm 16mm;
  page-break-after: always; position: relative; display: flex; flex-direction: column;
}
.proj-page .page-num { position: absolute; bottom: 8mm; right: 16mm; font-size: 7pt; color: #A4A293; }
.proj-page .page-tag { position: absolute; top: 8mm; right: 16mm; font-size: 6.5pt; color: #1FBF54; letter-spacing: 3px; text-transform: uppercase; font-weight: 700; }
.proj-hero { width: 100%; height: 82mm; border-radius: 3mm; overflow: hidden; margin-bottom: 5mm; border: 0.4mm solid #E2E0D6; }
.proj-hero img { width: 100%; height: 100%; object-fit: cover; display: block; }
.proj-hero img[alt="Wedey"] { object-position: top; }  /* keeps the headline in the picture whole */
.proj-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2mm; }
.proj-header h2 { font-size: 22pt; font-weight: 800; letter-spacing: 1px; }
.proj-header .year { font-size: 10pt; font-weight: 700; color: #1FBF54; }
.proj-url { font-size: 8pt; color: #59574D; margin-bottom: 3mm; font-family: "JetBrains Mono", monospace; }
.proj-url::before { content: "→ "; color: #1FBF54; }
.proj-chips { display: flex; flex-wrap: wrap; gap: 2mm; margin-bottom: 4mm; }
.proj-chips .chip { border: 0.4mm solid #1FBF54; color: #0C5A2A; padding: 1mm 3.5mm; font-size: 7.5pt; font-weight: 600; border-radius: 1.5mm; background: rgba(31,191,84,0.06); }
.proj-ai-badge { display: inline-flex; align-items: center; gap: 1.5mm; background: #161512; color: #1FBF54; padding: 1.5mm 4mm; border-radius: 1.5mm; font-size: 7.5pt; font-weight: 700; margin-bottom: 4mm; letter-spacing: 0.5px; }
.proj-ai-badge::before { content: "◆"; font-size: 6pt; }
.proj-desc { font-size: 10pt; line-height: 1.6; color: #161512; margin-bottom: 4mm; text-align: justify; }
.proj-metrics { display: flex; gap: 5mm; margin-bottom: 5mm; }
.proj-metrics .metric { background: #161512; color: #ECEBE4; padding: 3.5mm 4.5mm; border-radius: 2mm; flex: 1; }
.proj-metrics .metric .val { font-size: 16pt; font-weight: 800; color: #1FBF54; }
.proj-metrics .metric .lbl { font-size: 7pt; color: #A4A293; margin-top: 1mm; text-transform: uppercase; letter-spacing: 1px; }
.proj-role { border-top: 0.4mm solid #E2E0D6; padding-top: 4mm; }
.proj-role h3 { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #59574D; margin-bottom: 3mm; }
.proj-role ul { padding-left: 5mm; }
.proj-role li { font-size: 9pt; line-height: 1.5; margin-bottom: 2mm; color: #161512; }
.proj-role li::marker { color: #1FBF54; }

/* ── ai expertise page ── */
.expertise-page {
  width: 210mm; height: 297mm; background: #090A06; color: #E8E6DB;
  padding: 16mm 18mm; page-break-after: always;
  position: relative; display: flex; flex-direction: column;
}
.expertise-page::before {
  content: ""; position: absolute; inset: 0; opacity: 0.03;
  background-image:
    linear-gradient(rgba(31,191,84,0.5) 1px, transparent 1px),
    linear-gradient(90deg, rgba(31,191,84,0.5) 1px, transparent 1px);
  background-size: 12mm 12mm;
}
.expertise-page .page-tag { position: absolute; top: 8mm; right: 18mm; font-size: 6.5pt; color: #1FBF54; letter-spacing: 3px; text-transform: uppercase; font-weight: 700; }
.exp-head { display: flex; align-items: center; gap: 5mm; margin-bottom: 8mm; position: relative; z-index: 1; }
.exp-head .logo-sm { width: 12mm; height: 12mm; border-radius: 50%; border: 0.4mm solid #1FBF54; }
.exp-head h2 { font-size: 18pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
.exp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; position: relative; z-index: 1; margin-bottom: 6mm; }
.exp-card { border: 0.4mm solid #262719; border-radius: 3mm; padding: 5mm; background: rgba(19,20,13,0.6); }
.exp-card .icon { font-size: 14pt; margin-bottom: 2mm; color: #1FBF54; }
.exp-card h4 { font-size: 9pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #1FBF54; margin-bottom: 2mm; }
.exp-card p { font-size: 8.5pt; line-height: 1.5; color: #CDCBBE; }
.exp-card .tags { display: flex; flex-wrap: wrap; gap: 1.5mm; margin-top: 2.5mm; }
.exp-card .tags span { border: 0.3mm solid #3A3B27; color: #A4A293; padding: 0.6mm 2.5mm; font-size: 6.5pt; border-radius: 1mm; }
.exp-section { position: relative; z-index: 1; margin-bottom: 5mm; }
.exp-section h3 { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 2.5px; color: #1FBF54; margin-bottom: 3mm; display: flex; align-items: center; gap: 3mm; }
.exp-section h3::after { content: ""; flex: 1; height: 0.3mm; background: #262719; }
.exp-skill-row { display: grid; grid-template-columns: 32mm 1fr; row-gap: 2mm; column-gap: 3mm; align-items: baseline; }
.exp-skill-row .sk { font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #767262; }
.exp-skill-row .chips { display: flex; flex-wrap: wrap; gap: 1.5mm; }
.exp-skill-row .chip { border: 0.35mm solid #3A3B27; padding: 0.8mm 3mm; font-size: 7pt; font-weight: 500; border-radius: 1.5mm; color: #CDCBBE; }
.exp-skill-row .chip.hi { border-color: #1FBF54; background: rgba(31,191,84,0.08); color: #1FBF54; font-weight: 600; }
.exp-edu { position: relative; z-index: 1; }
.exp-edu .edu-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 1.5mm; }
.exp-edu .deg { font-weight: 700; font-size: 9.5pt; color: #E8E6DB; }
.exp-edu .date { font-size: 8pt; font-weight: 700; color: #1FBF54; }
.exp-edu .edu-org { font-size: 8.5pt; color: #767262; font-style: italic; margin-bottom: 2mm; }
.exp-edu .edu-note { font-size: 8pt; color: #A4A293; margin-bottom: 3mm; padding-left: 3mm; border-left: 0.4mm solid #1FBF54; }
.exp-footer { margin-top: auto; border-top: 0.3mm solid #262719; padding-top: 4mm; display: flex; justify-content: space-between; align-items: center; position: relative; z-index: 1; }
.exp-footer .brand { display: flex; align-items: center; gap: 3mm; }
.exp-footer .brand img { width: 7mm; height: 7mm; border-radius: 50%; }
.exp-footer .brand span { font-size: 8.5pt; font-weight: 700; color: #E8E6DB; }
.exp-footer .cta { font-size: 7.5pt; color: #767262; }
.exp-footer .cta b { color: #1FBF54; }

/* ── summary page ── */
.summary-page {
  width: 210mm; height: 297mm; background: #ECEBE4; padding: 14mm 16mm;
  display: flex; flex-direction: column; position: relative;
}
.summary-page .page-tag { position: absolute; top: 8mm; right: 16mm; font-size: 6.5pt; color: #1FBF54; letter-spacing: 3px; text-transform: uppercase; font-weight: 700; }
.sum-head { display: flex; align-items: center; gap: 5mm; margin-bottom: 6mm; }
.sum-head .logo-sm { width: 13mm; height: 13mm; border-radius: 50%; border: 0.4mm solid #1FBF54; }
.sum-head h2 { font-size: 17pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
.sum-section { margin-bottom: 5mm; }
.sum-section h3 { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: 2.5px; color: #1FBF54; margin-bottom: 3mm; display: flex; align-items: center; gap: 3mm; }
.sum-section h3::after { content: ""; flex: 1; height: 0.3mm; background: #E2E0D6; }
.skill-grid { display: grid; grid-template-columns: 35mm 1fr; row-gap: 2mm; column-gap: 3mm; align-items: baseline; }
.skill-grid .sk { font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #59574D; }
.skill-grid .chips { display: flex; flex-wrap: wrap; gap: 1.5mm; }
.skill-grid .chip { border: 0.35mm solid #D6D4CA; padding: 0.8mm 3mm; font-size: 7pt; font-weight: 500; border-radius: 1.5mm; color: #161512; }
.skill-grid .chip.hi { border-color: #1FBF54; background: rgba(31,191,84,0.06); color: #0C5A2A; font-weight: 600; }
.exp-item { margin-bottom: 3.5mm; break-inside: avoid; }
.exp-item .r1 { display: flex; justify-content: space-between; align-items: baseline; gap: 4mm; }
.exp-item .role { font-weight: 700; font-size: 9.5pt; }
.exp-item .date { font-size: 7.5pt; font-weight: 700; color: #1FBF54; white-space: nowrap; }
.exp-item .org { font-size: 8pt; color: #59574D; font-style: italic; margin-bottom: 1mm; }
.exp-item ul { padding-left: 4mm; margin: 0; }
.exp-item li { font-size: 8pt; line-height: 1.4; margin-bottom: 0.8mm; }
.exp-item li::marker { color: #1FBF54; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }
.sum-footer { margin-top: auto; border-top: 0.4mm solid #E2E0D6; padding-top: 4mm; display: flex; justify-content: space-between; align-items: center; }
.sum-footer .brand { display: flex; align-items: center; gap: 3mm; }
.sum-footer .brand img { width: 7mm; height: 7mm; border-radius: 50%; }
.sum-footer .brand span { font-size: 8.5pt; font-weight: 700; }
.sum-footer .cta { font-size: 7.5pt; color: #59574D; }
.sum-footer .cta b { color: #1FBF54; }
"""

# ──────────────────────── content ────────────────────────
PROJECTS = [
    dict(
        name="Wedey", year="2026", url="wedey.ai", poster=POSTER_W,
        ai_badge="AI-Powered Recruitment SaaS",
        chips=["LLM Integration", "Next.js 15", "TypeScript", "Supabase", "PostgreSQL"],
        desc=("An AI-powered recruitment platform that reimagines how organizations discover and evaluate talent. "
              "Built end to end as a Full-Stack Engineer, Wedey uses large language models to automate candidate screening, "
              "extract skills from resumes, and rank applicants against job requirements — replacing hours of manual review "
              "with intelligent, context-aware evaluation. The platform serves 80+ tenant organizations with multi-role "
              "dashboards, real-time job management, and an AI-driven onboarding funnel."),
        metrics=[("80+", "tenant organizations"), ("LLM-powered", "candidate screening"), ("End-to-end", "AI pipeline")],
        role_summary="Full-Stack Engineer — AI pipeline & full product",
        bullets=[
            "Designed and implemented the AI screening pipeline: LLM-powered resume parsing, skill extraction, and context-aware candidate-job matching that replaces manual shortlisting.",
            "Built the complete multi-role organization dashboard with real-time job management, skill matching algorithms, and interactive onboarding flows — all backed by Supabase and PostgreSQL.",
            "Architected the full-stack application from concept to production: Next.js 15 frontend, TypeScript throughout, relational data model optimized for AI-driven queries and tenant isolation.",
        ],
    ),
    dict(
        name="Orkestra", year="2025", url="orkestra-cockpit.vercel.app", poster=POSTER_O,
        ai_badge="AI Agents for Insurance",
        chips=["Mistral AI", "AI Agents", "Next.js", "TypeScript", "Odoo", "BrokerStar"],
        desc=("A unified business intelligence cockpit for Swiss insurance brokers that deploys autonomous AI agents "
              "to handle repetitive operational tasks. Built on Mistral's language models, the system automatically processes "
              "policy renewals, detects overdue payments, and generates nightly reports — all while maintaining strict "
              "Swiss data-sovereignty compliance under LPD Article 16. The AI agents run on a continuous cycle, "
              "keeping broker data fresh with a 3-minute sync interval."),
        metrics=[("AI agents", "autonomous workflows"), ("3 min", "data sync cycle"), ("LPD Art. 16", "data sovereignty")],
        role_summary="Full Stack Developer — AI agent architecture",
        bullets=[
            "Implemented autonomous AI agents using Mistral LLMs for automated renewal processing, overdue payment detection, and nightly report generation — eliminating hours of repetitive manual work.",
            "Designed the agent orchestration layer: prompt engineering, tool-use patterns, and guardrails to ensure reliable, deterministic behavior in a regulated financial environment.",
            "Built the unified BI dashboard (Next.js) consolidating BrokerStar and Odoo data, with Swiss data-sovereignty compliance enforced at the pipeline level (LPD Art. 16).",
        ],
    ),
    dict(
        name="Medical Imaging AI", year="2023", url="Research Project", poster=None,
        ai_badge="Deep Learning · Computer Vision",
        chips=["TensorFlow", "CNN", "Python", "Django", "Medical Imaging"],
        desc=("Research project applying deep learning to neurosurgical decision support. Trained convolutional neural "
              "networks on 1,700 MRI images with data augmentation to predict the optimal surgical approach for petrous "
              "tumours. The trained model was deployed as a Django-based decision-support tool used by medical students "
              "at the University Hospital Center — achieving 93% classification accuracy on the validation set."),
        metrics=[("93%", "classification accuracy"), ("1,700", "MRI images trained"), ("Deployed", "Django web tool")],
        role_summary="Data Science Intern — model training & deployment",
        bullets=[
            "Preprocessed and augmented a dataset of 1,700 MRI images, trained CNN architectures in TensorFlow, and achieved 93% accuracy for surgical approach classification.",
            "Engineered the data pipeline: image normalization, augmentation (rotation, flip, zoom), and train/val/test splitting with stratification to handle class imbalance.",
            "Deployed the trained model as a Django decision-support web application for medical students, translating research into a usable clinical tool.",
        ],
    ),
]

AI_CARDS = [
    dict(icon="◆", title="LLM Integration",
         desc="Production deployment of large language models for document parsing, candidate evaluation, and automated decision-making. Prompt engineering, tool-use patterns, and guardrails for reliable outputs.",
         tags=["Mistral", "OpenAI-compatible APIs", "Prompt Engineering", "RAG"]),
    dict(icon="◆", title="Computer Vision",
         desc="CNN-based image classification for medical imaging. Data augmentation, transfer learning, and model deployment as interactive web applications for clinical decision support.",
         tags=["TensorFlow", "CNNs", "Image Augmentation", "Model Serving"]),
    dict(icon="◆", title="AI Agent Design",
         desc="Autonomous agents that handle multi-step workflows: policy renewals, payment detection, and report generation. Designed for reliability in regulated environments.",
         tags=["Agent Orchestration", "Tool Use", "Guardrails", "Scheduling"]),
    dict(icon="◆", title="Data Engineering",
         desc="End-to-end data pipelines: extraction, transformation, and loading across multiple source systems. Real-time sync, tenant isolation, and compliance-aware architecture.",
         tags=["PostgreSQL", "Supabase", "ETL", "Data Sovereignty"]),
]

AI_SKILLS = [
    ("AI / ML", ["LLM Integration", "Mistral AI", "TensorFlow", "CNNs", "Prompt Engineering", "Model Deployment"], True),
    ("Languages", ["Python", "TypeScript", "Java", "SQL"], True),
    ("Frameworks", ["Next.js", "React", "Django", "Spring Boot", "Node.js"], False),
    ("Infrastructure", ["PostgreSQL", "Supabase", "AWS", "Docker", "CI/CD", "Git"], False),
]

EXPERIENCE_AI = [
    dict(role="Full Stack Engineer · AI & Automation", org="Global Immo Béjaïa · Béjaïa · Hybrid", date="Nov 2026 — Present",
         b=["AI integration (Claude, Codex) and workflow automation across the company's Next.js platforms."]),
    dict(role="Full-Stack Engineer · AI", org="Wedey (wedey.ai) · Remote", date="Jan 2026 — Nov 2026",
         b=["Built AI-powered recruitment SaaS — LLM screening, skill matching, 80+ tenants."]),
    dict(role="Full Stack Developer · AI Integration", org="Orkestra · Swiss Insurance", date="2025",
         b=["AI agents (Mistral) for renewals, payments, reporting. LPD Art. 16 compliant."]),
    dict(role="Data Science Intern", org="University Hospital Center · Béjaïa", date="May — June 2023",
         b=["CNN models on 1,700 MRI images, 93% accuracy. Deployed as Django tool."]),
]


# ──────────────────────── render ────────────────────────
def render_cover():
    pills = "".join(f'<span class="pill">{e(p)}</span>' for p in
                     ["LLM Integration", "Computer Vision", "AI Agents", "Deep Learning"])
    return f"""
<div class="cover">
  <div class="grid-bg"></div>
  <img class="logo" src="{LOGO}" alt="Logo">
  <h1>Oussama Benberkane</h1>
  <div class="tagline">AI Engineer · Shipping intelligent systems to production</div>
  <div class="intro">
    I build AI-powered products that solve real problems — from LLM-driven recruitment pipelines
    to autonomous insurance agents and deep learning medical imaging tools.
    Master's in Artificial Intelligence with production-deployed ML and NLP systems.
  </div>
  <div class="pill-row">{pills}</div>
  <div class="contact-row">
    <span>oussamabenberkane.pro@gmail.com</span>
    <span>oussamabenberkane.com</span>
    <span>linkedin.com/in/oussama-benberkane</span>
  </div>
  <div class="accent-line"></div>
  <div class="bottom-tag">AI Portfolio · Selected Work</div>
</div>"""


def render_project(p, idx, total):
    metrics_html = "".join(
        f'<div class="metric"><div class="val">{e(v)}</div><div class="lbl">{e(l)}</div></div>'
        for v, l in p["metrics"]
    )
    chips_html = "".join(f'<span class="chip">{e(c)}</span>' for c in p["chips"])
    bullets_html = "".join(f"<li>{e(b)}</li>" for b in p["bullets"])
    hero_html = f'<div class="proj-hero"><img src="{p["poster"]}" alt="{e(p["name"])}"></div>' if p["poster"] else ""
    return f"""
<div class="proj-page">
  <span class="page-tag">Project {idx:02d} / {total:02d}</span>
  {hero_html}
  <div class="proj-header">
    <h2>{e(p['name'])}</h2>
    <span class="year">{e(p['year'])}</span>
  </div>
  <div class="proj-url">{e(p['url'])}</div>
  <div class="proj-ai-badge">{e(p['ai_badge'])}</div>
  <div class="proj-chips">{chips_html}</div>
  <div class="proj-desc">{e(p['desc'])}</div>
  <div class="proj-metrics">{metrics_html}</div>
  <div class="proj-role">
    <h3>{e(p['role_summary'])}</h3>
    <ul>{bullets_html}</ul>
  </div>
  <span class="page-num">Oussama Benberkane — AI Portfolio</span>
</div>"""


def render_expertise():
    cards_html = ""
    for c in AI_CARDS:
        tags_html = "".join(f"<span>{e(t)}</span>" for t in c["tags"])
        cards_html += f"""<div class="exp-card">
  <div class="icon">{c['icon']}</div>
  <h4>{e(c['title'])}</h4>
  <p>{e(c['desc'])}</p>
  <div class="tags">{tags_html}</div>
</div>"""
    skills_html = "".join(
        f'<div class="sk">{e(k)}</div><div class="chips">' +
        "".join(f'<span class="chip{" hi" if hi else ""}">{e(x)}</span>' for x in xs) +
        "</div>"
        for k, xs, hi in AI_SKILLS
    )
    edu_html = """
<div class="edu-row"><span class="deg">Master of Artificial Intelligence</span><span class="date">2021 — 2023</span></div>
<div class="edu-org">Abderrahmane Mira University, Béjaïa · Grade: 17/20</div>
<div class="edu-note">Thesis: Deep Learning-based prediction of the surgical approach for petrous tumours</div>
<div class="edu-row" style="margin-top:3mm"><span class="deg">Bachelor of Computer Science</span><span class="date">2018 — 2021</span></div>
<div class="edu-org">Abderrahmane Mira University, Béjaïa · Grade: 17/20</div>"""
    return f"""
<div class="expertise-page">
  <span class="page-tag">AI Expertise</span>
  <div class="exp-head">
    <img class="logo-sm" src="{LOGO}" alt="">
    <h2>AI Capabilities</h2>
  </div>
  <div class="exp-grid">{cards_html}</div>
  <div class="exp-section">
    <h3>Technical Skills</h3>
    <div class="exp-skill-row">{skills_html}</div>
  </div>
  <div class="exp-section exp-edu">
    <h3>Education</h3>
    {edu_html}
  </div>
  <div class="exp-footer">
    <div class="brand">
      <img src="{LOGO}" alt="">
      <span>Oussama Benberkane</span>
    </div>
    <div class="cta">Let's build something intelligent → <b>oussamabenberkane.pro@gmail.com</b></div>
  </div>
</div>"""


def render_summary():
    skills_html = "".join(
        f'<div class="sk">{e(k)}</div><div class="chips">' +
        "".join(f'<span class="chip{" hi" if hi else ""}">{e(x)}</span>' for x in xs) +
        "</div>"
        for k, xs, hi in AI_SKILLS
    )
    exp_html = ""
    for j in EXPERIENCE_AI:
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
    <h2>Experience & Skills</h2>
  </div>

  <div class="sum-section">
    <h3>AI-Focused Experience</h3>
    {exp_html}
  </div>

  <div class="sum-section">
    <h3>Full Skill Set</h3>
    <div class="skill-grid">{skills_html}</div>
  </div>

  <div class="two-col">
    <div class="sum-section">
      <h3>Education</h3>
      <div style="font-weight:700; font-size:9.5pt;">Master of Artificial Intelligence</div>
      <div style="font-size:8pt; color:#59574D; font-style:italic;">Abderrahmane Mira University · 17/20</div>
      <div style="font-size:7.5pt; color:#59574D; margin-top:1mm;">Thesis: Deep Learning-based prediction of petrous tumour surgical approach</div>
      <div style="font-weight:700; font-size:9pt; margin-top:3mm;">Bachelor of Computer Science</div>
      <div style="font-size:8pt; color:#59574D; font-style:italic;">Abderrahmane Mira University · 17/20</div>
    </div>
    <div class="sum-section">
      <h3>Languages</h3>
      <div style="font-size:8.5pt; line-height:1.8;">
        <b>English</b> — fluent<br>
        <b>Arabic</b> — fluent<br>
        <b>French</b> — professional<br>
        <b>Kabyle</b> — native
      </div>
    </div>
  </div>

  <div class="sum-footer">
    <div class="brand">
      <img src="{LOGO}" alt="">
      <span>Oussama Benberkane</span>
    </div>
    <div class="cta">Let's build something intelligent → <b>oussamabenberkane.pro@gmail.com</b></div>
  </div>
</div>"""


def render():
    n = len(PROJECTS)
    parts = ["<!doctype html><html lang='en'><head><meta charset='utf-8'>",
             "<title>Oussama Benberkane — AI Portfolio</title>",
             "<link rel='preconnect' href='https://fonts.googleapis.com'>",
             "<link href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap' rel='stylesheet'>",
             f"<style>{CSS}</style></head><body>"]
    parts.append(render_cover())
    for i, p in enumerate(PROJECTS, 1):
        parts.append(render_project(p, i, n))
    parts.append(render_expertise())
    parts.append(render_summary())
    parts.append("</body></html>")
    return "\n".join(parts)


# ──────────────────────── generate ────────────────────────
import pymupdf

html_content = render()
html_path = SP / "portfolio-ai.html"
pdf_path = OUT / "portfolio-ai.pdf"

html_path.write_text(html_content, encoding="utf-8")
subprocess.run(
    [CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
     f"--print-to-pdf={pdf_path}", html_path.as_uri()],
    check=True, capture_output=True,
)
doc = pymupdf.open(pdf_path)
print(f"portfolio-ai.pdf — pages: {len(doc)}, bytes: {pdf_path.stat().st_size}")
for i, pg in enumerate(doc):
    pg.get_pixmap(dpi=85).save(SP / f"preview-ai-{i+1}.png")
    print(f"  preview-ai-{i+1}.png")
html_path.unlink()
print("Done.")
