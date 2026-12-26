"""Generate English, French and Arabic software CVs with Chrome and pymupdf."""
import base64, html, os, subprocess, sys, pathlib

SP = pathlib.Path(__file__).parent
REPO = SP.parent.parent
OUT = REPO / "public"
CHROME = r"C:/Program Files/Google/Chrome/Application/chrome.exe"
PHOTO = "data:image/png;base64," + base64.b64encode((SP / "photo.png").read_bytes()).decode()

CSS = """
@page { size: A4; margin: 10mm 11mm 11mm 11mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: Inter, "Segoe UI", Arial, Helvetica, sans-serif; color: #17181c; font-size: 9.35pt; line-height: 1.36; }
a { color: inherit; text-decoration: none; }
.hdr { display: grid; grid-template-columns: 31mm 1fr; gap: 6mm; align-items: stretch; margin-bottom: 4mm; }
.photo { width: 31mm; height: 35mm; object-fit: cover; border-radius: 2px; display: block; }
.hd { display: flex; flex-direction: column; justify-content: center; border-left: 3px solid #1a56db; padding-left: 5mm; }
.name { font-size: 22pt; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; line-height: 1.05; margin: 0; }
.title { font-size: 11pt; font-weight: 600; color: #1a56db; margin: 1.2mm 0 2mm; }
.contact { display: flex; flex-wrap: wrap; gap: 1mm 5mm; font-size: 8.2pt; color: #3c3f47; }
.contact span::before { content: "▪ "; color: #1a56db; font-size: 7pt; }
.details { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; background: #f3f5fa; border: 1px solid #e3e7f0; padding: 2.4mm 3.2mm; margin-bottom: 4mm; font-size: 8.2pt; }
.details b { display: block; text-transform: uppercase; letter-spacing: 1.2px; font-size: 6.6pt; color: #1a56db; margin-bottom: 0.8mm; }
.sec { display: flex; align-items: center; gap: 2.4mm; margin: 4.2mm 0 2.4mm; break-after: avoid; }
.sec .n { background: #1a56db; color: #fff; font-size: 7pt; font-weight: 700; width: 5.6mm; height: 5.6mm; display: flex; align-items: center; justify-content: center; }
.sec h2 { margin: 0; font-size: 8.4pt; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; }
.sec .rule { flex: 1; height: 1px; background: #d9dde6; }
p.profile { margin: 0; text-align: justify; }
.skills { display: grid; grid-template-columns: 27mm 1fr; row-gap: 1.6mm; column-gap: 3mm; align-items: baseline; }
.skills .k { font-size: 7.4pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #3c3f47; }
.chips { display: flex; flex-wrap: wrap; gap: 1.2mm; }
.chip { border: 1px solid #c9cfdb; padding: 0.4mm 1.8mm; font-size: 7.6pt; font-weight: 600; border-radius: 2px; white-space: nowrap; }
.chip.j { border-color: #1a56db; background: #eef3ff; }
.job { break-inside: avoid; margin-bottom: 3mm; }
.job .r1 { display: flex; justify-content: space-between; align-items: baseline; gap: 4mm; }
.job .role { font-weight: 700; font-size: 10.2pt; }
.job .date { color: #1a56db; font-weight: 700; font-size: 8.2pt; white-space: nowrap; }
.job .org { color: #5a5e69; font-style: italic; font-size: 8.6pt; margin-bottom: 1mm; }
.job ul { margin: 0; padding-left: 4mm; }
.job li { margin: 0 0 0.6mm; padding-left: 0.6mm; }
.job li::marker { color: #1a56db; }
.stack { font-size: 7.6pt; color: #5a5e69; margin-top: 0.8mm; }
.stack b { color: #17181c; font-weight: 600; }
.projects { display: grid; grid-template-columns: 1fr 1fr; gap: 2.6mm; }
.proj { border: 1px solid #dfe3ec; border-top: 2px solid #1a56db; padding: 2.2mm 2.8mm 2.4mm; break-inside: avoid; display: flex; flex-direction: column; }
.proj .r1 { display: flex; justify-content: space-between; align-items: baseline; }
.proj .t { font-weight: 700; font-size: 9.6pt; }
.proj .y { color: #1a56db; font-weight: 700; font-size: 7.8pt; }
.proj .st { font-size: 7.4pt; color: #1a56db; font-weight: 600; margin: 0.4mm 0 1.2mm; }
.proj .d { font-size: 8.4pt; flex: 1; }
.proj .m { margin-top: 1.4mm; display: flex; justify-content: space-between; align-items: baseline; font-size: 7.6pt; color: #5a5e69; }
.proj .m b { color: #17181c; font-size: 8.6pt; }
.edu { break-inside: avoid; margin-bottom: 2.4mm; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.vol { break-inside: avoid; margin-bottom: 1.8mm; }
.vol .r1 { display: flex; justify-content: space-between; align-items: baseline; gap: 3mm; }
.vol .t { font-weight: 700; }
.vol .date { color: #1a56db; font-weight: 700; font-size: 8.2pt; white-space: nowrap; }
.vol .d { font-size: 8.4pt; color: #3c3f47; }
"""

