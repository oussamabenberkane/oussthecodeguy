"use client";

import Image from "next/image";
import Link from "next/link";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { education, experience, profile, projects, stack } from "@/lib/portfolio";
import { projectSlug } from "@/lib/case-studies";
import { getTrackIds, initTracking, trackSection } from "@/lib/track";
import "./portfolio2.css";

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--p2-serif" });
const body = Geist({ subsets: ["latin"], variable: "--p2-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--p2-mono" });

type Lang = "en" | "fr" | "ar";
type Theme = "dark" | "light";
type Message = { role: "user" | "assistant"; content: string };
const translations = {
  en: {
    nav: ["Work", "Systems", "Journey", "About", "Contact"],
    eyebrow: "SOFTWARE ENGINEER & PRODUCT BUILDER",
    headingA: "Engineering", headingB: "ideas into", headingC: "reality.",
    heroText: "I’m Oussama Benberkane. I build intelligent products and scalable systems at the intersection of software, cloud and AI.",
    available: "Open to conversations", seeWork: "Explore my work", talk: "Let's talk",
    scroll: "SCROLL TO EXPLORE", projectsLabel: "01 / SELECTED SYSTEMS",
    projectsTitle: "Products I’ve Built", projectsText: "Real problems. Engineered solutions. A closer look at the work behind the interface.",
    viewCase: "Read the case study", visit: "Visit live product",
    all: "MORE WORK", systemsLabel: "02 / HOW I THINK", systemsTitle: "Think in systems.", systemsText: "A simplified map of the engineering layers I work across. Select a layer to explore its responsibilities.",
    systemNames: ["Experience", "Application", "Intelligence", "Data", "Infrastructure"],
    systemInfo: ["Interfaces built for humans, not just screens.", "APIs, contracts, validation, and workflows.", "Model integration grounded in real product tasks.", "Durable data models and deliberate access patterns.", "Reliable delivery, observability, and cloud operations."],
    journeyLabel: "03 / EXPERIENCE", journeyTitle: "The work behind the work.",
    education: "Education", aboutLabel: "04 / PERSON BEHIND THE CODE", aboutTitle: "More than the stack.",
    aboutText: "I care about systems, but also about the people using them. Basketball, coaching, teaching, and music keep my thinking collaborative, rhythmic, and grounded.",
    contactLabel: "05 / START SOMETHING", contactTitle: "Have something ambitious in mind?", contactText: "Open to thoughtful engineering challenges, product collaborations, and international opportunities.",
    email: "Start a conversation", resume: "Download résumé", links: "Find me elsewhere",
    assistant: "Ask Ouss", assistantDesc: "A grounded AI guide to my public work and experience. It will say when it doesn't know.",
    assistantPlaceholder: "Ask about a project, stack, or experience…", send: "Send", close: "Close", loading: "Thinking…",
    errors: "Couldn't get an answer. Please try again.", intro: "A field guide to engineering the next thing.", skip: "Skip intro",
    theme: "Toggle color theme", sound: "Toggle ambient sound", language: "Select language",
    credits: "Built to make complexity feel simple.", ctaChat: "Explore with AI", skipContent: "Skip to content",
  },
  fr: {
    nav: ["Projets", "Systèmes", "Parcours", "À propos", "Contact"],
    eyebrow: "INGÉNIEUR / CRÉATEUR DE PRODUITS / IA",
    headingA: "Concevoir", headingB: "ce qui", headingC: "vient.",
    heroText: "Je transforme des systèmes complexes en produits accessibles. Des architectures backend distribuées aux expériences enrichies par l'IA.",
    available: "Ouvert aux échanges", seeWork: "Explorer mes projets", talk: "Discutons",
    scroll: "DÉFILER POUR EXPLORER", projectsLabel: "01 / SYSTÈMES CHOISIS",
    projectsTitle: "Des réalisations concrètes.", projectsText: "Des problèmes réels, des solutions conçues avec rigueur. Découvrez la technique derrière l'expérience.",
    viewCase: "Lire l'étude de cas", visit: "Voir le produit",
    all: "AUTRES PROJETS", systemsLabel: "02 / MA MÉTHODE", systemsTitle: "Penser en systèmes.", systemsText: "Une carte simplifiée des couches techniques sur lesquelles je travaille. Sélectionnez une couche pour en savoir plus.",
    systemNames: ["Expérience", "Application", "Intelligence", "Données", "Infrastructure"],
    systemInfo: ["Des interfaces conçues pour les personnes.", "API, contrats, validation et processus.", "Des modèles d'IA au service de tâches concrètes.", "Modèles de données fiables et accès maîtrisé.", "Déploiements fiables, observabilité et cloud."],
    journeyLabel: "03 / EXPÉRIENCE", journeyTitle: "Le parcours derrière le produit.",
    education: "Formation", aboutLabel: "04 / AU-DELÀ DU CODE", aboutTitle: "Plus qu'une stack.",
    aboutText: "J'aime concevoir des systèmes, mais surtout comprendre ceux qui les utilisent. Le basketball, le coaching, l'enseignement et la musique nourrissent mon approche.",
    contactLabel: "05 / IMAGINONS LA SUITE", contactTitle: "Un défi ambitieux à relever ?", contactText: "Disponible pour échanger autour d'ingénierie, de produits numériques et de collaborations internationales.",
    email: "Entrer en contact", resume: "Télécharger mon CV", links: "Mes réseaux",
    assistant: "Demander à Ouss", assistantDesc: "Un assistant IA fondé sur mon parcours public. S'il ne sait pas, il le dira.",
    assistantPlaceholder: "Posez une question sur un projet, mes compétences…", send: "Envoyer", close: "Fermer", loading: "Réflexion…",
    errors: "Impossible de répondre. Veuillez réessayer.", intro: "Une exploration de l'ingénierie de demain.", skip: "Passer l'intro",
    theme: "Changer le thème", sound: "Activer ou couper l'ambiance sonore", language: "Choisir la langue",
    credits: "Rendre la complexité simple.", ctaChat: "Explorer avec l'IA", skipContent: "Aller au contenu",
  },
  ar: {
    nav: ["الأعمال", "الأنظمة", "المسيرة", "عني", "التواصل"],
    eyebrow: "مهندس برمجيات / صانع منتجات / ذكاء اصطناعي",
    headingA: "هندسة", headingB: "ما", headingC: "هو قادم.",
    heroText: "أحوّل الأنظمة المعقدة إلى منتجات سهلة الاستخدام، من البنى الخلفية الموزعة إلى تجارب الذكاء الاصطناعي.",
    available: "متاح للتواصل", seeWork: "استكشف أعمالي", talk: "لنتحدث",
    scroll: "مرّر للاستكشاف", projectsLabel: "01 / أنظمة مختارة",
    projectsTitle: "الأعمال تتحدث.", projectsText: "مشكلات حقيقية وحلول هندسية. اكتشف ما وراء الواجهات.",
    viewCase: "اقرأ دراسة المشروع", visit: "زيارة المنتج",
    all: "مشاريع أخرى", systemsLabel: "02 / كيف أفكر", systemsTitle: "التفكير كنظام.", systemsText: "خريطة مبسطة للطبقات التقنية التي أعمل عليها. اختر طبقة لمعرفة المزيد.",
    systemNames: ["التجربة", "التطبيق", "الذكاء", "البيانات", "البنية التحتية"],
    systemInfo: ["واجهات مصممة للناس.", "واجهات برمجة وعقود وتحقق وسير عمل.", "دمج الذكاء الاصطناعي في مهام فعلية.", "نماذج بيانات متينة وتحكم في الوصول.", "نشر موثوق ومراقبة وخدمات سحابية."],
    journeyLabel: "03 / الخبرة", journeyTitle: "الرحلة وراء العمل.",
    education: "التعليم", aboutLabel: "04 / الإنسان وراء الكود", aboutTitle: "أكثر من تقنيات.",
    aboutText: "أهتم بالأنظمة وبالأشخاص الذين يستخدمونها. كرة السلة والتدريب والتعليم والموسيقى تمنحني نظرة تعاونية ومتوازنة.",
    contactLabel: "05 / لنبدأ", contactTitle: "هل لديك فكرة طموحة؟", contactText: "يسعدني التعاون في تحديات هندسية ومنتجات رقمية وفرص دولية.",
    email: "ابدأ المحادثة", resume: "تحميل السيرة الذاتية", links: "حساباتي",
    assistant: "اسأل عن أسامة", assistantDesc: "مساعد ذكاء اصطناعي يستند إلى المعلومات المهنية العامة فقط، ويعترف بما لا يعرفه.",
    assistantPlaceholder: "اسأل عن مشروع أو مهارة أو خبرة…", send: "إرسال", close: "إغلاق", loading: "يفكر…",
    errors: "تعذّر الحصول على إجابة. حاول مجددًا.", intro: "رحلة في هندسة المستقبل.", skip: "تخطي المقدمة",
    theme: "تغيير المظهر", sound: "تشغيل أو إيقاف الصوت", language: "اختيار اللغة",
    credits: "تبسيط ما هو معقّد.", ctaChat: "استكشف بالذكاء الاصطناعي", skipContent: "انتقل إلى المحتوى",
  },
};

