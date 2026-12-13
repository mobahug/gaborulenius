/**
 * Pages the portfolio links to. Tieto's page for Lifecare Patient Insights
 * is in Finnish only. The AI article was taken down when Tietoevry became
 * Tieto, and Anyhau's site no longer answers: their copies in the Wayback
 * Machine stand in for them.
 */
export const LINKS = {
  patientInsights:
    "https://www.tieto.com/fi/toimialat/terveydenhuolto/lifecare-patient-insights/",
  aiArticle:
    "https://web.archive.org/web/20260313021142/https://www.tietoevry.com/en/newsroom/all-news-and-releases/articles/2024/02/ai-powered-healthcare/",
  anyhauEN:
    "https://web.archive.org/web/20250621020457/https://app.anyhau.fi/en/partners",
  anyhauFI:
    "https://web.archive.org/web/20250708111450/https://app.anyhau.fi/partners",
  hive: "https://www.hive.fi/en/",
  hiveVideo: "Ma0Bp2rP48s",
};

export const covers = {
  patientInsights: "patient-insights",
  aiArticle: "childrens-hospital-ai",
  anyhau: "anyhau",
} as const;

export const projects = [
  {
    id: "projectPatientInsightsTitle",
    labelId: "workNodePatientInsights",
    image: covers.patientInsights,
    hrefEN: LINKS.patientInsights,
    hrefFI: LINKS.patientInsights,
  },
  {
    id: "projectMedicalPocTitle",
    labelId: "workNodePoc",
    image: covers.aiArticle,
    hrefEN: LINKS.aiArticle,
    hrefFI: LINKS.aiArticle,
  },
  { id: "projectIctDaysTitle", labelId: "workNodeIct" },
  {
    id: "projectAnyhauTitle",
    labelId: "workNodeAnyhau",
    image: covers.anyhau,
    hrefEN: LINKS.anyhauEN,
    hrefFI: LINKS.anyhauFI,
  },
] as const;

/** The Neural Decompiler's tools. */
export const neuralStack = [
  "Python",
  "PyTorch",
  "TransformerLens",
  "Pythia",
  "pytest",
  "uv",
] as const;

/**
 * The skills a quick read leads with, grouped as on the CV, the AI work
 * second: what the About text names, the AI work and its tools, testing.
 */
export const keySkills = [
  {
    id: "skillsCatFrontendMobile",
    items: ["React", "Next.js", "React Native", "TypeScript", "Expo"],
  },
  {
    id: "skillsCatAi",
    items: [
      "Python",
      "PyTorch",
      "TransformerLens",
      "GitHub Copilot",
      "OpenAI Codex",
      "Claude",
      "Cursor",
    ],
  },
  {
    id: "skillsCatBackendApis",
    items: ["Node.js", "GraphQL", "PostgreSQL", "Elasticsearch"],
  },
  {
    id: "skillsCatCloudDevOps",
    items: [
      "Azure",
      "AKS",
      "Terraform",
      "Docker",
      "Kubernetes",
      "Azure DevOps",
      "CI/CD",
    ],
  },
  {
    id: "skillsCatTesting",
    items: ["Playwright", "Jest", "Cypress", "Detox"],
  },
] as const;