CSS += """
.projects { gap: 2mm; }
.proj { padding: 2mm 2.6mm; }
.proj a { color: #1a56db; font-size: 7.8pt; margin-top: 1mm; direction:ltr; }
.page2 { break-before: page; }
[lang=ar] body { direction:rtl; font-family:"Segoe UI",Arial,sans-serif; font-size:10pt; }
[lang=ar] .hd { border-left:0; border-right:3px solid #1a56db; padding:0 5mm 0 0; }
[lang=ar] * { letter-spacing:normal; }
[lang=ar] .job ul { padding:0 4mm 0 0; }
[lang=ar] .chip, .contact span, .proj .t { unicode-bidi:isolate; direction:ltr; }
[lang=ar] .proj .d { font-size:9.5pt; }
"""

EN = dict(
    lang="en",
    title="Software Engineer — Java / Spring Boot · TypeScript / React",
    contact=["oussamabenberkane.pro@gmail.com", "Béjaïa, Algeria",
             "oussamabenberkane.com", "github.com/oussamabenberkane", "linkedin.com/in/oussama-benberkane"],
    details=[
        ("Nationality", "Algerian"),
        ("Languages", "Arabic & English — fluent · French — professional · Kabyle — native"),
        ("Availability", "Fully remote · contract or full-time"),
        ("Time zone", "GMT+1 · flexible hours for Europe, Gulf and North American teams"),
    ],
    sec=["Profile", "Core Skills", "Professional Experience", "Selected Projects", "Education", "Community & Volunteering"],
    skills=[
        ("Backend · Java", ["Java", "Spring Boot", "Spring Data JPA / Hibernate", "REST API design", "Hazelcast (distributed caching)", "JUnit & integration testing", "Maven"], True),
        ("Frontend · JS", ["TypeScript", "JavaScript (ES2023)", "React", "Next.js", "React Native", "Node.js", "Tailwind CSS", "PWA"], True),
        ("Data & Cloud", ["PostgreSQL", "SQLite", "Supabase", "Redis", "AWS", "Docker", "CI/CD", "Git", "Linux"], False),
        ("Also", ["Python", "Django", "TensorFlow", "LLM integration (Claude, Mistral)", "Three.js / WebGL", "OOP & design patterns", "Mentoring", "Remote collaboration"], False),
    ],
    edu=[
        dict(t="Master of Artificial Intelligence", o="Abderrahmane Mira University, Béjaïa · Grade: 17/20", d="Sept 2021 — July 2023",
             x="Thesis: Deep Learning–based prediction of the surgical approach for petrous tumours."),
        dict(t="Bachelor of Computer Science", o="Abderrahmane Mira University, Béjaïa · Grade: 17/20", d="Sept 2018 — May 2021", x=""),
    ],
    vol=[
        dict(t="Board Member · Soummam Basketball Club", d="Feb 2026 — Present", x="Founding board member as the club transitioned from amateur to officially recognized status."),
        dict(t="Mentor & Judge · ESTIN Datathon", d="2023 — 2024", x="Evaluated AI/ML project submissions and mentored student teams; a bridge between industry and academic networks."),
        dict(t="Active Member · CSI Computer Science Club", d="2018 — 2023", x="Technical workshops, hackathons and CS community initiatives throughout bachelor's and master's studies."),
    ],
)

FR = dict(
    lang="fr",
    title="Ingénieur Logiciel — Java / Spring Boot · TypeScript / React",
    contact=EN["contact"][:2] + ["Béjaïa, Algérie"] + EN["contact"][3:],
    details=[
        ("Nationalité", "Algérienne"),
        ("Langues", "Arabe & anglais — courant · Français — professionnel · Kabyle — natif"),
        ("Disponibilité", "100 % télétravail · mission ou temps plein"),
        ("Fuseau horaire", "GMT+1 · horaires flexibles pour l'Europe, le Golfe et l'Amérique du Nord"),
    ],
    sec=["Profil", "Compétences clés", "Expérience professionnelle", "Projets sélectionnés", "Formation", "Engagement associatif"],
    skills=[
        ("Backend · Java", ["Java", "Spring Boot", "Spring Data JPA / Hibernate", "Conception d'API REST", "Hazelcast (cache distribué)", "JUnit & tests d'intégration", "Maven"], True),
        ("Frontend · JS", ["TypeScript", "JavaScript (ES2023)", "React", "Next.js", "React Native", "Node.js", "Tailwind CSS", "PWA"], True),
        ("Données & Cloud", ["PostgreSQL", "SQLite", "Supabase", "Redis", "AWS", "Docker", "CI/CD", "Git", "Linux"], False),
        ("Également", ["Python", "Django", "TensorFlow", "Intégration LLM (Claude, Mistral)", "Three.js / WebGL", "POO & design patterns", "Mentorat", "Collaboration à distance"], False),
    ],
    edu=[
        dict(t="Master en Intelligence Artificielle", o="Université Abderrahmane Mira, Béjaïa · Mention : 17/20", d="Sept. 2021 — Juil. 2023",
             x="Mémoire : Prédiction par apprentissage profond de l'approche chirurgicale des tumeurs du rocher."),
        dict(t="Licence en Informatique", o="Université Abderrahmane Mira, Béjaïa · Mention : 17/20", d="Sept. 2018 — Mai 2021", x=""),
    ],
    vol=[
        dict(t="Membre du conseil d'administration · Club de Basketball Soummam", d="Fév. 2026 — Aujourd'hui", x="Membre fondateur du conseil lors de la transition du club du statut amateur vers un statut officiellement reconnu."),
        dict(t="Mentor & Jury · Datathon ESTIN", d="2023 — 2024", x="Évaluation de projets IA/ML et accompagnement d'équipes étudiantes ; pont entre les réseaux industriels et académiques."),
        dict(t="Membre actif · Club Informatique CSI", d="2018 — 2023", x="Ateliers techniques, hackathons et initiatives communautaires tout au long de la licence et du master."),
    ],
)