const projectSummaries: Record<Lang, Record<string,string>> = {
  en: {
    Wedey: "AI-assisted recruitment, connecting candidate workflows, company teams, and product intelligence.",
    "Voteer Platform": "A distributed voting platform powered by a Spring Boot backend for multiple frontend experiences.",
    Orkestra: "An operational cockpit unifying broker workflows and business systems.",
    Sila: "A map-driven discovery experience for property projects, apartments, and land.",
    EimaraCo: "Digital services and communication for shared residential communities.",
  },
  fr: {
    Wedey: "Le recrutement assisté par l'IA, au service des candidats et des équipes.",
    "Voteer Platform": "Une plateforme de vote distribuée, basée sur Spring Boot et plusieurs interfaces.",
    Orkestra: "Un cockpit métier réunissant les outils et processus des courtiers.",
    Sila: "La découverte de projets immobiliers et terrains grâce à une interface cartographique.",
    EimaraCo: "Des services numériques pour les résidences et la communication entre copropriétaires.",
  },
  ar: {
    Wedey: "توظيف مدعوم بالذكاء الاصطناعي يربط المرشحين وفرق العمل.",
    "Voteer Platform": "منصة تصويت موزعة تعتمد على Spring Boot وتخدم واجهات متعددة.",
    Orkestra: "لوحة موحدة لعمليات الوسطاء وأنظمة الأعمال.",
    Sila: "استكشاف المشاريع والعقارات والأراضي عبر الخرائط.",
    EimaraCo: "خدمات رقمية وتواصل لإدارة المجمعات السكنية.",
  },
};

