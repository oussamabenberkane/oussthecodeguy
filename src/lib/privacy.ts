// The privacy notice, in three languages. It describes what the code does: if
// tracking, chat, contact or retention changes, change this too.

import type { Lang } from "./i18n";
import { CHAT_MONTHS, IP_DAYS } from "./retention";

export interface PrivacyText {
  title: string;
  description: string;
  intro: string;
  sections: { title: string; points: string[] }[];
  optOut: { title: string; on: string; off: string; turnOff: string; turnOn: string };
  ask: string;
}

export function privacyText(lang: Lang, autoDelete: boolean): PrivacyText {
  if (lang === "fr") {
    return {
      title: "Confidentialité",
      description: "Ce que ce site enregistre, pourquoi, et comment refuser.",
      intro:
        "Ce site est mon portfolio personnel. J’enregistre moi-même quelques statistiques de visite pour savoir ce qui intéresse les gens et quelles candidatures les amènent ici. Il n’y a pas de traceur publicitaire.",
      sections: [
        {
          title: "Pendant votre visite",
          points: [
            "Un identifiant aléatoire gardé dans votre navigateur, pour reconnaître une nouvelle visite du même appareil.",
            "Les sections et projets ouverts, le temps passé, et les clics sur le CV, les contacts et les liens externes.",
            "Le site d’où vous venez et le code éventuel du lien suivi.",
            "Le type d’appareil, le navigateur, le système et la taille d’écran.",
            "Votre adresse IP, la ville et le pays approximatifs, et le nom du réseau (par exemple un fournisseur d’accès ou une entreprise).",
          ],
        },
        {
          title: "Si vous m’écrivez",
          points: [
            "Les questions posées à l’assistant et ses réponses sont enregistrées avec l’identifiant ci-dessus. Elles sont traitées par un modèle d’IA : n’y mettez rien de confidentiel. Votre avis sur une réponse est enregistré aussi.",
            "Votre navigateur garde la conversation jusqu’à ce que vous fermiez l’onglet ou la réinitialisiez. D’une offre d’emploi collée, seul le début est enregistré.",
            "Un message envoyé par le formulaire est enregistré avec l’e-mail que vous laissez, pour que je puisse répondre.",
          ],
        },
        {
          title: "Qui d’autre traite ces données",
          points: [
            "Vercel héberge le site et transmet les questions au modèle d’IA, ainsi que votre message si l’IA m’aide à rédiger la réponse. Neon héberge la base de données.",
            "ipwho.is reçoit l’adresse IP pour trouver le nom du réseau.",
            "Gmail envoie mes réponses. Gmail ou Resend peuvent m’envoyer une alerte ou votre message.",
          ],
        },
        {
          title: "Durée de conservation",
          points: autoDelete
            ? [
                `Les adresses IP sont effacées des visites après ${IP_DAYS} jours.`,
                `Les questions à l’assistant sont supprimées après ${CHAT_MONTHS} mois.`,
                "Les autres statistiques et les messages sont gardés jusqu’à ce que je les supprime.",
              ]
            : ["Rien n’est supprimé automatiquement pour le moment. Je supprime vos données sur demande."],
        },
      ],
      optOut: {
        title: "Refuser les statistiques",
        on: "Les statistiques de visite sont actives dans ce navigateur.",
        off: "Les statistiques de visite sont désactivées dans ce navigateur. Les questions et messages que vous envoyez restent enregistrés, sans identifiant.",
        turnOff: "Désactiver ici",
        turnOn: "Réactiver",
      },
      ask: "Pour voir ou faire supprimer vos données, écrivez-moi à",
    };
  }
  if (lang === "ar") {
    return {
      title: "الخصوصية",
      description: "ما الذي يسجله هذا الموقع، ولماذا، وكيف يمكنك الرفض.",
      intro:
        "هذا موقعي الشخصي لعرض أعمالي. أسجل بنفسي بعض إحصاءات الزيارة لأعرف ما يهم الزوار وأي طلبات توظيف أوصلتهم إلى هنا. لا توجد أدوات تتبع إعلانية.",
      sections: [
        {
          title: "أثناء زيارتك",
          points: [
            "معرّف عشوائي يُحفظ في متصفحك للتعرف على زيارة جديدة من الجهاز نفسه.",
            "الأقسام والمشاريع التي تفتحها، والوقت الذي تقضيه، والنقر على السيرة الذاتية ووسائل التواصل والروابط الخارجية.",
            "الموقع الذي أتيت منه ورمز الرابط الذي اتبعته إن وُجد.",
            "نوع الجهاز والمتصفح ونظام التشغيل وحجم الشاشة.",
            "عنوان IP، والمدينة والبلد التقريبيان، واسم الشبكة (مثل مزود الإنترنت أو شركة).",
          ],
        },
        {
          title: "إذا راسلتني",
          points: [
            "تُحفظ أسئلتك للمساعد وإجاباته مع المعرّف المذكور أعلاه، ويعالجها نموذج ذكاء اصطناعي، فلا تكتب فيها شيئًا سريًا. ويُحفظ أيضًا رأيك في الإجابة.",
            "يحتفظ متصفحك بالمحادثة حتى تغلق علامة التبويب أو تعيد بدءها. ومن عرض العمل الذي تلصقه يُحفظ أوله فقط.",
            "تُحفظ الرسالة المرسلة من النموذج مع البريد الإلكتروني الذي تتركه كي أتمكن من الرد.",
          ],
        },
        {
          title: "من يعالج هذه البيانات أيضًا",
          points: [
            "تستضيف Vercel الموقع وتمرر الأسئلة إلى نموذج الذكاء الاصطناعي، وكذلك رسالتك إذا ساعدني في كتابة الرد، وتستضيف Neon قاعدة البيانات.",
            "يتلقى ipwho.is عنوان IP لمعرفة اسم الشبكة.",
            "تُرسل ردودي عبر Gmail، وقد يصلني تنبيه أو رسالتك عبر Gmail أو Resend.",
          ],
        },
        {
          title: "مدة الاحتفاظ",
          points: autoDelete
            ? [
                `تُمحى عناوين IP من الزيارات بعد ${IP_DAYS} يومًا.`,
                `تُحذف أسئلة المساعد بعد ${CHAT_MONTHS} شهرًا.`,
                "تبقى الإحصاءات الأخرى والرسائل إلى أن أحذفها.",
              ]
            : ["لا يُحذف شيء تلقائيًا في الوقت الحالي، وأحذف بياناتك عند الطلب."],
        },
      ],
      optOut: {
        title: "رفض الإحصاءات",
        on: "إحصاءات الزيارة مفعّلة في هذا المتصفح.",
        off: "إحصاءات الزيارة متوقفة في هذا المتصفح. تبقى الأسئلة والرسائل التي ترسلها محفوظة دون معرّف.",
        turnOff: "إيقافها هنا",
        turnOn: "إعادة التفعيل",
      },
      ask: "لرؤية بياناتك أو حذفها، راسلني على",
    };
  }
  return {
    title: "Privacy",
    description: "What this site records, why, and how to say no.",
    intro:
      "This is my personal portfolio. I record some visit statistics myself, to see what people find useful and which job applications bring them here. There are no advertising trackers.",
    sections: [
      {
        title: "While you browse",
        points: [
          "A random ID kept in your browser, so a return visit from the same device can be recognised.",
          "The sections and projects you open, how long you stay, and clicks on the résumé, contact and outside links.",
          "The site you came from, and the code in the link you followed, if it had one.",
          "Your device type, browser, operating system and screen size.",
          "Your IP address, approximate city and country, and the name of your network (for example an internet provider or a company).",
        ],
      },
      {
        title: "If you write to me",
        points: [
          "Questions to the assistant and its replies are saved with the ID above. An AI model processes them, so don't include anything confidential. Your rating of an answer is saved too.",
          "Your browser keeps the conversation until you close the tab or reset it. Of a job offer you paste, only the start is saved.",
          "A message sent from the contact form is saved with the email you leave, so I can reply.",
        ],
      },
      {
        title: "Who else handles this data",
        points: [
          "Vercel hosts the site and passes questions to the AI model, and your message too if AI helps me write the reply. Neon hosts the database.",
          "ipwho.is receives the IP address to look up the network name.",
          "Gmail sends my replies. Gmail or Resend may email me an alert or your message.",
        ],
      },
      {
        title: "How long it is kept",
        points: autoDelete
          ? [
              `IP addresses are cleared from visits after ${IP_DAYS} days.`,
              `Questions to the assistant are deleted after ${CHAT_MONTHS} months.`,
              "Other statistics and messages are kept until I delete them.",
            ]
          : ["Nothing is deleted automatically at the moment. I delete your data if you ask."],
      },
    ],
    optOut: {
      title: "Say no to statistics",
      on: "Visit statistics are on in this browser.",
      off: "Visit statistics are off in this browser. Questions and messages you send are still saved, without an ID.",
      turnOff: "Turn them off here",
      turnOn: "Turn them back on",
    },
    ask: "To see or delete your data, email me at",
  };
}
