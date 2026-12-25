// Full case studies, one per language, plus the slug every project page lives at.
// Projects without an entry here get a short page built from their `intro`.

import type { Lang } from "./i18n";

export type StudyText = {
  eyebrow: string;
  context: string;
  challenge: string;
  approach: string[];
  result: string;
  reflection: string;
  nodes: string[];
};

export type CaseStudy = Record<Lang, StudyText> & {
  slug: string;
  title: string;
  edges: [number, number][]; // which nodes connect, by position
};

export const caseStudies: CaseStudy[] = [
  {
    slug: "voteer-platform",
    title: "Voteer Platform",
    edges: [[0, 1], [1, 2], [1, 3], [1, 4]],
    en: {
      eyebrow: "Distributed systems · Civic infrastructure",
      context: "A legal voting platform with multiple frontends sharing a single Java and Spring Boot backend.",
      challenge: "Serve simultaneous voting flows reliably, without allowing caching or infrastructure changes to compromise consistency.",
      approach: [
        "Java / Spring Boot services with PostgreSQL as the durable system of record.",
        "Hazelcast distributed caching for read-heavy operations, while vote submission remains authoritative.",
        "AWS deployment work spanning an Ireland-to-Paris migration and a dedicated staging environment.",
        "Real-time interactions and operational performance testing as part of the engineering workflow.",
      ],
      result: "A production voting platform supporting five frontend applications.",
      reflection: "High-throughput systems earn trust through predictable behavior, explicit boundaries, and observable deployments—not by adding infrastructure for its own sake.",
      nodes: ["5 frontend apps", "Spring Boot API", "PostgreSQL", "Hazelcast", "AWS infrastructure"],
    },
    fr: {
      eyebrow: "Systèmes distribués · Infrastructure civique",
      context: "Une plateforme de vote légal dont plusieurs interfaces partagent un seul backend Java et Spring Boot.",
      challenge: "Traiter des votes simultanés de façon fiable, sans que le cache ou les changements d’infrastructure compromettent la cohérence.",
      approach: [
        "Des services Java / Spring Boot, avec PostgreSQL comme source de référence durable.",
        "Un cache distribué Hazelcast pour les lectures fréquentes, tandis que l’enregistrement des votes reste la référence.",
        "Un déploiement AWS comprenant une migration de l’Irlande vers Paris et un environnement de préproduction dédié.",
        "Des interactions en temps réel et des tests de performance intégrés au travail d’ingénierie.",
      ],
      result: "Une plateforme de vote en production, au service de cinq applications clientes.",
      reflection: "Un système à fort trafic gagne la confiance par un comportement prévisible, des limites explicites et des déploiements observables, pas en empilant de l’infrastructure.",
      nodes: ["5 applications clientes", "API Spring Boot", "PostgreSQL", "Hazelcast", "Infrastructure AWS"],
    },
    ar: {
      eyebrow: "أنظمة موزعة · بنية تحتية مدنية",
      context: "منصة تصويت قانونية تتشارك واجهاتها المتعددة نظامًا خلفيًا واحدًا مبنيًا بـ Java وSpring Boot.",
      challenge: "معالجة عمليات تصويت متزامنة بموثوقية، دون أن يؤثر التخزين المؤقت أو تغييرات البنية التحتية في اتساق البيانات.",
      approach: [
        "خدمات Java / Spring Boot مع PostgreSQL مرجعًا دائمًا للبيانات.",
        "تخزين مؤقت موزع بـ Hazelcast للعمليات كثيفة القراءة، مع بقاء تسجيل الأصوات هو المرجع.",
        "نشر على AWS شمل النقل من أيرلندا إلى باريس وبيئة اختبار مخصصة قبل الإنتاج.",
        "تفاعلات فورية واختبارات أداء ضمن سير العمل الهندسي.",
      ],
      result: "منصة تصويت قيد الإنتاج تخدم خمسة تطبيقات.",
      reflection: "تكسب الأنظمة عالية الحمل الثقة بسلوك متوقع وحدود واضحة وعمليات نشر قابلة للمراقبة، لا بإضافة بنية تحتية لمجرد الإضافة.",
      nodes: ["5 تطبيقات", "واجهة Spring Boot", "PostgreSQL", "Hazelcast", "بنية AWS"],
    },
  },
  {
    slug: "wedey",
    title: "Wedey",
    edges: [[0, 1], [1, 2], [1, 3]],
    en: {
      eyebrow: "AI products · Recruitment workflows",
      context: "A recruitment product bringing employer workflows, candidate matching, and AI-assisted screening into one application.",
      challenge: "Make several user roles and data-heavy processes feel like one coherent product.",
      approach: [
        "Next.js and TypeScript for the product interface and application layer.",
        "Supabase and PostgreSQL for the relational data model.",
        "Flows for jobs, organizations, candidate discovery, and onboarding.",
        "AI-assisted features integrated into structured product workflows rather than bolted onto an unrelated chat interface.",
      ],
      result: "An end-to-end application and interactive onboarding experience.",
      reflection: "AI is most useful when connected to clear domain models, explicit user decisions, and explainable outcomes.",
      nodes: ["Recruiter interface", "Next.js application", "Supabase / PostgreSQL", "AI screening"],
    },
    fr: {
      eyebrow: "Produits IA · Recrutement",
      context: "Un produit de recrutement qui réunit les processus des employeurs, la mise en relation et la présélection assistée par IA dans une seule application.",
      challenge: "Faire de plusieurs rôles et de processus riches en données un seul produit cohérent.",
      approach: [
        "Next.js et TypeScript pour l’interface et la couche applicative.",
        "Supabase et PostgreSQL pour le modèle de données relationnel.",
        "Des parcours pour les offres, les organisations, la recherche de candidats et l’accueil.",
        "Des fonctions d’IA intégrées à des processus structurés, plutôt qu’ajoutées dans un chat sans rapport.",
      ],
      result: "Une application complète et un parcours d’accueil interactif.",
      reflection: "L’IA est la plus utile quand elle s’appuie sur des modèles métier clairs, des décisions explicites et des résultats explicables.",
      nodes: ["Interface recruteur", "Application Next.js", "Supabase / PostgreSQL", "Présélection par IA"],
    },
    ar: {
      eyebrow: "منتجات الذكاء الاصطناعي · التوظيف",
      context: "منتج توظيف يجمع مهام أصحاب العمل ومطابقة المرشحين والفرز المدعوم بالذكاء الاصطناعي في تطبيق واحد.",
      challenge: "تحويل أدوار متعددة وعمليات كثيفة البيانات إلى منتج واحد متماسك.",
      approach: [
        "Next.js وTypeScript للواجهة وطبقة التطبيق.",
        "Supabase وPostgreSQL لنموذج البيانات العلائقي.",
        "مسارات للوظائف والمؤسسات واكتشاف المرشحين وتهيئة المستخدمين.",
        "ميزات ذكاء اصطناعي مدمجة في مسارات عمل منظمة، لا مضافة إلى واجهة دردشة منفصلة.",
      ],
      result: "تطبيق متكامل وتجربة تهيئة تفاعلية.",
      reflection: "يكون الذكاء الاصطناعي أنفع حين يرتبط بنماذج عمل واضحة وقرارات صريحة من المستخدم ونتائج قابلة للتفسير.",
      nodes: ["واجهة مسؤول التوظيف", "تطبيق Next.js", "Supabase / PostgreSQL", "فرز بالذكاء الاصطناعي"],
    },
  },
  {
    slug: "orkestra",
    title: "Orkestra",
    edges: [[0, 1], [1, 2], [1, 3], [1, 4]],
    en: {
      eyebrow: "Enterprise software · AI operations",
      context: "A broker operations cockpit connecting insurance workflows with existing business systems.",
      challenge: "Reduce fragmentation across broker tools while keeping source-system ownership and data boundaries clear.",
      approach: [
        "A TypeScript / Next.js interface centered around operational priorities.",
        "Integration surfaces for BrokerStar and Odoo.",
        "AI-assisted workflows described publicly for renewals, payments, and reporting.",
        "Hosting and data-governance considerations tailored to the product's Swiss context.",
      ],
      result: "An integrated product concept with public-facing demonstrations.",
      reflection: "Useful automation starts with a reliable source of truth and an explicit handoff from assistance to action.",
      nodes: ["Broker workspace", "Next.js cockpit", "BrokerStar", "Odoo", "AI workflows"],
    },
    fr: {
      eyebrow: "Logiciel d’entreprise · Opérations IA",
      context: "Un cockpit pour courtiers qui relie les processus d’assurance aux systèmes existants.",
      challenge: "Réduire la dispersion des outils des courtiers tout en gardant claires la propriété des systèmes sources et les limites des données.",
      approach: [
        "Une interface TypeScript / Next.js centrée sur les priorités opérationnelles.",
        "Des points d’intégration pour BrokerStar et Odoo.",
        "Des processus assistés par IA, présentés publiquement, pour les renouvellements, les paiements et les rapports.",
        "Un hébergement et une gouvernance des données adaptés au contexte suisse du produit.",
      ],
      result: "Un concept de produit intégré, avec des démonstrations publiques.",
      reflection: "Une automatisation utile commence par une source fiable et un passage explicite de l’assistance à l’action.",
      nodes: ["Espace courtier", "Cockpit Next.js", "BrokerStar", "Odoo", "Processus IA"],
    },
    ar: {
      eyebrow: "برمجيات المؤسسات · عمليات الذكاء الاصطناعي",
      context: "لوحة تشغيل للوسطاء تربط عمليات التأمين بأنظمة الأعمال القائمة.",
      challenge: "تقليل تشتت أدوات الوسطاء مع إبقاء ملكية الأنظمة المصدر وحدود البيانات واضحة.",
      approach: [
        "واجهة TypeScript / Next.js تتمحور حول الأولويات التشغيلية.",
        "نقاط تكامل مع BrokerStar وOdoo.",
        "مسارات عمل بمساعدة الذكاء الاصطناعي، معروضة علنًا، للتجديدات والمدفوعات والتقارير.",
        "استضافة وحوكمة بيانات تراعي السياق السويسري للمنتج.",
      ],
      result: "تصور لمنتج متكامل مع عروض متاحة للجمهور.",
      reflection: "تبدأ الأتمتة المفيدة بمصدر موثوق للحقيقة وانتقال صريح من المساعدة إلى التنفيذ.",
      nodes: ["مساحة الوسيط", "لوحة Next.js", "BrokerStar", "Odoo", "مسارات الذكاء الاصطناعي"],
    },
  },
  {
    slug: "sila",
    title: "Sila",
    edges: [[0, 1], [1, 2], [1, 3]],
    en: {
      eyebrow: "Real estate · Discovery",
      context: "A real-estate platform connecting property projects, listings and interested clients. The video starts in the real app, then moves into a cinematic WebGL scene I built for this video from the platform’s own model of Résidence AURA.",
      challenge: "Organize diverse property information into intuitive browsing and discovery flows.",
      approach: [
        "Project and apartment discovery interfaces.",
        "Map-driven exploration of land and listings.",
        "Content publishing through events and articles.",
        "Responsive design for multiple visitor journeys.",
      ],
      result: "Visitors can browse apartments, land and developments on a map in multiple languages.",
      reflection: "Discovery works when information architecture helps people compare choices without friction.",
      nodes: ["Visitors", "Property interface", "Project data", "Map and discovery"],
    },
    fr: {
      eyebrow: "Immobilier · Recherche",
      context: "Une plateforme immobilière qui met en relation projets, annonces et clients intéressés. La vidéo commence dans la vraie application, puis passe à une scène WebGL cinématographique que j’ai créée pour cette vidéo à partir de la maquette de la Résidence AURA utilisée par la plateforme.",
      challenge: "Organiser des informations immobilières variées en parcours de recherche intuitifs.",
      approach: [
        "Des interfaces pour découvrir les projets et les appartements.",
        "Une exploration des terrains et des annonces sur la carte.",
        "La publication d’événements et d’articles.",
        "Une interface adaptée aux différents parcours et écrans.",
      ],
      result: "Les visiteurs parcourent appartements, terrains et programmes sur une carte, en plusieurs langues.",
      reflection: "Une recherche fonctionne quand l’organisation de l’information aide à comparer sans effort.",
      nodes: ["Visiteurs", "Interface immobilière", "Données des projets", "Carte et recherche"],
    },
    ar: {
      eyebrow: "العقارات · الاستكشاف",
      context: "منصة عقارية تربط المشاريع والإعلانات بالعملاء المهتمين. يبدأ الفيديو داخل التطبيق الحقيقي، ثم ينتقل إلى مشهد WebGL سينمائي أنجزته لهذا الفيديو انطلاقًا من مجسّم إقامة AURA المستخدم في المنصة.",
      challenge: "تنظيم معلومات عقارية متنوعة في مسارات تصفح واستكشاف سهلة.",
      approach: [
        "واجهات لاستكشاف المشاريع والشقق.",
        "تصفح الأراضي والإعلانات عبر الخريطة.",
        "نشر المحتوى من خلال الفعاليات والمقالات.",
        "تصميم متجاوب يناسب مسارات الزوار المختلفة.",
      ],
      result: "يستطيع الزوار تصفح الشقق والأراضي والمشاريع على الخريطة بعدة لغات.",
      reflection: "ينجح الاستكشاف حين يساعد تنظيم المعلومات الناس على المقارنة بلا عناء.",
      nodes: ["الزوار", "واجهة العقارات", "بيانات المشاريع", "الخريطة والاستكشاف"],
    },
  },
  {
    slug: "eimaraco",
    title: "EimaraCo",
    edges: [[0, 1], [1, 2], [1, 3]],
    en: {
      eyebrow: "Property technology · Resident services",
      context: "EimaraCo runs the daily life of a shared residence. Managers follow charges, repairs, general assemblies and bookings from a web dashboard. Residents pay, vote, report problems and book shared spaces from a mobile app.",
      challenge: "Bring services, communication and administrative workflows into a single understandable product.",
      approach: [
        "An installable web portal for managers and a Flutter app for residents.",
        "Charges and repairs tracked from the first request to the final payment.",
        "General assemblies with votes and video calls, plus messaging, a notice board and bookings.",
        "An AI activity report that tells managers what needs attention, and an assistant that answers visitors’ questions on the public site.",
      ],
      result: "Managers see at a glance who has paid, what is being repaired and how a vote is going, while residents follow it all from their phone.",
      reflection: "Software for shared spaces should privilege accountability and clarity over complicated dashboards.",
      nodes: ["Residents’ app", "Residence data", "Manager portal", "AI assistance"],
    },
    fr: {
      eyebrow: "Technologie immobilière · Services aux résidents",
      context: "EimaraCo gère la vie quotidienne d’une résidence. Les gestionnaires suivent les charges, les interventions, les assemblées générales et les réservations depuis un tableau de bord web. Les résidents paient, votent, signalent un problème et réservent les espaces communs depuis une application mobile.",
      challenge: "Réunir services, communication et tâches administratives dans un seul produit facile à comprendre.",
      approach: [
        "Un portail web installable pour les gestionnaires et une application Flutter pour les résidents.",
        "Des charges et des interventions suivies de la première demande au dernier paiement.",
        "Des assemblées générales avec votes et visioconférence, une messagerie, un tableau d’affichage et des réservations.",
        "Un rapport d’activité par IA qui indique aux gestionnaires quoi traiter, et un assistant qui répond aux visiteurs du site public.",
      ],
      result: "Les gestionnaires voient d’un coup d’œil qui a payé, ce qui est en réparation et où en est un vote ; les résidents suivent tout depuis leur téléphone.",
      reflection: "Un logiciel pour des espaces partagés doit privilégier la responsabilité et la clarté plutôt que des tableaux de bord compliqués.",
      nodes: ["Application des résidents", "Données de la résidence", "Portail du gestionnaire", "Assistance par IA"],
    },
    ar: {
      eyebrow: "التقنية العقارية · خدمات السكان",
      context: "تدير EimaraCo الحياة اليومية للإقامة. يتابع المسيّرون الرسوم والتدخلات والجمعيات العامة والحجوزات من لوحة تحكم على الويب، ويدفع السكان ويصوّتون ويبلّغون عن الأعطال ويحجزون المساحات المشتركة من تطبيق على الهاتف.",
      challenge: "جمع الخدمات والتواصل والمهام الإدارية في منتج واحد يسهل فهمه.",
      approach: [
        "بوابة ويب قابلة للتثبيت للمسيّرين وتطبيق Flutter للسكان.",
        "متابعة الرسوم والتدخلات من أول طلب إلى آخر دفعة.",
        "جمعيات عامة مع التصويت ومكالمات الفيديو، ومراسلة ولوحة إعلانات وحجوزات.",
        "تقرير نشاط بالذكاء الاصطناعي يوضح للمسيّرين ما يجب معالجته، ومساعد يجيب عن أسئلة زوار الموقع العام.",
      ],
      result: "يرى المسيّر بنظرة واحدة من دفع وما يجري إصلاحه وكيف يسير التصويت، ويتابع السكان كل ذلك من هواتفهم.",
      reflection: "ينبغي لبرمجيات المساحات المشتركة أن تقدّم المسؤولية والوضوح على لوحات المتابعة المعقدة.",
      nodes: ["تطبيق السكان", "بيانات الإقامة", "بوابة المسيّر", "مساعدة بالذكاء الاصطناعي"],
    },
  },
  {
    slug: "surgical-approach-ai",
    title: "Surgical Approach AI",
    edges: [[0, 1], [1, 2], [2, 3]],
    en: {
      eyebrow: "Deep learning · Neurosurgery",
      context: "Some tumours grow beside the petrous bone, deep at the base of the skull. My master’s thesis, written with a fellow student during an internship at the Béjaïa university hospital, trains neural networks to suggest the way in from an MRI scan: transpetrosal, through that bone, or combined, through the skull as well.",
      challenge: "Teach a network a choice that takes a neurosurgeon years of practice, with only 709 labelled scans to learn from.",
      approach: [
        "A Django tool where a neurosurgeon sorted open MRI scans one by one: 436 transpetrosal and 273 combined.",
        "Transfer learning in TensorFlow with VGG16, DenseNet121 and InceptionV3, tried first on a public set of 7,023 brain scans.",
        "Rotations, zooms, shifts and changes of brightness to stretch a small dataset, with 20% of the scans kept aside for testing.",
        "A quiz in the same web app: choose an approach for a scan, then compare your answer with the model’s.",
      ],
      result: "On the scans kept aside, DenseNet121 and InceptionV3 chose the right approach 92% of the time, and VGG16 90%. Residents and students can practise the same decision in the web app.",
      reflection: "With so few scans, more labelled cases would help more than a bigger network.",
      nodes: ["Labelled MRI scans", "Three neural networks", "Suggested approach", "Quiz for residents"],
    },
    fr: {
      eyebrow: "Apprentissage profond · Neurochirurgie",
      context: "Certaines tumeurs se développent près du rocher, un os situé à la base du crâne. Mon mémoire de master, réalisé en binôme pendant un stage au CHU de Béjaïa, entraîne des réseaux de neurones à proposer la voie d’abord à partir d’une IRM : transpétreuse, à travers cet os, ou combinée, en passant aussi par le crâne.",
      challenge: "Apprendre à un réseau un choix qui demande des années de pratique à un neurochirurgien, avec seulement 709 images étiquetées.",
      approach: [
        "Un outil Django dans lequel un neurochirurgien a trié des IRM en accès libre une par une : 436 transpétreuses et 273 combinées.",
        "Un apprentissage par transfert sous TensorFlow avec VGG16, DenseNet121 et InceptionV3, testé d’abord sur un jeu public de 7 023 IRM du cerveau.",
        "Des rotations, zooms, décalages et variations de luminosité pour enrichir un petit jeu de données, dont 20 % des images sont réservées au test.",
        "Un quiz dans la même application web : choisir une voie d’abord pour une IRM, puis comparer sa réponse à celle du modèle.",
      ],
      result: "Sur les images réservées au test, DenseNet121 et InceptionV3 ont choisi la bonne voie d’abord dans 92 % des cas, et VGG16 dans 90 %. Résidents et étudiants peuvent s’exercer à la même décision dans l’application web.",
      reflection: "Avec si peu d’images, davantage de cas étiquetés aiderait plus qu’un réseau plus grand.",
      nodes: ["IRM étiquetées", "Trois réseaux de neurones", "Voie d’abord proposée", "Quiz pour les résidents"],
    },
    ar: {
      eyebrow: "التعلم العميق · جراحة الأعصاب",
      context: "تنمو بعض الأورام قرب العظم الصخري في عمق قاعدة الجمجمة. في مذكرة الماستر، التي أنجزتها مع زميل دراسة خلال تدريب في المستشفى الجامعي ببجاية، ندرّب شبكات عصبية على اقتراح طريقة الوصول الجراحي انطلاقًا من صورة رنين مغناطيسي: عبر العظم الصخري، أو بطريقة مدمجة تمر عبر الجمجمة أيضًا.",
      challenge: "تعليم شبكة عصبية قرارًا يحتاج جراح الأعصاب إلى سنوات من الممارسة لإتقانه، بـ 709 صور مصنّفة فقط.",
      approach: [
        "أداة مبنية بـ Django صنّف فيها جراح أعصاب صور رنين مغناطيسي مفتوحة المصدر واحدة تلو الأخرى: 436 عبر العظم الصخري و273 بالطريقة المدمجة.",
        "تعلم بالنقل في TensorFlow باستخدام VGG16 وDenseNet121 وInceptionV3، جُرّب أولًا على مجموعة عامة من 7023 صورة للدماغ.",
        "تدوير وتكبير وإزاحة وتغيير في الإضاءة لإثراء مجموعة بيانات صغيرة، مع تخصيص 20% من الصور للاختبار.",
        "اختبار تفاعلي في تطبيق الويب نفسه: اختر طريقة الوصول المناسبة لصورة، ثم قارن إجابتك بإجابة النموذج.",
      ],
      result: "على الصور المخصصة للاختبار، اختار DenseNet121 وInceptionV3 الطريقة الصحيحة في 92% من الحالات، وVGG16 في 90%. ويمكن للأطباء المقيمين والطلبة التدرب على القرار نفسه في تطبيق الويب.",
      reflection: "مع هذا العدد القليل من الصور، تفيد زيادة الحالات المصنّفة أكثر من شبكة أكبر.",
      nodes: ["صور رنين مصنّفة", "ثلاث شبكات عصبية", "الطريقة المقترحة", "اختبار للأطباء المقيمين"],
    },
  },
];

export const projectSlug = (title: string) =>
  caseStudies.find((s) => s.title === title)?.slug ??
  title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const caseStudy = (slug: string) => caseStudies.find((s) => s.slug === slug);