const featured = ["Voteer Platform", "Sila", "EimaraCo", "FlowZone"]
  .map((name) => projects.find((p) => p.title === name)!)
  .filter(Boolean);
const others = projects.filter((p) => !featured.includes(p));
const anchors = ["work", "systems", "journey", "about", "contact"];

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync(); mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduce;
}

function SystemField({ reduce }: { reduce: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node || reduce) return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    let frame = 0, width = 0, height = 0, px = .5, py = .5, raf = 0;
    const dots = Array.from({length: 34}, (_,i) => ({x: (i*47%97)/97, y: (i*73%89)/89, phase: i * .72}));
    const resize = () => { const rect = node.getBoundingClientRect(); width = rect.width; height = rect.height; const dpr = Math.min(devicePixelRatio || 1, 2); node.width = Math.floor(width*dpr); node.height = Math.floor(height*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); };
    const observer = new ResizeObserver(resize); observer.observe(node); resize();
    const pointer = (event: PointerEvent) => {const r=node.getBoundingClientRect();px=(event.clientX-r.left)/r.width;py=(event.clientY-r.top)/r.height;};
    node.addEventListener("pointermove",pointer);
    let visible = true;
    const visibility = () => { visible = !document.hidden; if(visible) raf = requestAnimationFrame(draw); else cancelAnimationFrame(raf); };
    document.addEventListener("visibilitychange", visibility);
    function draw() {
      if(!ctx) return;
      frame += .006;
      ctx.clearRect(0,0,width,height);
      const points = dots.map(d=>({x:(d.x + Math.sin(frame+d.phase)*.014)*width, y:(d.y + Math.cos(frame*.7+d.phase)*.022)*height}));
      for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++){
        const a=points[i],b=points[j]; const distance=Math.hypot(a.x-b.x,a.y-b.y);
        if(distance < Math.min(width,height)*.34){ctx.strokeStyle=`rgba(40,140,255,${(1-distance/(Math.min(width,height)*.34))*.2})`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
      }
      points.forEach((p,i)=>{const hover=Math.hypot(p.x-px*width,p.y-py*height); ctx.fillStyle=hover<130?"#168aff":"#3867a0";ctx.beginPath();ctx.arc(p.x,p.y, hover<130?3.4:1.8+(i%4)*.25,0,Math.PI*2);ctx.fill();});
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => {cancelAnimationFrame(raf);observer.disconnect();node.removeEventListener("pointermove",pointer);document.removeEventListener("visibilitychange",visibility);};
  }, [reduce]);
  return <div className="p2-field" aria-hidden="true">
    {reduce ? <svg viewBox="0 0 500 500" preserveAspectRatio="xMidYMid meet"><circle cx="250" cy="250" r="180" fill="none" stroke="currentColor" strokeOpacity=".35"/><circle cx="250" cy="250" r="120" fill="none" stroke="currentColor" strokeOpacity=".3"/><path d="M70 250H430M250 70V430M125 125L375 375M375 125L125 375" stroke="currentColor" strokeOpacity=".3"/><circle cx="250" cy="250" r="9" fill="currentColor"/></svg> : <canvas ref={canvas}/>}
    <span className="p2-field-code">SYS://INTERCONNECTED<br/>MODE {reduce ? "STATIC" : "LIVE"} / 001</span>
  </div>;
}

