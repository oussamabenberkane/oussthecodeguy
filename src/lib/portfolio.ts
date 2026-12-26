// The site's built-in content. English is the base; `translations` holds the
// French and Arabic versions of the same fields. Entries published in
// /admin/content replace these (see site-content.ts), so every field here is
// one the public site really shows.

export type Translations<T> = { fr: T; ar: T };

export const profile = {
  name: "Oussama Benberkane",
  email: "oussamabenberkane.pro@gmail.com",
  social: [
    { label: "GitHub", href: "https://github.com/oussamabenberkane" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/oussama-benberkane/" },
    { label: "X / Twitter", href: "https://x.com/oussbytheway" },
  ],
};

export type Profile = typeof profile;

type JobText = { role: string; location: string; summary: string; highlights: string[] };

export type Experience = JobText & {
  company: string;
  keyRole?: string; // the role `/admin/content` first stored the job under, if renamed since
  start: string;
  end: string;
  href: string; // the company's site, or empty
  projects: string[]; // slugs of the projects shown beside the job
  stack: string[];
  translations: Translations<JobText>;
};

export const experience: Experience[] = [
  {
    company: "Global Immo Béjaïa",
    role: "Full Stack Engineer · AI & Automation",
    start: "Nov 2026",
    end: "Present",
    location: "Béjaïa · Hybrid",
    summary:
      "Full-stack engineer on every Global Immo Béjaïa platform at an intermediate-to-senior level, and the team's go-to for AI integration and automation.",
    highlights: [
      "Building and evolving the company's web platforms on Next.js, PostgreSQL and Redis — owning features from data model to interface.",
      "Sila (sila.globalimmobejaia.com) — the real-estate platform for property projects, apartments and land, with maps, events and articles.",
      "EimaraCo (eimaraco.com) — an installable PWA for residence management: charges, interventions, general assemblies, messaging and service providers.",
      "Integrating AI (Claude, Codex) into products and automating internal workflows with Python.",
    ],
    href: "",
    projects: ["sila", "eimaraco"],
    stack: ["Next.js", "PostgreSQL", "Redis", "Claude / Codex", "WebGL / Three.js", "Python"],
    translations: {
      fr: {
        role: "Ingénieur Full-Stack · IA et automatisation",
        location: "Béjaïa · Hybride",
        summary:
          "Ingénieur full-stack sur toutes les plateformes de Global Immo Béjaïa, à un niveau intermédiaire à senior, et référent de l’équipe pour l’intégration de l’IA et l’automatisation.",
        highlights: [
          "Je développe et fais évoluer les plateformes web de l’entreprise avec Next.js, PostgreSQL et Redis, du modèle de données à l’interface.",
          "Sila (sila.globalimmobejaia.com) : la plateforme immobilière pour les projets, appartements et terrains, avec cartes, événements et articles.",
          "EimaraCo (eimaraco.com) : une PWA installable pour la gestion de résidences, avec charges, interventions, assemblées générales, messagerie et prestataires.",
          "J’intègre l’IA (Claude, Codex) aux produits et j’automatise des processus internes avec Python.",
        ],
      },
      ar: {
        role: "مهندس تطوير متكامل · الذكاء الاصطناعي والأتمتة",
        location: "بجاية · عمل هجين",
        summary:
          "مهندس تطوير متكامل على جميع منصات Global Immo Béjaïa بمستوى متوسط إلى متقدم، ومرجع الفريق في دمج الذكاء الاصطناعي والأتمتة.",
        highlights: [
          "أبني منصات الشركة وأطوّرها باستخدام Next.js وPostgreSQL وRedis، من نموذج البيانات إلى الواجهة.",
          "Sila (sila.globalimmobejaia.com): منصة عقارية للمشاريع والشقق والأراضي، تضم خرائط وفعاليات ومقالات.",
          "EimaraCo (eimaraco.com): تطبيق قابل للتثبيت لإدارة الإقامات، يشمل الرسوم والتدخلات والجمعيات العامة والمراسلة ومقدمي الخدمات.",
          "أدمج الذكاء الاصطناعي (Claude وCodex) في المنتجات وأؤتمت المهام الداخلية باستخدام Python.",
        ],
      },
    },
  },
  {
    company: "Wedey",
    role: "Full Stack Engineer",
    keyRole: "Full Stack Developer",
    start: "Jan 2026",
    end: "Nov 2026",
    location: "Remote · Full Time",
    summary:
      "Full-Stack Engineer who architected and shipped an AI-powered recruitment SaaS end to end.",
    highlights: [
      "Architected and shipped wedey.ai — an AI-powered recruitment SaaS — as a Full-Stack Engineer (Next.js 15, Supabase, PostgreSQL).",
      "Designed relational data models and the API layer for job management, skill matching, and multi-role organization dashboards.",
      "Built AI-driven candidate screening features and end-to-end flows including waitlist and interactive demo onboarding.",
    ],
    href: "https://wedey.ai",
    projects: ["wedey"],
    stack: ["Next.js", "TypeScript", "Supabase", "PostgreSQL", "AI"],
    translations: {
      fr: {
        role: "Ingénieur Full-Stack",
        location: "À distance · Temps plein",
        summary:
          "Ingénieur full-stack : j’ai conçu et livré de bout en bout une plateforme SaaS de recrutement assisté par IA.",
        highlights: [
          "J’ai conçu et livré wedey.ai, un SaaS de recrutement assisté par IA, comme ingénieur full-stack (Next.js 15, Supabase, PostgreSQL).",
          "J’ai conçu les modèles de données et l’API pour la gestion des offres, la correspondance des compétences et les tableaux de bord multi-rôles.",
          "J’ai développé la présélection des candidats par IA et des parcours complets, de la liste d’attente à la démo interactive.",
        ],
      },
      ar: {
        role: "مهندس تطوير متكامل",
        location: "عن بُعد · دوام كامل",
        summary: "مهندس تطوير متكامل صمّم وأطلق بالكامل منصة توظيف مدعومة بالذكاء الاصطناعي.",
        highlights: [
          "صمّمت وأطلقت wedey.ai، وهي منصة توظيف مدعومة بالذكاء الاصطناعي، بصفتي مهندس تطوير متكامل (Next.js 15 وSupabase وPostgreSQL).",
          "صمّمت نماذج البيانات وواجهة البرمجة لإدارة عروض العمل ومطابقة المهارات ولوحات متابعة متعددة الأدوار.",
          "طوّرت فرز المرشحين بالذكاء الاصطناعي ومسارات كاملة من قائمة الانتظار إلى العرض التفاعلي.",
        ],
      },
    },
  },
  {
    company: "Tech-Instinct",
    role: "Backend Engineer",
    start: "Nov 2023",
    end: "Jan 2026",
    location: "Béjaïa · Full Time",
    summary:
      "Scaled a multi-frontend voting platform, led its AWS migration between regions, and designed backend infrastructure for invoicing.",
    highlights: [
      "Developed and optimized the Voteer platform serving 5 frontend apps; reduced latency via Hazelcast distributed caching.",
      "Led AWS migration from Ireland to Paris region and built a dedicated staging environment.",
      "Designed backend architecture for the after-sales service module of FAST (invoicing app), including offline PWA functionality.",
      "Mentored a backend intern on Spring Boot, API design, and integration testing.",
    ],
    href: "",
    projects: ["voteer-platform"],
    stack: ["Spring Boot", "Java", "AWS", "Hazelcast", "PWA"],
    translations: {
      fr: {
        role: "Ingénieur Backend",
        location: "Béjaïa · Temps plein",
        summary:
          "Montée en charge d’une plateforme de vote à plusieurs interfaces, migration AWS entre régions et conception du backend d’une application de facturation.",
        highlights: [
          "J’ai développé et optimisé la plateforme Voteer, qui sert 5 applications clientes, et réduit la latence grâce au cache distribué Hazelcast.",
          "J’ai mené la migration AWS de l’Irlande vers Paris et créé un environnement de préproduction dédié.",
          "J’ai conçu l’architecture backend du module de service après-vente de FAST (application de facturation), avec un mode PWA hors ligne.",
          "J’ai encadré un stagiaire backend sur Spring Boot, la conception d’API et les tests d’intégration.",
        ],
      },
      ar: {
        role: "مهندس أنظمة خلفية",
        location: "بجاية · دوام كامل",
        summary:
          "توسيع منصة تصويت متعددة الواجهات، وقيادة نقلها بين مناطق AWS، وتصميم البنية الخلفية لتطبيق فوترة.",
        highlights: [
          "طوّرت منصة Voteer التي تخدم 5 تطبيقات وحسّنت أداءها، وقلّلت زمن الاستجابة بالتخزين المؤقت الموزع Hazelcast.",
          "قدت نقل البنية على AWS من أيرلندا إلى باريس وأنشأت بيئة اختبار مخصصة قبل الإنتاج.",
          "صمّمت البنية الخلفية لوحدة خدمة ما بعد البيع في FAST (تطبيق فوترة)، مع إمكانية العمل دون اتصال.",
          "أشرفت على متدرب في Spring Boot وتصميم واجهات البرمجة واختبارات التكامل.",
        ],
      },
    },
  },
  {
    company: "Abderrahmane Mira University",
    role: "Adjunct Professor",
    start: "Sept 2023",
    end: "Jan 2024",
    location: "Béjaïa · Part Time",
    summary:
      "Taught Object-Oriented Programming workshops to second-year Computer Engineering students.",
    highlights: [],
    href: "",
    projects: [],
    stack: ["Java", "OOP"],
    translations: {
      fr: {
        role: "Enseignant vacataire",
        location: "Béjaïa · Temps partiel",
        summary:
          "Travaux pratiques de programmation orientée objet pour les étudiants de deuxième année en génie informatique.",
        highlights: [],
      },
      ar: {
        role: "أستاذ مؤقت",
        location: "بجاية · دوام جزئي",
        summary: "أشرفت على ورشات البرمجة كائنية التوجه لطلبة السنة الثانية في هندسة الحاسوب.",
        highlights: [],
      },
    },
  },
  {
    company: "MSolution",
    role: "Full Stack Developer",
    start: "Jan 2023",
    end: "Nov 2023",
    location: "Béjaïa · Part Time",
    summary:
      "Built and deployed a multilingual web platform serving 1,000+ regional lawyers, end-to-end.",
    highlights: [
      "Built and deployed the regional bar’s web portal for 1,000+ lawyers with multilingual support (Arabic, French, English).",
      "Django + SQLite backend with Bootstrap frontend; real-time announcements, council updates, and document access system.",
    ],
    href: "",
    projects: ["barreau-de-bejaia"],
    stack: ["Django", "Python", "SQLite", "Bootstrap"],
    translations: {
      fr: {
        role: "Développeur Full-Stack",
        location: "Béjaïa · Temps partiel",
        summary:
          "Conception et mise en ligne, de bout en bout, d’une plateforme multilingue pour plus de 1 000 avocats de la région.",
        highlights: [
          "J’ai développé et déployé le portail du barreau pour plus de 1 000 avocats de la région, en arabe, français et anglais.",
          "Backend Django et SQLite, interface Bootstrap : annonces en temps réel, actualités du conseil et accès aux documents.",
        ],
      },
      ar: {
        role: "مطوّر تطبيقات متكاملة",
        location: "بجاية · دوام جزئي",
        summary: "بناء وإطلاق منصة متعددة اللغات تخدم أكثر من 1000 محامٍ في المنطقة.",
        highlights: [
          "بنيت وأطلقت بوابة منظمة المحامين لأكثر من 1000 محامٍ في المنطقة بالعربية والفرنسية والإنجليزية.",
          "نظام خلفي بـ Django وSQLite وواجهة Bootstrap: إعلانات فورية وأخبار المجلس والوصول إلى الوثائق.",
        ],
      },
    },
  },
  {
    company: "University Hospital Center Khelil Amrane",
    role: "Data Science Intern",
    start: "May 2023",
    end: "June 2023",
    location: "Béjaïa · Internship",
    summary:
      "Trained CNNs on 1,700 MRI images for neurosurgical decision support, reaching 93% accuracy, and shipped a Django tool around the model.",
    highlights: [
      "Trained CNN models on 1,700 MRI images (+ augmentation) with TensorFlow, achieving 93% accuracy for neurosurgical decision prediction.",
      "Integrated the model into a Django web app as a decision-support tool for medical students.",
    ],
    href: "",
    projects: ["surgical-approach-ai"],
    stack: ["TensorFlow", "Python", "Django", "CNN"],
    translations: {
      fr: {
        role: "Stagiaire en science des données",
        location: "Béjaïa · Stage",
        summary:
          "Entraînement de CNN sur 1 700 images IRM pour l’aide à la décision en neurochirurgie, avec 93 % de précision, puis intégration dans un outil Django.",
        highlights: [
          "J’ai entraîné des modèles CNN sur 1 700 images IRM (avec augmentation) sous TensorFlow, atteignant 93 % de précision pour la prédiction de décisions neurochirurgicales.",
          "J’ai intégré le modèle à une application Django d’aide à la décision pour les étudiants en médecine.",
        ],
      },
      ar: {
        role: "متدرب في علم البيانات",
        location: "بجاية · تدريب",
        summary:
          "درّبت شبكات عصبية التفافية على 1700 صورة رنين مغناطيسي لدعم القرار في جراحة الأعصاب بدقة 93%، ثم دمجتها في أداة مبنية بـ Django.",
        highlights: [
          "درّبت نماذج CNN على 1700 صورة رنين مغناطيسي (مع زيادة البيانات) باستخدام TensorFlow، وبلغت الدقة 93% في التنبؤ بالقرار الجراحي.",
          "دمجت النموذج في تطبيق Django لدعم القرار موجّه لطلبة الطب.",
        ],
      },
    },
  },
  {
    company: "Rival School Béjaïa",
    role: "Coding Instructor",
    start: "April 2023",
    end: "June 2023",
    location: "Béjaïa · Part Time",
    summary: "Taught Python fundamentals and problem-solving techniques to students.",
    highlights: [],
    href: "",
    projects: [],
    stack: ["Python"],
    translations: {
      fr: {
        role: "Formateur en programmation",
        location: "Béjaïa · Temps partiel",
        summary: "Enseignement des bases de Python et des techniques de résolution de problèmes.",
        highlights: [],
      },
      ar: {
        role: "مدرّب برمجة",
        location: "بجاية · دوام جزئي",
        summary: "درّست أساسيات Python وتقنيات حل المشكلات.",
        highlights: [],
      },
    },
  },
];

type ProjectText = { summary: string; intro?: string };

export type Project = ProjectText & {
  title: string;
  year: string;
  tags: string[];
  stack: string[];
  metric?: { label: string; value: string }; // shown on the headline projects only
  href?: string;
  // Real captures only, in `/public/projects`. Never fabricate screenshots.
  video?: string; // short clip (mp4), shown instead of the poster while playing
  videoStart?: number; // second the clip opens on; match it to the poster frame
  poster?: string;
  blendPicture?: boolean; // dark screenshot backdrop can blend with the page
  translations: Translations<ProjectText>;
};

// `summary` is the one-liner on cards and link previews. `intro` opens the
// project page when there is no full case study in case-studies.ts.
export const projects: Project[] = [
  {
    title: "FlowZone",
    summary: "A calm daily planner for people who struggle to focus, where your tasks float down a living river.",
    intro:
      "A calm daily planner for people who struggle to focus. Your tasks float down a living river: pick a few for today, finish one, and the boat sails on. Around it are a focus mode, plain-language capture, a journal, support for quitting a habit, and an AI assistant that stays off until you turn it on.",
    year: "2026",
    tags: ["Personal project", "AI", "Productivity"],
    stack: ["Next.js", "TypeScript", "PostgreSQL", "Drizzle", "WebGL", "AI"],
    href: "https://flowzone-eta.vercel.app/",
    video: "/projects/flowzone.mp4",
    poster: "/projects/flowzone.jpg",
    translations: {
      fr: {
        summary:
          "Un planificateur apaisant pour les personnes qui ont du mal à se concentrer, où les tâches descendent une rivière vivante.",
        intro:
          "Un planificateur apaisant pour les personnes qui ont du mal à se concentrer. Vos tâches descendent une rivière vivante : choisissez-en quelques-unes pour la journée, terminez-en une, et le bateau avance. Autour : un mode concentration, la saisie en langage naturel, un journal, une aide pour arrêter une habitude et un assistant IA qui reste désactivé tant que vous ne l’activez pas.",
      },
      ar: {
        summary: "مخطط يومي هادئ لمن يجدون صعوبة في التركيز، تنساب فيه المهام على نهر حي.",
        intro:
          "مخطط يومي هادئ لمن يجدون صعوبة في التركيز. تنساب مهامك على نهر حي: اختر بعضها لليوم، وأنجز واحدة، فيتقدم القارب. وحوله وضع للتركيز، وإضافة المهام بلغة طبيعية، ودفتر يوميات، ودعم للإقلاع عن العادات، ومساعد ذكاء اصطناعي يبقى متوقفًا حتى تشغّله.",
      },
    },
  },
  {
    title: "Voteer Platform",
    summary:
      "A distributed voting platform powered by a Spring Boot backend for multiple frontend experiences.",
    year: "2024",
    tags: ["Product", "Backend"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "AWS", "Hazelcast"],
    metric: { label: "concurrent users", value: "100+" },
    href: "https://voteer.com",
    video: "/projects/voteer.mp4",
    poster: "/projects/voteer-poster.jpg",
    translations: {
      fr: { summary: "Une plateforme de vote distribuée, basée sur Spring Boot et plusieurs interfaces." },
      ar: { summary: "منصة تصويت موزعة تعتمد على Spring Boot وتخدم واجهات متعددة." },
    },
  },
  {
    title: "MyStay",
    summary: "Guest-service and hotel management for a 5-star beachfront hotel in Béjaïa.",
    intro:
      "Hotel management and guest service platform for a 5-star beachfront property in Béjaïa — three-role access (admin, staff, guest), in-app check-in and check-out, live order tracking, and an interface in English, French and Arabic.",
    year: "2024",
    tags: ["Product", "Web"],
    stack: ["Next.js", "TypeScript", "Supabase", "Tailwind"],
    href: "https://mystay.website",
    video: "/projects/mystay.mp4",
    poster: "/projects/mystay-poster.jpg",
    translations: {
      fr: {
        summary: "Services aux clients et gestion d’un hôtel 5 étoiles en bord de mer à Béjaïa.",
        intro:
          "Plateforme de gestion hôtelière et de services aux clients pour un hôtel 5 étoiles en bord de mer à Béjaïa : trois rôles (administration, personnel, client), arrivée et départ dans l’application, suivi des commandes en direct et interface en anglais, français et arabe.",
      },
      ar: {
        summary: "خدمة النزلاء وإدارة فندق خمس نجوم على شاطئ بجاية.",
        intro:
          "منصة لإدارة الفندق وخدمة النزلاء في فندق خمس نجوم على شاطئ بجاية: ثلاثة أدوار (الإدارة والموظفون والنزلاء)، وتسجيل الدخول والمغادرة من التطبيق، وتتبّع الطلبات لحظة بلحظة، وواجهة بالإنجليزية والفرنسية والعربية.",
      },
    },
  },
  {
    title: "Original Gym",
    summary: "A gym's website in Akbou, with an AI coach that answers visitors, and the admin behind it: members, check-ins and revenue.",
    intro:
      "Website and member management for a gym in Akbou. Visitors find the prices, the weekly schedule and an AI coach that answers their questions. Behind it, the owner signs members up, checks them in by name, code or phone, sees which memberships are about to run out, and follows revenue and attendance. Prices, classes, coaches, photos and announcements are all edited from the same admin.",
    year: "2026",
    tags: ["Product", "Web", "AI"],
    stack: ["Next.js", "TypeScript", "PostgreSQL", "Prisma", "Tailwind", "Mistral"],
    href: "https://original-gym-akbou.vercel.app",
    // Made by scripts/gym-video from the real app, with fictional members.
    video: "/projects/original-gym-window.mp4",
    poster: "/projects/original-gym-window-poster.jpg",
    translations: {
      fr: {
        summary:
          "Le site d’une salle de sport à Akbou, avec un coach IA qui répond aux visiteurs, et son administration : membres, pointages et revenus.",
        intro:
          "Site web et gestion des membres pour une salle de sport à Akbou. Les visiteurs y trouvent les tarifs, le planning de la semaine et un coach IA qui répond à leurs questions. Côté gérant : inscrire un membre, le pointer par nom, code ou téléphone, voir les abonnements qui arrivent à échéance, et suivre les revenus et la fréquentation. Tarifs, cours, coachs, photos et annonces se modifient depuis la même administration.",
      },
      ar: {
        summary: "موقع قاعة رياضية في أقبو، مع مدرب بالذكاء الاصطناعي يجيب الزوار، ولوحة إدارة للأعضاء والحضور والمداخيل.",
        intro:
          "موقع وإدارة أعضاء لقاعة رياضية في أقبو. يجد الزوار الأسعار وبرنامج الأسبوع ومدربًا بالذكاء الاصطناعي يجيب عن أسئلتهم. أما صاحب القاعة فيسجّل الأعضاء، ويثبت حضورهم بالاسم أو الرمز أو الهاتف، ويرى الاشتراكات التي توشك على الانتهاء، ويتابع المداخيل والحضور. وتُعدَّل الأسعار والحصص والمدربون والصور والإعلانات من لوحة الإدارة نفسها.",
      },
    },
  },
  {
    title: "EimaraCo",
    summary: "One place to run a shared residence: charges, repairs, votes and bookings, on the web for managers and on mobile for residents.",
    year: "2026",
    tags: ["Product", "PWA"],
    stack: ["Laravel", "MySQL", "Flutter", "React", "Redis", "AI"],
    href: "https://eimaraco.com/nouveau",
    video: "/projects/eimaraco.mp4",
    poster: "/projects/eimaraco-poster.jpg",
    translations: {
      fr: { summary: "Toute la vie d’une résidence au même endroit : charges, interventions, votes et réservations, sur le web pour les gestionnaires et sur mobile pour les résidents." },
      ar: { summary: "كل ما يخص الإقامة في مكان واحد: الرسوم والتدخلات والتصويت والحجوزات، على الويب للمسيّرين وعلى الهاتف للسكان." },
    },
  },
  {
    title: "Sila",
    summary: "Explore developments and land on a map, then choose an apartment and take a 3D tour.",
    year: "2026",
    tags: ["Product", "Real estate"],
    stack: ["React", "Vite", "Leaflet", "Three.js", "NestJS", "MongoDB"],
    href: "https://sila.globalimmobejaia.com",
    video: "/projects/sila.mp4",
    poster: "/projects/sila-poster.jpg",
    translations: {
      fr: { summary: "Repérez des programmes immobiliers et des terrains sur la carte, puis choisissez un appartement et visitez-le en 3D." },
      ar: { summary: "اعثر على المشاريع العقارية والأراضي على الخريطة، واستكشف المباني وتجول داخل الشقق بتقنية ثلاثية الأبعاد." },
    },
  },
  {
    title: "Surgical Approach AI",
    summary: "My master's thesis: neural networks that read an MRI scan and suggest how to reach a tumour at the base of the skull.",
    year: "2023",
    tags: ["Master's thesis", "AI", "Healthcare"],
    stack: ["TensorFlow", "Python", "Django"],
    // Drawn by scripts/thesis-video: no patient's images, and the thesis's own figures.
    video: "/projects/surgical-approach.mp4",
    videoStart: 1.5,
    poster: "/projects/surgical-approach-poster.jpg",
    translations: {
      fr: { summary: "Mon mémoire de master : des réseaux de neurones qui lisent une IRM et proposent la voie d’abord d’une tumeur à la base du crâne." },
      ar: { summary: "مذكرة الماستر: شبكات عصبية تقرأ صورة الرنين المغناطيسي وتقترح طريقة الوصول الجراحي إلى ورم في قاعدة الجمجمة." },
    },
  },
  {
    title: "Esprit Livre",
    summary:
      "Mobile-first bookstore for an Algerian retailer, in French and English.",
    intro:
      "Mobile-first bookstore platform for an Algerian retailer — full catalog browsing, search, filters, secure checkout, and an admin panel for books, orders, and analytics. Available in French and English.",
    year: "2024",
    tags: ["Product", "E-commerce"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "React", "Tailwind"],
    href: "https://espritlivre.com",
    video: "/projects/esprit-livre.mp4",
    poster: "/projects/esprit-livre-poster.jpg",
    translations: {
      fr: {
        summary:
          "Librairie en ligne pensée pour le mobile, pour un commerçant algérien, en français et en anglais.",
        intro:
          "Librairie en ligne pensée pour le mobile, pour un commerçant algérien : catalogue complet, recherche, filtres, paiement sécurisé et administration des livres, commandes et statistiques. En français et en anglais.",
      },
      ar: {
        summary: "متجر كتب مصمم للهاتف أولًا لبائع جزائري، بالفرنسية والإنجليزية.",
        intro:
          "متجر كتب مصمم للهاتف أولًا لبائع جزائري: فهرس كامل وبحث وتصفية ودفع آمن ولوحة لإدارة الكتب والطلبات والإحصاءات. متاح بالفرنسية والإنجليزية.",
      },
    },
  },
  {
    title: "Orkestra",
    summary: "An operational cockpit unifying broker workflows and business systems.",
    year: "2025",
    tags: ["Product", "AI", "B2B"],
    stack: ["Next.js", "TypeScript", "Mistral", "Odoo", "BrokerStar", "Infomaniak"],
    metric: { label: "data sync", value: "every 3 min" },
    href: "https://orkestra-cockpit.vercel.app",
    video: "/projects/orkestra-cockpit.mp4",
    poster: "/projects/orkestra-cockpit-poster.jpg",
    translations: {
      fr: { summary: "Un cockpit métier réunissant les outils et processus des courtiers." },
      ar: { summary: "لوحة موحدة لعمليات الوسطاء وأنظمة الأعمال." },
    },
  },
  {
    title: "Wedey",
    summary:
      "AI-assisted recruitment, connecting candidate workflows, company teams, and product intelligence.",
    year: "2026",
    tags: ["Product", "AI", "SaaS"],
    stack: ["Next.js", "TypeScript", "Supabase", "PostgreSQL", "AI"],
    metric: { label: "tenants", value: "80+" },
    href: "https://wedey.ai",
    video: "/projects/wedey-window.mp4",
    poster: "/projects/wedey-window-poster.jpg",
    translations: {
      fr: { summary: "Le recrutement assisté par l’IA, au service des candidats et des équipes." },
      ar: { summary: "توظيف مدعوم بالذكاء الاصطناعي يربط المرشحين وفرق العمل." },
    },
  },
  {
    title: "IDS Delivery Management",
    summary:
      "Delivery platform for a Canadian logistics company, with proof-of-delivery photos and geolocation.",
    intro:
      "End-to-end delivery platform for a Canadian logistics company — proof-of-delivery photos, automatic geolocation per transaction, and a management dashboard with monthly statistics and Excel export.",
    year: "2024",
    tags: ["Product", "Full-stack"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "React", "React Native", "Tailwind"],
    metric: { label: "pharmacies onboarded", value: "100+" },
    href: "https://idslivraisonexpress.com",
    video: "/projects/ids-delivery.mp4",
    poster: "/projects/ids-delivery-poster.jpg",
    translations: {
      fr: {
        summary:
          "Plateforme de livraison pour une entreprise de logistique canadienne, avec preuve photo et géolocalisation.",
        intro:
          "Plateforme de livraison complète pour une entreprise de logistique canadienne : preuve de livraison en photo, géolocalisation automatique de chaque opération et tableau de bord avec statistiques mensuelles et export Excel.",
      },
      ar: {
        summary: "منصة توصيل لشركة لوجستية كندية، مع إثبات التسليم بالصور وتحديد الموقع.",
        intro:
          "منصة توصيل متكاملة لشركة لوجستية كندية: إثبات التسليم بالصور، وتحديد تلقائي لموقع كل عملية، ولوحة إدارة بإحصاءات شهرية وتصدير إلى Excel.",
      },
    },
  },
  {
    title: "Barreau de Béjaïa",
    summary: "Portal for 1,000+ regional lawyers: announcements, council updates, documents.",
    intro:
      "Official web portal for 1,000+ regional lawyers — real-time announcements, council updates, and downloadable document forms. Multilingual (Arabic, French, English) with a responsive Bootstrap frontend.",
    year: "2023",
    tags: ["Product", "Web"],
    stack: ["Django", "Python", "SQLite", "Bootstrap"],
    metric: { label: "lawyers served", value: "1k+" },
    video: "/projects/barreau-app.mp4",
    poster: "/projects/barreau-app-poster.jpg",
    translations: {
      fr: {
        summary:
          "Portail pour plus de 1 000 avocats de la région : annonces, actualités du conseil et documents.",
        intro:
          "Portail officiel pour plus de 1 000 avocats de la région : annonces en temps réel, actualités du conseil et formulaires à télécharger. En arabe, français et anglais, avec une interface Bootstrap adaptative.",
      },
      ar: {
        summary: "بوابة لأكثر من 1000 محامٍ في المنطقة: إعلانات وأخبار المجلس ووثائق.",
        intro:
          "البوابة الرسمية لأكثر من 1000 محامٍ في المنطقة: إعلانات فورية وأخبار المجلس ونماذج وثائق قابلة للتحميل. متاحة بالعربية والفرنسية والإنجليزية بواجهة متجاوبة.",
      },
    },
  },
];

/** Slugs of the two projects shown full-width at the top of the home page. */
export const headline = ["flowzone", "voteer-platform"];

type DegreeText = { institution: string; degree: string };

export type Education = DegreeText & {
  start: string;
  end: string;
  thesis?: string;
  translations: Translations<DegreeText>;
};

export const education: Education[] = [
  {
    institution: "Abderrahmane Mira University, Béjaïa",
    degree: "Master of Artificial Intelligence",
    start: "Sept 2021",
    end: "July 2023",
    thesis: "Deep Learning–based prediction of petrous tumour surgical approach.",
    translations: {
      fr: { institution: "Université Abderrahmane Mira, Béjaïa", degree: "Master en intelligence artificielle" },
      ar: { institution: "جامعة عبد الرحمن ميرة، بجاية", degree: "ماستر في الذكاء الاصطناعي" },
    },
  },
  {
    institution: "Abderrahmane Mira University, Béjaïa",
    degree: "Bachelor of Computer Science",
    start: "Sept 2018",
    end: "May 2021",
    translations: {
      fr: { institution: "Université Abderrahmane Mira, Béjaïa", degree: "Licence en informatique" },
      ar: { institution: "جامعة عبد الرحمن ميرة، بجاية", degree: "ليسانس في الإعلام الآلي" },
    },
  },
];

export const stack = [
  "Java",
  "Spring Boot",
  "TypeScript",
  "React",
  "Next.js",
  "Python",
  "Django",
  "Node",
  "PostgreSQL",
  "AWS",
  "Docker",
  "Tailwind",
  "Framer Motion",
];

// Skills grouped by layer. `lead` is the tool I reach for first in that layer.
// Layer names and one-line descriptions live with the page translations.
export const skillLayers: { lead: string; tools: string[] }[] = [
  { lead: "Next.js", tools: ["React", "TypeScript", "Tailwind", "Framer Motion", "React Native", "PWA", "i18n / RTL"] },
  { lead: "Spring Boot", tools: ["Java", "Node", "Django", "Python", "REST APIs"] },
  { lead: "Claude / Codex", tools: ["LLM integration", "Mistral", "TensorFlow", "Python automation"] },
  { lead: "PostgreSQL", tools: ["Supabase", "Redis", "Hazelcast", "SQLite"] },
  { lead: "AWS", tools: ["Docker", "CI/CD", "Staging environments", "Observability"] },
];

/** An entry in the page's language. Untranslated or emptied fields fall back to English. */
export function localize<T extends { translations: Translations<object> }>(item: T, lang: "en" | "fr" | "ar"): T {
  if (lang === "en") return item;
  const filled = Object.entries(item.translations[lang]).filter(([, v]) => v?.length);
  return { ...item, ...Object.fromEntries(filled) };
}
