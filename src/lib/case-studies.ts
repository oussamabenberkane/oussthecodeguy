import { projects } from "@/lib/portfolio";

export type CaseStudy = {
  slug: string;
  title: string;
  eyebrow: string;
  context: string;
  challenge: string;
  approach: string[];
  result: string;
  reflection: string;
  diagram: { nodes: string[]; edges: [number, number][] };
};

export const caseStudies: CaseStudy[] = [
  {
    slug: "voteer-platform", title: "Voteer Platform", eyebrow: "Distributed systems · Civic infrastructure",
    context: "A legal voting platform with multiple frontends sharing a single Java and Spring Boot backend.",
    challenge: "Serve simultaneous voting flows reliably, without allowing caching or infrastructure changes to compromise consistency.",
    approach: [
      "Java / Spring Boot services with PostgreSQL as the durable system of record.",
      "Hazelcast distributed caching for read-heavy operations, while vote submission remains authoritative.",
      "AWS deployment work spanning an Ireland-to-Paris migration and a dedicated staging environment.",
      "Real-time interactions and operational performance testing as part of the engineering workflow."
    ],
    result: "A production voting platform supporting five frontend applications. Publicly described concurrency and benchmark numbers are intentionally omitted here until approved for publication.",
    reflection: "High-throughput systems earn trust through predictable behavior, explicit boundaries, and observable deployments—not by adding infrastructure for its own sake.",
    diagram: { nodes: ["5 frontend apps", "Spring Boot API", "PostgreSQL", "Hazelcast", "AWS infrastructure"], edges: [[0,1],[1,2],[1,3],[1,4]] }
  },
  {
    slug: "wedey", title: "Wedey", eyebrow: "AI products · Recruitment workflows",
    context: "A recruitment product bringing employer workflows, candidate matching, and AI-assisted screening into one application.",
    challenge: "Make several user roles and data-heavy processes feel like one coherent product.",
    approach: [
      "Next.js and TypeScript for the product interface and application layer.",
      "Supabase and PostgreSQL for the relational data model.",
      "Flows for jobs, organizations, candidate discovery, and onboarding.",
      "AI-assisted features integrated into structured product workflows rather than bolted onto an unrelated chat interface."
    ],
    result: "An end-to-end application and interactive onboarding experience. Adoption and commercial figures remain unpublished pending confirmation.",
    reflection: "AI is most useful when connected to clear domain models, explicit user decisions, and explainable outcomes.",
    diagram: { nodes: ["Recruiter interface", "Next.js application", "Supabase / PostgreSQL", "AI screening"], edges: [[0,1],[1,2],[1,3]] }
  },
  {
    slug: "orkestra", title: "Orkestra", eyebrow: "Enterprise software · AI operations",
    context: "A broker operations cockpit connecting insurance workflows with existing business systems.",
    challenge: "Reduce fragmentation across broker tools while keeping source-system ownership and data boundaries clear.",
    approach: [
      "A TypeScript / Next.js interface centered around operational priorities.",
      "Integration surfaces for BrokerStar and Odoo.",
      "AI-assisted workflows described publicly for renewals, payments, and reporting.",
      "Hosting and data-governance considerations tailored to the product's Swiss context."
    ],
    result: "An integrated product concept with public-facing demonstrations. Internal customer numbers and operational outcomes are not disclosed.",
    reflection: "Useful automation starts with a reliable source of truth and an explicit handoff from assistance to action.",
    diagram: { nodes: ["Broker workspace", "Next.js cockpit", "BrokerStar", "Odoo", "AI workflows"], edges: [[0,1],[1,2],[1,3],[1,4]] }
  },
  {
    slug: "sila", title: "Sila", eyebrow: "Real estate · Discovery",
    context: "A real-estate platform connecting property projects, listings and interested clients.",
    challenge: "Organize diverse property information into intuitive browsing and discovery flows.",
    approach: ["Project and apartment discovery interfaces.", "Map-driven exploration of land and listings.", "Content publishing through events and articles.", "Responsive design for multiple visitor journeys."],
    result: "A publicly accessible real-estate experience, with outcomes and performance metrics not yet verified.",
    reflection: "Discovery works when information architecture helps people compare choices without friction.",
    diagram: { nodes: ["Visitors", "Property interface", "Project data", "Map and discovery"], edges: [[0,1],[1,2],[1,3]] }
  },
  {
    slug: "eimaraco", title: "EimaraCo", eyebrow: "Property technology · Resident services",
    context: "A platform for communication and day-to-day management in co-owned residences.",
    challenge: "Bring services, communication and administrative workflows into a single understandable product.",
    approach: ["Resident-focused web and installable PWA flows.", "Charge and intervention management surfaces.", "General-assembly and communication features.", "An AI-assisted information experience scoped to resident questions."],
    result: "A public product whose individual features and deployment maturity must be checked against the current release before making stronger claims.",
    reflection: "Software for shared spaces should privilege accountability and clarity over complicated dashboards.",
    diagram: { nodes: ["Residents", "Management portal", "Residence workflows", "AI assistance"], edges: [[0,1],[1,2],[1,3]] }
  }
];

export const projectSlug = (title: string) =>
  caseStudies.find((s) => s.title === title)?.slug ??
  title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function getCaseStudy(slug: string): CaseStudy | undefined {
  const study = caseStudies.find((s) => s.slug === slug);
  if (study) return study;
  const project = projects.find((p) => projectSlug(p.title) === slug);
  if (!project) return undefined;
  return {
    slug, title: project.title, eyebrow: project.tags.join(" · "),
    context: project.blurb,
    challenge: "Translate real operational needs into a maintainable product experience.",
    approach: project.stack.map((s) => `Technology in the published project stack: ${s}.`),
    result: "A project described in the public portfolio. Independent outcome verification is pending.",
    reflection: "Further implementation details and results will be added once they can be shared.",
    diagram: { nodes: ["Users", "Application", "Data and services"], edges: [[0,1],[1,2]] }
  };
}