function SoundToggle({ label }: { label: string }) {
  const [on,setOn]=useState(false);
  const graph = useRef<{ctx: AudioContext; oscillators: OscillatorNode[]} | null>(null);
  useEffect(() => () => { graph.current?.oscillators.forEach(x=>x.stop());void graph.current?.ctx.close(); },[]);
  const toggle=async () => {
    if(on){graph.current?.oscillators.forEach(x=>x.stop());await graph.current?.ctx.close();graph.current=null;setOn(false);return;}
    try {
      const ctx=new AudioContext();
      const oscillators=[110,164.81,220].map((frequency,index)=>{
        const osc=ctx.createOscillator();const gain=ctx.createGain();
        osc.type="sine";osc.frequency.value=frequency;gain.gain.value=index===0?.012:.005;
        osc.connect(gain);gain.connect(ctx.destination);osc.start();return osc;
      });
      graph.current={ctx,oscillators};setOn(true);
    } catch {setOn(false);}
  };
  return <button type="button" className="p2-tool" onClick={()=>void toggle()} aria-label={label} aria-pressed={on} title={label}>{on ? "♪ ON" : "♪ OFF"}</button>;
}

function Companion({ lang, close }: { lang:Lang; close:()=>void }) {
  const t=translations[lang];const [messages,setMessages]=useState<Message[]>([]);
  const [input,setInput]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const scroll=useRef<HTMLDivElement>(null);
  useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});},[messages,busy]);
  const sendMessage=async(value:string)=>{
    if(!value.trim()||busy)return;
    const message=value.trim();const next=[...messages,{role:"user",content:message} as Message];setMessages(next);setInput("");setBusy(true);setError("");
    try{
      const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next.slice(-8),...getTrackIds()})});
      if(!response.ok)throw new Error("Chat unavailable");
      const result=await response.json() as {reply?:string};
      if(!result.reply)throw new Error("Empty reply");
      setMessages([...next,{role:"assistant",content:result.reply}]);
    }catch{setError(t.errors);}finally{setBusy(false);}
  };
  const suggestions=lang==="fr"?["Quels projets as-tu réalisés ?","Quelle est ton expérience AWS ?","Parle-moi de ton travail en IA."]:lang==="ar"?["ما المشاريع التي أنجزتها؟","ما خبرتك في الحوسبة السحابية؟","حدثني عن عملك في الذكاء الاصطناعي."]:["What products have you built?","What is your cloud experience?","Tell me about your AI work."];
  useEffect(()=>{const handle=(event:KeyboardEvent)=>{if(event.key==="Escape")close();};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);},[close]);
  return <aside className="p2-chat" role="dialog" aria-modal="false" aria-label={t.assistant} dir={lang==="ar"?"rtl":"ltr"}>
    <div className="p2-chat-head"><span><span className="p2-online"/> {t.assistant}</span><button type="button" onClick={close} aria-label={t.close}>✕</button></div>
    <div className="p2-chat-body" ref={scroll} aria-live="polite">
      <p className="p2-chat-note">{t.assistantDesc}</p>
      {!messages.length&&<div className="p2-chat-suggestions">{suggestions.map(question=><button key={question} type="button" disabled={busy} onClick={()=>void sendMessage(question)}>{question} ↗</button>)}</div>}
      {messages.map((m,i)=><p key={i} className={`p2-bubble p2-bubble-${m.role}`}>{m.content}</p>)}
      {busy&&<p className="p2-chat-note p2-thinking"><span aria-hidden="true"><i/><i/><i/></span>{t.loading}</p>}
      {error&&<p role="alert" className="p2-chat-error">{error}</p>}
    </div>
    <form className="p2-chat-form" onSubmit={(event:FormEvent)=>{event.preventDefault();void sendMessage(input);}}><input aria-label={t.assistantPlaceholder} placeholder={t.assistantPlaceholder} maxLength={500} value={input} onChange={e=>setInput(e.target.value)}/><button type="submit" disabled={busy||!input.trim()} aria-label={t.send}>↗</button></form>
  </aside>;
}

