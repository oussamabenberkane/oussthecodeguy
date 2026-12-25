"""Localized copy for the software CVs."""

PROJECTS = [
    ("Wedey", "wedey.ai", "AI recruitment SaaS built end to end as a full-stack engineer.", "Plateforme SaaS de recrutement assisté par IA développée de bout en bout comme ingénieur full-stack.", "منصة توظيف بالذكاء الاصطناعي طوّرتها بالكامل بصفتي مهندس تطوير متكامل."),
    ("Orkestra", "orkestra-cockpit.vercel.app", "Dashboard for Swiss insurance brokers that connects BrokerStar and Odoo for renewals, overdue payments and reporting.", "Tableau de bord reliant BrokerStar et Odoo pour le suivi des renouvellements, des impayés et des rapports des courtiers suisses.", "لوحة لوسطاء التأمين في سويسرا تربط BrokerStar وOdoo لمتابعة التجديدات والمتأخرات وإعداد التقارير."),
    ("Sila", "sila.globalimmobejaia.com", "Multilingual property search with maps, listings, events and articles.", "Recherche immobilière multilingue avec cartes, annonces, événements et articles.", "منصة عقارية متعددة اللغات تضم خرائط وإعلانات وفعاليات ومقالات."),
    ("EimaraCo", "eimaraco.com", "Installable app for residence fees, maintenance, assemblies, messaging and AI-assisted support.", "Application installable de gestion des charges, interventions, assemblées et messages, avec assistance par IA.", "تطبيق قابل للتثبيت لإدارة رسوم الإقامة والصيانة والاجتماعات والمراسلة ودعم السكان بالذكاء الاصطناعي."),
    ("Voteer Platform", "voteer.com", "Real-time voting backend shared by multiple frontend apps.", "Backend de vote en temps réel partagé par plusieurs applications clientes.", "نظام خلفي للتصويت الفوري يخدم عدة تطبيقات."),
    ("FlowZone", "flowzone-eta.vercel.app/", "AI productivity workspace that grew from a client engagement into a personal project.", "Espace de productivité avec IA, lancé pour un client puis poursuivi à titre personnel.", "مساحة عمل ذكية للإنتاجية بدأت بطلب من عميل ثم واصلت تطويرها كمشروع شخصي."),
    ("IDS Delivery Management", "idslivraisonexpress.com", "Delivery tracking with photo proof, geolocation and reports.", "Suivi des livraisons avec preuve photo, géolocalisation et rapports.", "تتبّع الشحنات مع إثبات التسليم بالصور وتحديد الموقع والتقارير."),
    ("MyStay", "mystay.website", "Multilingual hotel operations and guest services platform.", "Plateforme multilingue de gestion hôtelière et de services aux clients.", "منصة متعددة اللغات لإدارة الفنادق وخدمات النزلاء."),
    ("Esprit Livre", "espritlivre.com", "Multilingual bookstore with catalog search, checkout and inventory management.", "Librairie multilingue avec recherche, commande en ligne et gestion du stock.", "متجر كتب متعدد اللغات للبحث في الفهرس وإتمام الطلبات وإدارة المخزون."),
    ("Barreau de Béjaïa", "barreaubejaia.com", "Multilingual professional portal for announcements, council news and documents.", "Portail multilingue pour les annonces, les actualités du conseil et les documents professionnels.", "بوابة مهنية متعددة اللغات للإعلانات وأخبار المجلس والوثائق."),
]


