"""Generate public/cven-software.pdf + public/cvfr-software.pdf (Java/JS-oriented variants;
the general cven.pdf / cvfr.pdf are separate, hand-made files) (HTML -> PDF via headless Chrome).

Usage: python scripts/cv/gen.py   (needs Chrome + `pip install pymupdf`)
Edit the EN / FR dicts below, re-run, commit the PDFs.
"""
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

# ───────────────────────────── content ─────────────────────────────
EN = dict(
    lang="en",
    title="Software Engineer — Java / Spring Boot · TypeScript / React",
    contact=["+213 549 697 533", "oussamabenberkane.pro@gmail.com", "Béjaïa, Algeria",
             "oussamabenberkane.com", "github.com/oussamabenberkane", "linkedin.com/in/oussama-benberkane"],
    details=[
        ("Nationality", "Algerian"),
        ("Languages", "Arabic & English — fluent · French — professional · Kabyle — native"),
        ("Availability", "Immediate · full-time · fully remote"),
        ("Time zone", "GMT+1 · flexible hours, full overlap with GMT+3 business hours"),
    ],
    sec=["Profile", "Core Skills", "Professional Experience", "Selected Projects", "Education", "Community & Volunteering"],
    profile=("Software engineer with 4 years shipping production systems end to end: Java / Spring Boot backends, "
             "REST APIs, PostgreSQL data models and TypeScript / React / Next.js frontends. Built and scaled a Spring Boot "
             "platform serving five client applications and 100+ concurrent users, led an AWS cross-region migration, and "
             "delivered e-commerce, logistics and SaaS products used by 1,000+ people. Master's in Artificial Intelligence, "
             "with ML and LLM features deployed in live products. Fluent in English and Arabic; remote-first, with a track "
             "record of delivering for clients in Canada, Switzerland and Algeria."),
    skills=[
        ("Backend · Java", ["Java", "Spring Boot", "Spring Data JPA / Hibernate", "REST API design", "Hazelcast (distributed caching)", "JUnit & integration testing", "Maven"], True),
        ("Frontend · JS", ["TypeScript", "JavaScript (ES2023)", "React", "Next.js", "React Native", "Node.js", "Tailwind CSS", "PWA"], True),
        ("Data & Cloud", ["PostgreSQL", "SQLite", "Supabase", "Redis", "AWS", "Docker", "CI/CD", "Git", "Linux"], False),
        ("Also", ["Python", "Django", "TensorFlow", "LLM integration (Claude, Mistral)", "Three.js / WebGL", "OOP & design patterns", "Mentoring", "Remote collaboration"], False),
    ],
    jobs=[
        dict(role="Full Stack Engineer · AI & Automation", org="Global Immo Béjaïa · Béjaïa · Hybrid", date="Nov 2026 — Present",
             b=["Building and evolving the company's web platforms on Next.js, PostgreSQL and Redis, owning features from data model to interface at an intermediate-to-senior level.",
                "Sila (sila.globalimmobejaia.com): real-estate platform for property projects, apartments and land with maps, events and articles. EimaraCo (eimaraco.com): installable PWA for residence management: charges, interventions, general assemblies, messaging and service providers.",
                "Integrating AI (Claude, Codex) into products and automating internal workflows with Python."]),
        dict(role="Full Stack Developer · Founding Engineer", org="Wedey (wedey.ai) · Remote · Full-time", date="Jan 2026 — Nov 2026",
             b=["Architected and shipped an AI-powered recruitment SaaS end to end (Next.js 15, TypeScript, Supabase, PostgreSQL), now serving 80+ tenant organizations.",
                "Designed the relational data model and API layer for job management, skill matching and multi-role organization dashboards.",
                "Built AI-driven candidate screening and the complete onboarding funnel, from waitlist to interactive demo."]),
        dict(role="Backend Engineer · Java / Spring Boot", org="Tech-Instinct · Béjaïa · Full-time", date="Nov 2023 — Jan 2026",
             b=["Developed and optimized the Spring Boot backend of the Voteer platform, serving 5 frontend apps with up to 100 concurrent users; cut latency with Hazelcast distributed caching.",
                "Led the AWS migration from the Ireland to the Paris region and built a dedicated staging environment from scratch.",
                "Designed the backend architecture of the after-sales service module of FAST (invoicing application), including offline-first PWA functionality.",
                "Mentored a backend intern on Spring Boot, REST API design and integration testing."]),
        dict(role="Adjunct Professor", org="Abderrahmane Mira University · Béjaïa · Part-time", date="Sept 2023 — Jan 2024",
             b=["Taught Object-Oriented Programming workshops in Java to 2nd-year Computer Engineering students."]),
        dict(role="Full Stack Developer", org="MSolution · Béjaïa · Part-time", date="Jan 2023 — Nov 2023",
             b=["Built and deployed barreaubejaia.com, the official portal for 1,000+ regional lawyers (Django, SQLite, Bootstrap): Arabic / French / English support, real-time announcements, council updates and a document access system."]),
        dict(role="Data Science Intern", org="University Hospital Center Khelil Amrane · Béjaïa", date="May — June 2023",
             b=["Trained CNN models on 1,700 MRI images (with augmentation) in TensorFlow, reaching 93% accuracy for neurosurgical decision support; shipped it as a Django decision-support tool for medical students."]),
    ],
    projects=[
        dict(t="Voteer Platform", y="2024", st="Java · Spring Boot · PostgreSQL · Hazelcast · AWS",
             d="Scalable voting backend powering 5 frontend apps with real-time voting and distributed caching. Cross-region AWS migration and staging environment built from scratch.",
             m=("100+", "concurrent users"), l="voteer.com"),
        dict(t="IDS Delivery Management", y="2024", st="Java · Spring Boot · PostgreSQL · React · React Native",
             d="End-to-end delivery platform for a Canadian logistics company: proof-of-delivery photos, automatic geolocation per transaction, management dashboard with monthly statistics and Excel export.",
             m=("100+", "pharmacies onboarded"), l="idslivraisonexpress.com"),
        dict(t="Wedey", y="2026", st="Next.js · TypeScript · Supabase · PostgreSQL · AI",
             d="AI-powered recruitment SaaS built end to end as founding engineer: job management, skill matching, multi-role dashboards and AI candidate screening.",
             m=("80+", "tenant organizations"), l="wedey.ai"),
        dict(t="Orkestra", y="2025", st="Next.js · TypeScript · Mistral · Odoo · BrokerStar",
             d="Unified BI cockpit for Swiss insurance brokers, consolidating BrokerStar and Odoo. AI agents handle renewals, overdue payments and nightly reporting under Swiss data-sovereignty rules (LPD Art. 16).",
             m=("3 min", "data sync interval"), l="orkestra-cockpit.vercel.app"),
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
        ("Disponibilité", "Immédiate · temps plein · 100 % télétravail"),
        ("Fuseau horaire", "GMT+1 · horaires flexibles, chevauchement total avec les heures de bureau GMT+3"),
    ],
    sec=["Profil", "Compétences clés", "Expérience professionnelle", "Projets sélectionnés", "Formation", "Engagement associatif"],
    profile=("Ingénieur logiciel avec 4 ans d'expérience dans la livraison de systèmes en production de bout en bout : "
             "backends Java / Spring Boot, API REST, modélisation PostgreSQL et frontends TypeScript / React / Next.js. A conçu et "
             "fait évoluer une plateforme Spring Boot desservant cinq applications clientes et plus de 100 utilisateurs simultanés, "
             "piloté une migration AWS inter-régions et livré des produits e-commerce, logistiques et SaaS utilisés par plus de "
             "1 000 personnes. Titulaire d'un Master en Intelligence Artificielle, avec des fonctionnalités ML et LLM déployées en "
             "production. Anglais et arabe courants ; habitué au télétravail, avec des clients au Canada, en Suisse et en Algérie."),
    skills=[
        ("Backend · Java", ["Java", "Spring Boot", "Spring Data JPA / Hibernate", "Conception d'API REST", "Hazelcast (cache distribué)", "JUnit & tests d'intégration", "Maven"], True),
        ("Frontend · JS", ["TypeScript", "JavaScript (ES2023)", "React", "Next.js", "React Native", "Node.js", "Tailwind CSS", "PWA"], True),
        ("Données & Cloud", ["PostgreSQL", "SQLite", "Supabase", "Redis", "AWS", "Docker", "CI/CD", "Git", "Linux"], False),
        ("Également", ["Python", "Django", "TensorFlow", "Intégration LLM (Claude, Mistral)", "Three.js / WebGL", "POO & design patterns", "Mentorat", "Collaboration à distance"], False),
    ],
    jobs=[
        dict(role="Ingénieur Full Stack · IA & Automatisation", org="Global Immo Béjaïa · Béjaïa · Hybride", date="Nov. 2026 — Aujourd'hui",
             b=["Développement et évolution des plateformes web de l'entreprise avec Next.js, PostgreSQL et Redis, de la modélisation des données à l'interface, à un niveau intermédiaire-senior.",
                "Sila (sila.globalimmobejaia.com) : plateforme immobilière (projets, appartements, terrains, cartes, événements et articles). EimaraCo (eimaraco.com) : PWA de gestion de résidence : charges, interventions, assemblées générales, messagerie et prestataires.",
                "Intégration de l'IA (Claude, Codex) dans les produits et automatisation des flux internes avec Python."]),
        dict(role="Développeur Full Stack · Ingénieur fondateur", org="Wedey (wedey.ai) · Télétravail · Temps plein", date="Jan. 2026 — Nov. 2026",
             b=["Conception et développement de bout en bout d'un SaaS de recrutement propulsé par l'IA (Next.js 15, TypeScript, Supabase, PostgreSQL), utilisé par plus de 80 organisations.",
                "Modélisation des données relationnelles et conception de la couche API pour la gestion des offres, le matching de compétences et les tableaux de bord multi-rôles.",
                "Développement de la présélection de candidats par IA et du parcours d'onboarding complet, de la liste d'attente à la démo interactive."]),
        dict(role="Ingénieur Backend · Java / Spring Boot", org="Tech-Instinct · Béjaïa · Temps plein", date="Nov. 2023 — Jan. 2026",
             b=["Développement et optimisation du backend Spring Boot de la plateforme Voteer, desservant 5 applications frontend et jusqu'à 100 utilisateurs simultanés ; réduction de la latence via le cache distribué Hazelcast.",
                "Pilotage de la migration AWS de la région Irlande vers la région Paris et mise en place d'un environnement de staging dédié.",
                "Conception de l'architecture backend du module service après-vente de FAST (application de facturation), incluant un mode hors ligne PWA.",
                "Encadrement d'un stagiaire backend : Spring Boot, conception d'API REST et tests d'intégration."]),
        dict(role="Professeur vacataire", org="Université Abderrahmane Mira · Béjaïa · Temps partiel", date="Sept. 2023 — Jan. 2024",
             b=["Animation d'ateliers de Programmation Orientée Objet en Java pour les étudiants de 2ᵉ année de Génie Informatique."]),
        dict(role="Développeur Full Stack", org="MSolution · Béjaïa · Temps partiel", date="Jan. 2023 — Nov. 2023",
             b=["Développement et déploiement de barreaubejaia.com, portail officiel de plus de 1 000 avocats de la région (Django, SQLite, Bootstrap) : support arabe / français / anglais, annonces en temps réel, actualités du conseil et accès aux documents."]),
        dict(role="Stagiaire Data Science", org="CHU Khelil Amrane · Béjaïa", date="Mai — Juin 2023",
             b=["Entraînement de modèles CNN sur 1 700 images IRM (avec augmentation) sous TensorFlow, atteignant 93 % de précision pour l'aide à la décision neurochirurgicale ; intégration dans une application Django destinée aux étudiants en médecine."]),
    ],
    projects=[
        dict(t="Plateforme Voteer", y="2024", st="Java · Spring Boot · PostgreSQL · Hazelcast · AWS",
             d="Backend de vote scalable alimentant 5 applications frontend, avec vote en temps réel et cache distribué. Migration AWS inter-régions et environnement de staging montés de zéro.",
             m=("100+", "utilisateurs simultanés"), l="voteer.com"),
        dict(t="IDS Delivery Management", y="2024", st="Java · Spring Boot · PostgreSQL · React · React Native",
             d="Plateforme de livraison complète pour une société logistique canadienne : photos de preuve de livraison, géolocalisation automatique par transaction, tableau de bord avec statistiques mensuelles et export Excel.",
             m=("100+", "pharmacies intégrées"), l="idslivraisonexpress.com"),
        dict(t="Wedey", y="2026", st="Next.js · TypeScript · Supabase · PostgreSQL · IA",
             d="SaaS de recrutement propulsé par l'IA, construit de bout en bout en tant qu'ingénieur fondateur : gestion des offres, matching de compétences, tableaux de bord multi-rôles et présélection par IA.",
             m=("80+", "organisations clientes"), l="wedey.ai"),
        dict(t="Orkestra", y="2025", st="Next.js · TypeScript · Mistral · Odoo · BrokerStar",
             d="Cockpit BI unifié pour courtiers en assurance suisses, consolidant BrokerStar et Odoo. Des agents IA gèrent renouvellements, impayés et reporting nocturne dans le respect de la souveraineté des données suisse (LPD art. 16).",
             m=("3 min", "intervalle de synchronisation"), l="orkestra-cockpit.vercel.app"),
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
    out.append(sec(4, s[3]) + '<div class="projects">')
    for p in c["projects"]:
        out.append(f'<div class="proj"><div class="r1"><span class="t">{e(p["t"])}</span><span class="y">{e(p["y"])}</span></div>'
                   f'<div class="st">{e(p["st"])}</div><div class="d">{e(p["d"])}</div>'
                   f'<div class="m"><span><b>{e(p["m"][0])}</b> {e(p["m"][1])}</span><span>{e(p["l"])}</span></div></div>')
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

import pymupdf
for c, name in ((EN, "cven-software"), (FR, "cvfr-software")):
    htmlp = SP / f"{name}.html"; pdfp = OUT / f"{name}.pdf"
    htmlp.write_text(render(c), encoding="utf-8")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={pdfp}", htmlp.as_uri()],
                   check=True, capture_output=True)
    doc = pymupdf.open(pdfp)
    print(name, "pages:", len(doc), "bytes:", pdfp.stat().st_size)
    for i, pg in enumerate(doc):
        pg.get_pixmap(dpi=85).save(SP / f"preview-{name}-{i+1}.png")
    htmlp.unlink()