export default function Page({ initialLang = "en" }: { initialLang?: Lang }) {
  const lang=initialLang;
  const [theme,setTheme]=useState<Theme>("dark");
  const [hydrated,setHydrated]=useState(false);
  const [intro,setIntro]=useState(false);
  const [chat,setChat]=useState(false);
  const [layer,setLayer]=useState(1);
  const [activeSection,setActiveSection]=useState("top");
  useEffect(()=>{const sections=["top",...anchors].map(id=>document.getElementById(id)).filter((el):el is HTMLElement=>!!el);const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)setActiveSection(entry.target.id);},{rootMargin:"-20% 0px -55% 0px"});sections.forEach(el=>observer.observe(el));return()=>observer.disconnect();},[]);
  const reduced=usePrefersReducedMotion();
  const t=translations[lang];
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      const savedTheme=localStorage.getItem("p2-theme");
      setTheme(savedTheme==="light"||savedTheme==="dark"?savedTheme:window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");
      if (!sessionStorage.getItem("p2-intro") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setIntro(true);
      setHydrated(true);
    });
    return ()=>cancelAnimationFrame(frame);
  },[]);
  useEffect(()=>{
    if (!intro) return;
    const timer=window.setTimeout(()=>{setIntro(false);sessionStorage.setItem("p2-intro","1");},1800);
    return ()=>window.clearTimeout(timer);
  },[intro]);
  useEffect(()=>{if(!hydrated)return;document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";localStorage.setItem("p2-language",lang);},[lang,hydrated]);
  useEffect(()=>{if(hydrated)localStorage.setItem("p2-theme",theme);},[theme,hydrated]);
  useEffect(()=>{initTracking("portfolio2");const ids=anchors.map(id=>document.getElementById(id)).filter((el):el is HTMLElement=>!!el);const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting)trackSection(`page/${entry.target.id}`);});},{rootMargin:"-40% 0px -50% 0px"});ids.forEach(el=>observer.observe(el));return ()=>observer.disconnect();},[]);
  const dismiss=useCallback(()=>{setIntro(false);sessionStorage.setItem("p2-intro","1");},[]);
  return <div className={`${display.variable} ${body.variable} ${mono.variable} p2`} data-theme={theme} dir={lang==="ar"?"rtl":"ltr"}>
    <a className="p2-skip" href="#main">{t.skipContent}</a>
    {intro&&<div className="p2-intro" aria-label={t.intro}><div className="p2-intro-mark">O<span>.</span>B</div><p>{t.intro}</p><div className="p2-intro-progress" aria-hidden="true"/><button type="button" onClick={dismiss}>{t.skip} ↗</button></div>}
    <header className="p2-header">
      <a className="p2-logo" href="#top" aria-label="Oussama Benberkane">ob<span>.</span><small>OUSSAMA<br/>BENBERKANE</small></a>
      <nav className="p2-desktop-nav">{[{id:"top",label:lang==="fr"?"Accueil":lang==="ar"?"الرئيسية":"Home"},{id:"work",label:t.nav[0]},{id:"systems",label:t.nav[1]},{id:"about",label:t.nav[3]}].map(item=><a key={item.id} href={`#${item.id}`} aria-current={activeSection===item.id?"location":undefined}>{item.label}</a>)}<button onClick={()=>setChat(true)}>AI</button></nav>
      <div className="p2-header-tools">
        <button type="button" className="p2-tool" onClick={()=>setTheme(x=>x==="dark"?"light":"dark")} aria-label={t.theme} title={t.theme}>{theme==="dark"?"☼ LIGHT":"◐ DARK"}</button>
        <SoundToggle label={t.sound}/>
        <label className="p2-lang" aria-label={t.language}><span className="sr-only">{t.language}</span><select value={lang} onChange={e=>{window.location.assign((e.target.value==="en"?"/":`/${e.target.value}`)+window.location.hash);}}><option value="en">EN</option><option value="fr">FR</option><option value="ar">AR</option></select></label>
      </div>
    </header>
    <nav className="p2-dock" aria-label="Primary">{[{id:"top",label:lang==="fr"?"Accueil":lang==="ar"?"الرئيسية":"Home",icon:"⌂"},{id:"work",label:t.nav[0],icon:"◇"},{id:"systems",label:lang==="ar"?"المختبر":"Lab",icon:"⚗"},{id:"about",label:t.nav[3],icon:"♙"}].map(item=><a href={`#${item.id}`} key={item.id} aria-current={activeSection===item.id?"location":undefined}><span aria-hidden="true">{item.icon}</span>{item.label}</a>)}</nav>
    <main id="main">
      <section id="top" className="p2-hero">
        <div className="p2-hero-grid">
          <div className="p2-hero-copy">
            <p className="p2-overline"><span className="p2-status"/> {t.eyebrow}</p>
            <h1><span>{t.headingA}</span><em>{t.headingB}</em><span>{t.headingC}</span></h1>
            <div className="p2-hero-bottom"><p>{t.heroText}</p><div className="p2-actions"><a href="#work" className="p2-btn p2-btn-primary">{t.seeWork} ↗</a><button onClick={()=>setChat(true)} className="p2-btn p2-btn-outline">✧ {lang==="en"?"Ask my AI":t.assistant}</button></div></div>
          </div>
          <div className="p2-hero-visual"><SystemField reduce={reduced}/><div className="p2-engineering-landscape" aria-hidden="true"/><div className="p2-hero-backdrop" aria-hidden="true"/><div className="p2-portrait"><Image src="/portfolio-assets/hero-portrait.svg" alt="Portrait placeholder" width={900} height={1000} sizes="(max-width:780px) 65vw, 40vw" priority /></div><div className="p2-tech-glass" aria-hidden="true">〈/〉<hr/>Backend<br/>Cloud<br/>AI<br/>Product</div></div>
        </div>
        <div className="p2-scroll p2-disciplines">{["〈/〉 Software","☁ Cloud","✧ Artificial Intelligence","◇ Product Engineering"].map(x=><span key={x}>{x}</span>)}</div><div className="p2-mobile-interests">{(lang==="fr"?[["◎","Basketball","ÉQUIPE"],["♫","Musique","CRÉATIVITÉ"],["〈/〉","Création","PRODUITS"]]:lang==="ar"?[["◎","كرة السلة","العمل الجماعي"],["♫","الموسيقى","الإبداع"],["〈/〉","البناء","المنتجات"]]:[["◎","Basketball","TEAMWORK"],["♫","Music","CREATIVITY"],["〈/〉","Building","PRODUCTS"]]).map(([icon,label,caption])=><div key={label}><span aria-hidden="true">{icon}</span><strong>{label}</strong><small>{caption}</small></div>)}</div>
      <div className="p2-engineering-stats">{[[String(projects.length),lang==="fr"?"Projets":lang==="ar"?"مشاريع":"Projects"],["3",lang==="fr"?"Langues":lang==="ar"?"لغات":"Languages"],["5",lang==="fr"?"Couches techniques":lang==="ar"?"طبقات تقنية":"Engineering layers"]].map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div></section>
      <section className="p2-work p2-section" id="work">
        <div className="p2-section-top"><span>{t.projectsLabel}</span><span>SELECTED / 2023—2026</span></div>
        <div className="p2-work-head"><h2>{t.projectsTitle}</h2><p>{t.projectsText}</p></div>
        <div className="p2-showcase"><div className="p2-feature-list">{featured.map((p,i)=><article className="p2-feature" key={p.title}>
          <div className="p2-feature-info"><span className="p2-feature-count">0{i+1} / {p.year}</span><div><p className="p2-feature-cat">{p.tags.join(" / ")}</p><h3>{p.title.replace(" Platform","")}</h3><p className="p2-feature-desc">{projectSummaries[lang][p.title]??p.blurb}</p><div className="p2-feature-stack">{p.stack.slice(0,5).map(tech=><span key={tech}>{tech}</span>)}</div></div><div className="p2-feature-actions"><Link href={`/projects/${projectSlug(p.title)}`}>{t.viewCase} ↗</Link>{p.href&&<a target="_blank" rel="noreferrer" href={p.href}>{t.visit} ↗</a>}</div></div>
          <Link className="p2-feature-media" href={`/projects/${projectSlug(p.title)}`} aria-label={`${t.viewCase}: ${p.title}`}>{p.poster?<Image src={p.poster} alt={`Preview of ${p.title}`} width={1280} height={720} sizes="(max-width:800px) 100vw, 55vw" loading="lazy"/>:<div className="p2-project-art" aria-hidden="true"><span>/{p.title.toUpperCase()}</span><span className="p2-art-ring"/><span>ENGINEERED / 2026</span></div>}<span className="p2-media-corner">VIEW SYSTEM ↗</span></Link>
        </article>)}</div><aside className="p2-interests"><h3>{lang==="fr"?"Au-delà du code":lang==="ar"?"ما وراء البرمجة":"Beyond Code"}</h3><a href="#about" className="p2-interest-card" style={{backgroundImage:"linear-gradient(90deg,var(--p2-panel),transparent),url('/portfolio-assets/basketball.svg')"}}><strong>◎ {lang==="ar"?"كرة السلة":"Basketball"}</strong><span>{lang==="fr"?"Équipe · Coaching":lang==="ar"?"الفريق · التدريب":"Teamwork · Coaching"}</span></a><a href="#about" className="p2-interest-card" style={{backgroundImage:"linear-gradient(90deg,var(--p2-panel),transparent),url('/portfolio-assets/music.svg')"}}><strong>♫ {lang==="fr"?"Musique":lang==="ar"?"الموسيقى":"Music"}</strong><span>{lang==="fr"?"Guitare · Créativité":lang==="ar"?"الغيتار · الإبداع":"Guitar · Creativity"}</span></a></aside></div>
        <div className="p2-more"><span>{t.all} / {String(others.length).padStart(2,"0")}</span><div>{others.map(p=><Link key={p.title} href={`/projects/${projectSlug(p.title)}`}><span>{p.title}</span><span>{p.year} ↗</span></Link>)}</div></div>
      </section>
      <section className="p2-systems p2-section" id="systems"><div className="p2-section-top"><span>{t.systemsLabel}</span><span>EXPLORE / INTERACTIVE</span></div><div className="p2-systems-head"><h2>{t.systemsTitle}</h2><p>{t.systemsText}</p></div><div className="p2-systems-grid"><div className="p2-layer-list" role="group" aria-label={t.systemsTitle}>{t.systemNames.map((name,i)=><button type="button" key={name} aria-pressed={layer===i} className={layer===i?"active":""} onClick={()=>setLayer(i)}><span>0{i+1}</span><strong>{name}</strong><span>↗</span></button>)}</div><div className="p2-layer-detail" aria-live="polite"><p className="p2-technical">LAYER_0{layer+1} / ACTIVE</p><div className="p2-layer-map"><div className="p2-layer-core"><small>0{layer+1}</small>{t.systemNames[layer]}</div>{[0,1,2,3].map(i=><span key={i} className={`p2-orbit p2-orbit-${i}`}/>)}</div><p>{t.systemInfo[layer]}</p><div className="p2-layer-tags">{(layer===0?["React","Next.js","UX"]:layer===1?["Spring Boot","TypeScript","REST"]:layer===2?["LLMs","Python","AI"]:layer===3?["PostgreSQL","Redis","Supabase"]:["AWS","Docker","CI/CD"]).map(x=><span key={x}>{x}</span>)}</div></div></div></section>
      <section className="p2-journey p2-section" id="journey"><div className="p2-section-top"><span>{t.journeyLabel}</span><span>CAREER / EDUCATION</span></div><h2>{t.journeyTitle}</h2><ol className="p2-timeline">{experience.map((job,i)=><li key={job.company+job.start}><span className="p2-time-index">{String(i+1).padStart(2,"0")}</span><div><h3>{job.company}</h3><p>{job.role}</p><details className="p2-job-details"><summary>{lang==="fr"?"Voir les missions":lang==="ar"?"عرض المهام":"Explore role"}</summary><p>{job.summary}</p><div className="p2-layer-tags">{job.stack.map(tech=><span key={tech}>{tech}</span>)}</div></details></div><span className="p2-job-period">{job.start} — {job.end}</span></li>)}</ol><h3 className="p2-edu-heading">{t.education}</h3><div className="p2-education">{education.map(e=><div key={e.degree}><span>{e.start} — {e.end}</span><strong>{e.degree}</strong><span>{e.institution}</span></div>)}</div></section>
      <section className="p2-about p2-section" id="about"><div className="p2-section-top"><span>{t.aboutLabel}</span><span>HUMAN / MACHINE</span></div><div className="p2-about-grid"><div><h2>{t.aboutTitle}</h2><p>{t.aboutText}</p><p className="p2-about-quote">“Small, observable releases beat grand reveals.”</p></div><div className="p2-about-art"><div className="p2-about-frame"><Image src="/portfolio-assets/hero-portrait.svg" alt="Portrait placeholder" width={900} height={900} sizes="(max-width:800px) 90vw, 40vw" loading="lazy"/></div><span>ENGINEERING IS A TEAM SPORT.</span></div></div><div className="p2-stack">{stack.map(s=><span key={s}>{s}</span>)}</div></section>
      <section className="p2-contact p2-section" id="contact"><div className="p2-section-top"><span>{t.contactLabel}</span><span>LET&apos;S CONNECT / WORLDWIDE</span></div><h2>{t.contactTitle}</h2><p>{t.contactText}</p><a className="p2-contact-mail" href={`mailto:${profile.email}`}>{t.email}<span>↗</span></a><div className="p2-contact-links"><a href="/cven.pdf" download>{t.resume} / EN ↓</a><a href="/cvfr.pdf" download>{t.resume} / FR ↓</a>{profile.social.filter(s=>!s.href.startsWith("mailto:")).map(s=><a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>)}</div></section>
    </main>
    <footer className="p2-footer"><span>© 2026 OUSSAMA BENBERKANE</span><span>{t.credits}</span><a href="#top">BACK TO TOP ↑</a></footer>
    <button type="button" className="p2-ai-launch" onClick={()=>setChat(x=>!x)} aria-expanded={chat}>{chat?"✕":<>✳ <span>{t.assistant}</span></>}</button>
    {chat&&<Companion lang={lang} close={()=>setChat(false)}/>}
  </div>;
}