# ───────────────────────────── render ─────────────────────────────
e = html.escape

def sec(i, name):
    return f'<div class="sec"><span class="n">{i:02d}</span><h2>{e(name)}</h2><span class="rule"></span></div>'

def render(c):
    out = [f'<!doctype html><html lang="{c["lang"]}"><head><meta charset="utf-8"><title>Oussama Benberkane — CV</title><style>{CSS}</style></head><body>']
    out.append(f'<div class="hdr"><img class="photo" src="{PHOTO}" alt=""><div class="hd"><h1 class="name">Oussama Benberkane</h1>'
               f'<div class="title">{e(c["title"])}</div><div class="contact">' + "".join(f"<span>{e(x)}</span>" for x in c["contact"]) + "</div></div></div>")
    out.append('<div class="details">' + "".join(f"<div><b>{e(k)}</b>{e(v)}</div>" for k, v in c["details"]) + "</div>")
    s = c["sec"]
    out.append(sec(1, s[0]) + f'<p class="profile">{e(c["profile"])}</p>')
    out.append(sec(2, s[1]) + '<div class="skills">' + "".join(
        f'<div class="k">{e(k)}</div><div class="chips">' + "".join(f'<span class="chip{" j" if hi else ""}">{e(x)}</span>' for x in xs) + "</div>"
        for k, xs, hi in c["skills"]) + "</div>")
    out.append(sec(3, s[2]))
    for j in c["jobs"]:
        out.append(f'<div class="job"><div class="r1"><span class="role">{e(j["role"])}</span><span class="date">{e(j["date"])}</span></div>'
                   f'<div class="org">{e(j["org"])}</div><ul>' + "".join(f"<li>{e(b)}</li>" for b in j["b"]) + "</ul></div>")
    out.append('<div class="page2"></div>' + sec(4, s[3]) + '<div class="projects">')
    for p in c["projects"]:
        out.append(f'<div class="proj"><div class="t">{e(p["t"])}</div>'
                   f'<div class="d">{e(p["d"])}</div>' + (f'<a href="https://{p["l"]}">{p["l"]}</a>' if p["l"] else "") + "</div>")
    out.append("</div>")
    out.append('<div class="two"><div>' + sec(5, s[4]))
    for d in c["edu"]:
        out.append(f'<div class="job edu"><div class="r1"><span class="role">{e(d["t"])}</span><span class="date">{e(d["d"])}</span></div>'
                   f'<div class="org">{e(d["o"])}</div>' + (f'<div class="vol d">{e(d["x"])}</div>' if d["x"] else "") + "</div>")
    out.append("</div><div>" + sec(6, s[5]))
    for v in c["vol"]:
        out.append(f'<div class="vol"><div class="r1"><span class="t">{e(v["t"])}</span><span class="date">{e(v["d"])}</span></div><div class="d">{e(v["x"])}</div></div>')
    out.append("</div></div></body></html>")
    return "".join(out)

from content import populate
AR = {}
populate(EN, FR, AR)

import pymupdf
for c, name in ((EN, "cven-software"), (FR, "cvfr-software"), (AR, "cvar-software")):
    htmlp = SP / f"{name}.html"; pdfp = OUT / f"{name}.pdf"
    htmlp.write_text(render(c), encoding="utf-8")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={pdfp}", htmlp.as_uri()],
                   check=True, capture_output=True)
    doc = pymupdf.open(pdfp)
    print(name, "pages:", len(doc), "bytes:", pdfp.stat().st_size)
    for i, pg in enumerate(doc):
        pg.get_pixmap(dpi=85).save(SP / f"preview-{name}-{i+1}.png")
    htmlp.unlink()