export const categories = [
  {
    id: "skillsCatFrontend",
    items: [
      "React",
      "Next.js",
      "TypeScript",
      "GraphQL",
      "HTML5",
      "CSS3",
      "JavaScript",
    ],
  },
  {
    id: "skillsCatMobileCloud",
    items: [
      "React Native",
      "Expo",
      "EAS",
      "MapLibre",
      "Protomaps/PMTiles",
      "Cloudflare Workers",
      "Cloudflare R2",
      "Supabase",
      "Auth0",
      "WeatherAPI",
    ],
  },
  {
    id: "skillsCatBackend",
    items: [
      "Node.js/Express",
      "Azure Functions",
      "PHP",
      "PostgreSQL",
      "MySQL",
      "MongoDB",
      "MariaDB",
      "Redis",
      "Elasticsearch",
      "GraphQL",
    ],
  },
  {
    id: "skillsCatAi",
    items: [
      "Python",
      "PyTorch",
      "TransformerLens",
      "Pythia",
      "GitHub Copilot",
      "OpenAI Codex",
      "Claude",
      "Cursor",
    ],
  },
  {
    id: "skillsCatTools",
    items: [
      "Azure DevOps",
      "Azure Cloud",
      "Terraform",
      "Helm",
      "Databricks",
      "GitHub",
      "GitLab",
      "Git",
      "CI/CD pipelines",
      "Docker",
      "Kubernetes",
      "AKS",
      "HAProxy",
      "Kibana",
      "Application Insights",
      "OpenTelemetry",
      "Figma",
      "Playwright",
      "Cypress",
      "Jest",
      "Vitest",
      "Asana",
      "Atlassian",
      "Jira",
      "Confluence",
      "Contentful",
      "Miro",
      "MAMP",
      "XAMPP",
      "LAMP",
      "phpMyAdmin",
      "pgAdmin",
      "DataGrip",
      "Postico 2",
      "DBeaver",
      "Mongoose",
      "Postman",
      "Lucidchart",
      "Bulma",
      "MUI",
      "Tailwind",
      "Redux",
      "Recoil",
      "Jotai",
      "VS Code",
      "IntelliJ IDEA",
      "Vim",
      "CLI",
      "Termux",
    ],
  },
] as const;
export const explorerScreenshots = [
  {
    src: "explorer/map-tracking.webp",
    titleId: "projectExplorerScreenshotMapTrackingTitle",
    altId: "projectExplorerScreenshotMapTracking",
  },
  {
    src: "explorer/map-stopped.webp",
    titleId: "projectExplorerScreenshotMapStoppedTitle",
    altId: "projectExplorerScreenshotMapStopped",
  },
  {
    src: "explorer/home-active-expedition.webp",
    titleId: "projectExplorerScreenshotHomeTitle",
    altId: "projectExplorerScreenshotHomeAlt",
  },
  {
    src: "explorer/expeditions-list.webp",
    titleId: "projectExplorerScreenshotExpeditionsTitle",
    altId: "projectExplorerScreenshotExpeditionsAlt",
  },
  {
    src: "explorer/profile-summary.webp",
    titleId: "projectExplorerScreenshotProfileTitle",
    altId: "projectExplorerScreenshotProfileAlt",
  },
  {
    src: "explorer/measure-distance.webp",
    titleId: "projectExplorerScreenshotMeasureTitle",
    altId: "projectExplorerScreenshotMeasureAlt",
  },
  {
    src: "explorer/log-type-picker.webp",
    titleId: "projectExplorerScreenshotLogTypeTitle",
    altId: "projectExplorerScreenshotLogTypeAlt",
  },
  {
    src: "explorer/log-layout-customize.webp",
    titleId: "projectExplorerScreenshotCustomizeTitle",
    altId: "projectExplorerScreenshotCustomizeAlt",
  },
  {
    src: "explorer/logs-overview.webp",
    titleId: "projectExplorerScreenshotLogsOverviewTitle",
    altId: "projectExplorerScreenshotLogsOverview",
  },
  {
    src: "explorer/logs-records.webp",
    titleId: "projectExplorerScreenshotLogsRecordsTitle",
    altId: "projectExplorerScreenshotLogsRecords",
  },
  {
    src: "explorer/log-details-weather.webp",
    titleId: "projectExplorerScreenshotLogDetailsTitle",
    altId: "projectExplorerScreenshotLogDetailsAlt",
  },
  {
    src: "explorer/logs-selection.webp",
    titleId: "projectExplorerScreenshotLogsSelectionTitle",
    altId: "projectExplorerScreenshotLogsSelection",
  },
] as const;

export const explorerCapabilities = [
  {
    anchor: "explorer-maps",
    titleId: "projectExplorerCapabilityTopoTitle",
    bodyId: "projectExplorerCapabilityTopoBody",
    screens: ["explorer/map-tracking.webp", "explorer/map-stopped.webp"],
  },
  {
    anchor: "explorer-precision",
    titleId: "projectExplorerCapabilityPrecisionTitle",
    bodyId: "projectExplorerCapabilityPrecisionBody",
    screens: [
      "explorer/measure-distance.webp",
      "explorer/profile-summary.webp",
    ],
  },
  {
    anchor: "explorer-capture",
    titleId: "projectExplorerCapabilityCaptureTitle",
    bodyId: "projectExplorerCapabilityCaptureBody",
    screens: [
      "explorer/log-type-picker.webp",
      "explorer/log-details-weather.webp",
    ],
  },
  {
    anchor: "explorer-cloud",
    titleId: "projectExplorerCapabilityCloudTitle",
    bodyId: "projectExplorerCapabilityCloudBody",
    screens: [
      "explorer/home-active-expedition.webp",
      "explorer/expeditions-list.webp",
    ],
  },
] as const;

export const explorerDetailGroups = [
  {
    titleId: "projectExplorerDetailMobileHeading",
    items: [
      "projectExplorerDetailMobileItemOffline",
      "projectExplorerDetailMobileItemPrecision",
      "projectExplorerDetailMobileItemCapture",
    ],
  },
  {
    titleId: "projectExplorerDetailInfraHeading",
    items: [
      "projectExplorerDetailInfraItemCloudflare",
      "projectExplorerDetailInfraItemSupabase",
      "projectExplorerDetailInfraItemRelease",
    ],
  },
  {
    titleId: "projectExplorerDetailWebHeading",
    items: [
      "projectExplorerDetailWebItemWorkspace",
      "projectExplorerDetailWebItemReporting",
    ],
  },
] as const;

export const explorerStack = [
  "React Native",
  "Expo",
  "TypeScript",
  "MapLibre",
  "Protomaps/PMTiles",
  "Cloudflare R2/Workers",
  "Supabase",
  "Auth0",
  "EAS",
  "WeatherAPI",
] as const;

export const career = [
  "TietoCaretech",
  "Anyhau",
  "Hive",
  "TekijaRent",
  "Kotipalvelu",
  "Lumundoo",
  "Aaltovoima",
  "Enersense",
  "Deltamarin",
  "SataEdu",
  "Bkszc",
] as const;
export type CareerEntry = (typeof career)[number];
export const certification = "Microsoft Certified: Azure Fundamentals (AZ-900)";

export const recentCareer = [
  "TietoCaretech",
  "Anyhau",
  "Hive",
] as const satisfies readonly CareerEntry[];
export const highlights: readonly CareerEntry[] = [...recentCareer, "SataEdu"];