def populate(en, fr, ar):
    en.update(
        title="Full-Stack Engineer · Applied AI & Automation",
        profile="I started in Java and Spring Boot and now build complete products, from PostgreSQL data models and APIs to Next.js interfaces. I use AI and Python to reduce manual work for teams. Based in Béjaïa, Algeria, I’m open to fully remote full-stack, backend and applied AI roles.",
        jobs=[
            dict(role="Full-Stack Engineer", org="Global Immo Béjaïa · Hybrid", date="Nov 2026 — Present",
                 b=["Build Sila and EimaraCo with Next.js, PostgreSQL and Redis, from the data model to the interface.",
                    "Help integrate AI into resident support and automate internal workflows with Python."]),
            dict(role="Full-Stack Engineer", org="Freelance · Remote", date="Dec 2025 — Present",
                 b=["Built Orkestra with Yani Ferhaten to help Swiss insurance teams manage renewals and follow up on overdue payments with AI.",
                    "Started FlowZone for a client and continued it as a personal project after the engagement ended."]),
            dict(role="Full-Stack Developer", org="Wedey · Remote", date="Jan 2026 — Nov 2026",
                 b=["As a full-stack engineer, built a public AI recruitment SaaS with Next.js, TypeScript, Supabase and PostgreSQL.",
                    "Developed job management, skill matching, recruiter dashboards, candidate screening and onboarding."]),
            dict(role="Backend Engineer", org="Tech-Instinct", date="Nov 2023 — Jan 2026",
                 b=["Built Voteer’s Spring Boot backend and added distributed caching with Hazelcast.",
                    "Migrated AWS infrastructure from Ireland to Paris and set up a staging environment."]),
        ])
    fr.update(
        title="Ingénieur Full-Stack · IA appliquée et automatisation",
        contact=[en["contact"][0], "Béjaïa, Algérie", *en["contact"][2:]],
        profile="J’ai commencé par le développement backend en Java et Spring Boot. Aujourd’hui, je conçois des produits complets, des modèles de données PostgreSQL aux interfaces Next.js en passant par les API. J’utilise Python et l’IA pour automatiser les tâches répétitives. Basé à Béjaïa, je suis ouvert à des postes entièrement à distance en développement full-stack, backend ou IA appliquée.",
        jobs=[
            dict(role="Ingénieur Full-Stack", org="Global Immo Béjaïa · Hybride", date="Nov. 2026 — Aujourd’hui",
                 b=["Je développe Sila et EimaraCo avec Next.js, PostgreSQL et Redis, du modèle de données à l’interface.",
                    "Je contribue à l’intégration de l’IA pour assister les résidents et j’automatise des tâches internes avec Python."]),
            dict(role="Ingénieur Full-Stack", org="Freelance · À distance", date="Déc. 2025 — Aujourd’hui",
                 b=["Avec Yani Ferhaten, j’ai développé Orkestra pour aider les courtiers suisses à préparer les renouvellements et à suivre les impayés grâce à l’IA.",
                    "J’ai lancé FlowZone pour un client et poursuivi son développement à titre personnel après la mission."]),
            dict(role="Développeur Full-Stack", org="Wedey · À distance", date="Janv. 2026 — Nov. 2026",
                 b=["Ingénieur full-stack, j’ai développé une plateforme SaaS publique de recrutement assisté par IA avec Next.js, TypeScript, Supabase et PostgreSQL.",
                    "J’ai conçu la gestion des offres, la correspondance des compétences, les tableaux de bord, la présélection et le parcours d’accueil."]),
            dict(role="Ingénieur Backend", org="Tech-Instinct", date="Nov. 2023 — Janv. 2026",
                 b=["J’ai développé le backend de Voteer avec Spring Boot et intégré un cache distribué avec Hazelcast.",
                    "J’ai migré l’infrastructure AWS de l’Irlande vers Paris et créé un environnement de préproduction."]),
        ])
    ar.update(
        lang="ar", title="مهندس تطوير متكامل · الذكاء الاصطناعي التطبيقي والأتمتة",
        contact=[en["contact"][0], "بجاية، الجزائر", *en["contact"][2:]],
        details=[("الجنسية","جزائرية"), ("اللغات","القبائلية لغة أم، العربية والإنجليزية بطلاقة، الفرنسية بمستوى مهني"), ("نمط العمل","دوام كامل عن بُعد"), ("التوقيت","توقيت الجزائر، غرينتش +١")],
        sec=["نبذة عني","المهارات التقنية","الخبرة المهنية","مشاريع مختارة","التعليم","المشاركة المجتمعية"],
        skills=[(label, items, highlight) for label, (_, items, highlight) in zip(
            ["الأنظمة الخلفية","واجهات المستخدم","البيانات والسحابة","مهارات أخرى"], en["skills"])],
        profile="بدأت بتطوير الأنظمة الخلفية باستخدام Java وSpring Boot. اليوم أبني منتجات متكاملة من نماذج البيانات في PostgreSQL وواجهات البرمجة إلى واجهات المستخدم في Next.js. أستخدم الذكاء الاصطناعي وPython لتقليل العمل اليدوي. أقيم في بجاية بالجزائر وأبحث عن فرص للعمل عن بُعد بالكامل في التطوير المتكامل أو الأنظمة الخلفية أو الذكاء الاصطناعي التطبيقي.",
        jobs=[
            dict(role="مهندس تطوير متكامل", org="Global Immo Béjaïa · عمل هجين", date="نوفمبر 2026 — حتى الآن",
                 b=["أطوّر Sila وEimaraCo باستخدام Next.js وPostgreSQL وRedis من نماذج البيانات إلى واجهات المستخدم.",
                    "أساهم في دمج الذكاء الاصطناعي لدعم السكان وأتمتة المهام الداخلية باستخدام بايثون."]),
            dict(role="مهندس تطوير متكامل", org="عمل حر · عن بُعد", date="ديسمبر 2025 — حتى الآن",
                 b=["طوّرت Orkestra مع Yani Ferhaten لمساعدة وسطاء التأمين في سويسرا على تجديد العقود ومتابعة المتأخرات بالذكاء الاصطناعي.",
                    "بدأت تطوير FlowZone لعميل ثم واصلته كمشروع شخصي بعد انتهاء التعاقد."]),
            dict(role="مطوّر تطبيقات متكاملة", org="Wedey · عن بُعد", date="يناير 2026 — نوفمبر 2026",
                 b=["بصفتي مهندس تطوير متكامل، بنيت منصة توظيف متاحة للجمهور تعتمد على الذكاء الاصطناعي باستخدام Next.js وTypeScript وSupabase وPostgreSQL.",
                    "طوّرت إدارة عروض العمل ومطابقة المهارات ولوحات المتابعة وفرز الطلبات وتهيئة المستخدمين الجدد."]),
            dict(role="مهندس أنظمة خلفية", org="Tech-Instinct", date="نوفمبر 2023 — يناير 2026",
                 b=["طوّرت النظام الخلفي لمنصة Voteer باستخدام Spring Boot وأضفت تخزينًا مؤقتًا موزعًا باستخدام Hazelcast.",
                    "نقلت البنية التحتية على AWS من أيرلندا إلى باريس وأنشأت بيئة اختبار قبل الإنتاج."]),
        ],
        edu=[dict(t="ماستر في الذكاء الاصطناعي",o="جامعة عبد الرحمن ميرة، بجاية",d="2021 – 2023",x="التنبؤ بالنهج الجراحي لأورام العظم الصخري باستخدام التعلم العميق."),
             dict(t="ليسانس في الإعلام الآلي",o="جامعة عبد الرحمن ميرة، بجاية",d="2018 – 2021",x="")],
        vol=[dict(t="نادي الصومام لكرة السلة",d="فبراير 2026 — حتى الآن",x="عضو مؤسس في مجلس إدارة النادي."),
             dict(t="مسابقة البيانات في ESTIN",d="2023 – 2024",x="مرافقة الفرق الطلابية وتقييم مشاريع الذكاء الاصطناعي."),
             dict(t="نادي الإعلام الآلي CSI",d="2018 – 2023",x="المشاركة في ورشات تقنية ومسابقات برمجة.")])
    for i, cv in enumerate((en, fr, ar)):
        cv["projects"] = [dict(t=name, l=url, d=copy[i]) for name, url, *copy in PROJECTS]
