export default {
  loadingJourney: "Loading the journey",
  skipIntro: "Skip intro",
  navShowParts: "Show the parts of {section}",
  navHideParts: "Hide the parts of {section}",
  navAboutStory: "My story",
  navNeuralMethod: "Method",
  navExplorerMaps: "Offline maps",
  navExplorerPrecision: "Field precision",
  navExplorerCapture: "Field capture",
  navExplorerCloud: "Cloud platform",
  noLinkAvailable: "(no link available)",
  qualificationTabs: "Experience views",
  qualificationTabTimeline: "Timeline",
  qualificationHeadingHighlights: "Professional Highlights",
  playHive: "Play the Hive Helsinki video",
  navHome: "Home",
  navAbout: "About",
  navProjects: "Projects",
  navExperience: "Experience",
  navSkills: "Skills & Tools",
  navSections: "Sections",
  navAboutMe: "About me",
  navNeural: "Neural Decompiler",
  navExplorer: "The Explorer",
  navExplorerBuilt: "How it's built",
  navHighlights: "Highlights",
  navWorkProjects: "Work projects",
  navContact: "Contact",
  navLanguage: "Language",
  buttonClose: "Close",
  quickRead: "Quick read",
  /* ---------- Quick read ---------- */
  qrRole: "Full-Stack Developer in Espoo, Finland",
  qrPersonalProjects: "Personal projects",
  qrEducation: "Education",
  qrCertification: "Certification",
  /* ---------- Home titles ---------- */
  homeSubtitle:
    "Currently at Tieto Caretech, developing Lifecare Patient Insights for healthcare professionals, from React UIs to Azure infrastructure.",
  /* ---------- About titles ---------- */
  aboutBody:
    "I’m the primary developer of Lifecare Patient Insights at Tieto Caretech. It brings patient information from multiple systems into one view for healthcare professionals. I work across the stack with <b>React</b>/<b>TypeScript</b>, <b>Node.js</b>, <b>GraphQL</b>, <b>PostgreSQL</b> and <b>Azure</b> (<b>Docker</b>, <b>Kubernetes</b>, <b>Terraform</b>, <b>Helm</b>), from test environments to production releases. I’ve also worked on LLM-based AI prototypes, including a demo at ICT Days and a diagnostic tool piloted at the New Children’s Hospital for faster symptom-based searches.",
  aboutLocation: "Espoo, Finland",
  aboutEducation: "Hive Helsinki Alumni",
  aboutExperience: "{years} years of professional experience",
  aboutLanguages: "English (fluent) · Finnish (fluent) · Hungarian (native)",
  /* ---------- Project titles ---------- */
  projectPatientInsightsTitle:
    "As primary developer, maintaining and extending a healthcare application that brings patient information from multiple systems into one view for healthcare professionals across several customer environments (product page in Finnish).",
  projectMedicalPocTitle:
    "Played a key role in an AI proof of concept at Helsinki’s New Children’s Hospital, helping clinicians find relevant information faster in medical documents.",
  projectIctDaysTitle:
    "Contributed significantly, as part of the team, to an LLM-based AI solution for ATK-päivät, Finland’s largest healthcare IT event.",
  projectAnyhauTitle:
    "Worked with the 2022 Diili winner to launch a greenfield platform for online pet-service bookings.",
  /* ---------- Helpers ---------- */
  projectExplorerTitle: "The Explorer",
  projectExplorerSummary:
    "A mobile fieldwork app for remote conservation expeditions, built to capture reliable offline GPS trails, ecological zones, media, and structured environmental observations for later sync and review.",
  projectExplorerCapabilityTopoTitle: "Offline topographic maps",
  projectExplorerCapabilityTopoBody:
    "MapLibre + Protomaps/PMTiles power offline topographic maps, with Cloudflare R2/Workers serving tiles and country downloads for remote field use.",
  projectExplorerCapabilityPrecisionTitle: "Field precision",
  projectExplorerCapabilityPrecisionBody:
    "High-accuracy foreground/background GPS records expedition trails, while WGS84 geodesic ruler and distance calculations avoid rough map approximations.",
  projectExplorerCapabilityCaptureTitle: "Structured field capture",
  projectExplorerCapabilityCaptureBody:
    "Conservation-focused logs cover wildlife, vegetation, water samples, threats, waypoints, photos, insects, voice notes, weather, and ecological zones.",
  projectExplorerCapabilityCloudTitle: "Cloud platform",
  projectExplorerCapabilityCloudBody:
    "Local data remains usable offline. When connectivity returns, Supabase, Auth0, and EAS-backed builds support sync, secure access, and later review workflows.",
  projectExplorerWhyHeading: "Built for remote conservation fieldwork",
  projectExplorerDetailMobileHeading: "Remote field capture",
  projectExplorerDetailMobileItemOffline:
    "Local-first storage keeps active and archived expeditions, logs, zones, trail points, and media usable in remote areas without network access.",
  projectExplorerDetailMobileItemPrecision:
    "Background tracking records high-accuracy GPS trails, marks gaps and stops instead of drawing false connectors, and uses WGS84 geodesic measurement for ruler and trail distances.",
  projectExplorerDetailMobileItemCapture:
    "Structured logging supports wildlife, vegetation, water and hydrology, threats, waypoints, campsites, photos, insects, tags, notes, weather snapshots, and custom log boards.",
  projectExplorerDetailInfraHeading: "Infrastructure",
  projectExplorerDetailInfraItemCloudflare:
    "MapLibre basemaps use Protomaps/PMTiles delivered by Cloudflare R2/Workers with topographic hillshade, contour layers, and offline download controls.",
  projectExplorerDetailInfraItemSupabase:
    "Supabase stores expedition records, media, RLS policies, Edge Functions, sync state, PMTiles tokens, and weather snapshots.",
  projectExplorerDetailInfraItemRelease:
    "Auth0 secures sign-in and cloud access, while EAS handles Android release builds and production environment variables.",
  projectExplorerDetailWebHeading: "Review and reporting",
  projectExplorerDetailWebItemWorkspace:
    "The read-only web companion preserves field provenance while helping teams review synced expeditions, logs, trails, zones, photos, and structured metadata.",
  projectExplorerDetailWebItemReporting:
    "The reporting view supports map review, dashboards, GeoJSON/GPX/KML/CSV/ZIP exports, print-ready reports, Auth0, Supabase, MapLibre, and PMTiles.",
  stackHeading: "Stack",
  projectExplorerScreenshotHomeTitle: "Active expedition home",
  projectExplorerScreenshotHomeAlt:
    "Explorer home screen with active expedition card, sync prompt, and field summary",
  projectExplorerScreenshotMapTrackingTitle: "Live topo map tracking",
  projectExplorerScreenshotMapTracking:
    "Explorer map view with GPS tracking, route, zone overlay, and log markers",
  projectExplorerScreenshotMeasureTitle: "Geodesic ruler",
  projectExplorerScreenshotMeasureAlt:
    "Explorer measure distance screen with dashed ruler segments over a topographic map",
  projectExplorerScreenshotLogTypeTitle: "Scientific log picker",
  projectExplorerScreenshotLogTypeAlt:
    "Explorer new log screen with selectable scientific log categories",
  projectExplorerScreenshotCustomizeTitle: "Custom log board",
  projectExplorerScreenshotCustomizeAlt:
    "Explorer customize layout screen for reordering and hiding log types",
  projectExplorerScreenshotLogDetailsTitle: "Log detail with weather",
  projectExplorerScreenshotLogDetailsAlt:
    "Explorer log detail screen with wildlife attributes, coordinates, tags, and weather data",
  projectExplorerScreenshotLogsOverviewTitle: "Chronological logs",
  projectExplorerScreenshotLogsOverview:
    "Explorer chronological logs screen with field records",
  projectExplorerScreenshotExpeditionsTitle: "Expedition library",
  projectExplorerScreenshotExpeditionsAlt:
    "Explorer expeditions list with active and ended expedition cards",
  projectExplorerScreenshotProfileTitle: "Research profile",
  projectExplorerScreenshotProfileAlt:
    "Explorer profile screen with researcher stats and fieldwork summary",
  projectExplorerScreenshotMapStoppedTitle: "Offline map prompt",
  projectExplorerScreenshotMapStopped:
    "Explorer map view with GPS stopped and offline map prompt",
  projectExplorerScreenshotLogsSelectionTitle: "Export selection",
  projectExplorerScreenshotLogsSelection:
    "Explorer logs export selection screen",
  projectExplorerScreenshotLogsRecordsTitle: "Expedition log cards",
  projectExplorerScreenshotLogsRecords:
    "Explorer expedition logs with photo and observation records",
  buttonReadMore: "Read More",
  qualificationHeadingTimeline: "Full Timeline",

  /* Event titles + dates */
  eventTietoCaretechTitle: "Full-Stack Developer – Tieto Caretech",
  eventTietoCaretechWhen: "Espoo, 2023 – Present",

  eventAnyhauTitle: "Full-Stack Developer – Anyhau Oy",
  eventAnyhauWhen: "Espoo, 2022 – 2023",

  eventHiveTitle: "Computer Programming – Hive Helsinki",
  eventHiveWhen: "Helsinki, 2021 – 2023",

  eventSataEduTitle: "Finnish Language School – SataEdu",
  eventSataEduWhen: "Rauma, 2016 – 2017",

  eventTekijaRentTitle: "Scaffolder – Tekijä Rent Oy",
  eventTekijaRentWhen: "Espoo, 2020 – 2021",

  eventKotipalveluTitle: "Housekeeper – Kotipalvelu Ykköset Oy",
  eventKotipalveluWhen: "Espoo, 2019 – 2020",

  eventLumundooTitle: "Founder of Lumundoo – Self-employed",
  eventLumundooWhen: "Espoo, 2018 – 2019",

  eventAaltovoimaTitle: "Mover/Housekeeper – Aaltovoima Oy",
  eventAaltovoimaWhen: "Espoo, 2018 – 2019",

  eventEnersenseTitle: "Final Cleaner – Enersense International Oyj / VMP Oy",
  eventEnersenseWhen: "Rauma, 2017 – 2018",

  eventDeltamarinTitle: "Ship Designer – Deltamarin Oy",
  eventDeltamarinWhen: "Rauma, 2017",

  eventBkszcTitle: "Construction Technician – BKSZC Schulek Frigyes",
  eventBkszcWhen: "Budapest, 2011 – 2016",

  /* Event details */
  eventTietoCaretechP1:
    "I’m the primary developer of Lifecare Patient Insights, a healthcare application that brings patient information from multiple systems into one unified view for healthcare professionals, and I maintain and extend it across multiple customer environments.",
  eventTietoCaretechP2:
    "My work spans React, TypeScript, Node.js, GraphQL, PostgreSQL and WebSockets, as well as Azure, Kubernetes, Terraform, CI/CD pipelines, security and production deployments. I also help maintain our shared UI component library.",
  eventTietoCaretechNotable: "Notable contributions",
  eventTietoCaretechB1:
    "Set up two complete test environments on my own, from infrastructure provisioning and database seeding to pipelines and application deployments, and am now preparing another customer environment.",
  eventTietoCaretechB2:
    "Handle production releases and infrastructure changes, such as platform upgrades, traffic routing, search operations, private networking and secret rotation.",
  eventTietoCaretechB3:
    "Run several AI coding agents (Claude Code, Codex) in parallel, reviewing, testing and integrating their changes myself: the work moves much faster, and I stay responsible for what reaches production.",
  eventTietoCaretechB4:
    "Developed LLM-based AI prototypes, including an ICT Days demo and a New Children’s Hospital diagnostic-support proof of concept.",
  eventAnyhauP1:
    "Built a greenfield web application for booking pet-related services, in collaboration with the 2022 Diili winner, using Next.js, Material UI and MongoDB. The platform lets providers list services and customers book and pay online.",
  eventHiveP1:
    "Completed a project-based program focused on teamwork, problem-solving and self-directed learning, strengthening collaboration, critical thinking and adaptability in real-world software projects.",
  eventSataEduP1:
    "Finished the TE Office’s SataEdu integration course (A2 level) with daily lessons in practical Finnish, workplace vocabulary and social skills.",
  eventSataEduP2:
    "Earned an A2 certificate and continued self-study to reach conversational fluency.",
  /* ─── Tekijä Rent ─────────────────────── */
  eventTekijaRentP1:
    "I led a team of scaffolders—delegating tasks, providing hands-on guidance, and coordinating workflows to meet tight metro-construction milestones. I also organised scaffold storage and managed full build-up and dismantling across the Soukka-station project, ensuring efficient and safe operations.",

  /* ─── Kotipalvelu Ykköset ─────────────── */
  eventKotipalveluP1:
    "I served as a full-time housekeeper at Kotipalvelu Ykköset (Aug 2019 – Jun 2020), delivering thorough cleaning, organising living spaces and maintaining impeccable hygiene standards for residential clients.",

  /* ─── Lumundoo ────────────────────────── */
  eventLumundooP1:
    "From Dec 2018 to Dec 2019 I founded and operated a dropshipping business in Espoo, handling everything from customer care to inventory and website management. I negotiated influencer partnerships, coordinated mailings and marketing materials, and gained foundational coding experience by building and maintaining my e-commerce site.",

  /* ─── Aaltovoima ──────────────────────── */
  eventAaltovoimaP1:
    "As a part-time mover and housekeeper at Aaltovoima Oy (Jun 2018 – Aug 2019) I delivered seamless relocation and cleaning services across Espoo and Helsinki—coordinating packing, loading, transport and unloading with care and efficiency, then performing detailed cleaning before and after each move to exceed client expectations.",

  /* ─── Enersense / VMP ─────────────────── */
  eventEnersenseP1:
    "Performed meticulous final cleaning of rooms, equipment and support systems at the Olkiluoto 3 nuclear power plant, meeting strict decontamination standards. Rigorously followed STUK radiation-safety rules, used required PPE, maintained cleaning logs and cooperated with maintenance crews to keep the outage schedule on track.",

  /* ─── Deltamarin ──────────────────────── */
  eventDeltamarinP1:
    "Completed a four-month internship at Deltamarin, shadowing senior naval architects and absorbing ship-design workflows. Reviewed drawings, attended design reviews and drafted simple components in AutoCAD—building a solid foundation in ship-design principles and CAD practices.",

  /* ─── BKSZC Schulek ──────────────────── */
  eventBkszcP1:
    "Finished a five-year bilingual Building-Construction Technology programme at BKSZC Schulek Frigyes (2011-2016), mastering technical-drawing fundamentals and architectural plan development.",
  eventBkszcP2:
    "Developed practical construction skills in masonry, wall building and formwork workshops, turning drawings into on-site structures.",
  eventBkszcP3:
    "Produced numerous house-drawing projects with proper scale and dimensioning, and used ArchiCAD for structural models, quantity take-offs and load calculations.",

  /* Skills & Tools */
  skillsToolsHeading: "Skills & Tools",
  skillsCatFrontend: "Frontend",
  skillsCatMobileCloud: "Mobile, Maps & Cloud",
  skillsCatBackend: "Backend",
  skillsCatTools: "Tools",
  skillsCatAi: "AI & ML",
  skillsCatFrontendMobile: "Frontend & Mobile",
  skillsCatBackendApis: "Backend & APIs",
  skillsCatCloudDevOps: "Cloud & DevOps",
  skillsCatTesting: "Testing",

  /* Contact section */
  contactHeading: "Let’s Connect",
  contactIntro:
    "Navigating the digital jungle for your next project or a new team member? Whether it's a groundbreaking idea, a collaborative adventure, or an exciting opportunity, I'm ready to explore. Let's connect and create something wild!",
  contactCopyEmail: "Copy the email address",
  contactEmailCopied: "Email address copied",

  /* Footer */
  footerCopyright: "© {year} Gábor Ulenius. All rights reserved",

  /*Links */
  linkThumbnailTitleTietoCaretechPatientInsights:
    "Lifecare Patient Insights – the patient’s story in one view",
  linkThumbnailDescriptionTietoCaretechPatientInsights:
    "Brings patient data from different systems, including decommissioned ones, into one easy-to-use view for clinicians. Product page in Finnish.",
  linkThumbnailTitleTietoCaretechPoc:
    "Generative AI pilot assists clinicians at New Children’s Hospital",
  linkThumbnailDescriptionTietoCaretechPoc:
    "An LLM-based pilot helps clinicians at Helsinki’s New Children’s Hospital find the right information faster in medical documents.",
  linkThumbnailTitleAnyhau: "Anyhau",
  linkThumbnailDescriptionAnyhau: "Find the best services for your pet",
  linkThumbnailTitleHive: "Hive Helsinki",
  linkThumbnailDescriptionHive:
    "Hive Helsinki is a new kind of coding school that preps you to launch your future-proof career through collaborative, project-based learning.",
  linkThumbnailTitleGabor: "A non-traditional journey into coding and AI",
  linkThumbnailDescriptionGabor:
    "Gábor shares how he moved into software development and now builds AI solutions at Tieto Caretech.",
  storyRead: "Read the story",
  linkThumbnailReadingTime: "{minutes} min read",
  /* ---------- Journey: Neural Decompiler ---------- */
  neuralQuestion: "What is a neural network actually computing?",
  neuralTitle: "Neural Decompiler",
  neuralTag: "Personal research project · Mechanistic interpretability",
  neuralSummary:
    "A mechanistic-interpretability research project investigating whether the computations a transformer language model has learned can be turned into increasingly complete, causal and human-understandable explanations.",
  neuralCaseStudy:
    "The current case study follows how Pythia-70M picks a plural noun after a count word, tracing the signal from the cue's encoding through attention heads and MLP neurons to the model's output.",
  neuralMethodHeading: "How the research works",
  neuralMethod1:
    "Small, reproducible experiments on open Pythia models, each preregistered with its controls, competing explanations and success criteria before it runs.",
  neuralMethod2:
    "Predictions are committed before the confirmation data is touched, and every conclusion is limited to the models, tasks, prompts and interventions actually tested.",
  neuralMethod3:
    "Negative and contradictory results stay on record in a claim registry and an anomaly registry instead of being quietly dropped.",
  neuralRepoLink: "Explore the research on GitHub",
  /* ---------- Journey: The Explorer / Work ---------- */
  projectExplorerTag: "Hobby project · Mobile fieldwork app",
  projectExplorerPlayLink: "The Explorer on Google Play",
  projectWorkHeading: "Work projects",
  workNodePatientInsights: "Lifecare Patient Insights",
  workNodePoc: "Clinical AI proof of concept",
  workNodeIct: "LLM solution for ATK-päivät",
  workNodeAnyhau: "Anyhau booking platform",
  /* ---------- Navigation controls ---------- */
  navMenu: "Open menu",
  /* Journey and reading controls */

  soundOn: "Sound on",
  soundOff: "Sound off",
  noSound: "Audio unavailable",
  journey: "Journey",
  scroll: "Scroll to explore",
  back: "Back to top",
  next: "Next section",
  first: "Hi, I’m Gábor.",
  role: "Full-Stack Developer",
  shortSkills: "Skills",
  aboutMore: "More about me",
  view: "View project",
  cueLabel: "Choose a number",
  probeInstructions: "Change the number to see which ending the model prefers.",
  probeSwap: "Swap the signal",
  probeExplain:
    "Keep the words fixed and borrow one attention head’s output at “small” from the other sentence (L03.H04).",
  probeSource:
    "Recorded with Pythia-70M. The percentages compare these two endings only.",
  impact:
    "I built two test environments on my own, from infrastructure to deployment.",
  viewStudy: "Try the experiment",
  viewTimeline: "Full timeline",
  viewAll: "All skills & tools",
  jump: "Jump to a section",
  more: "View details",
  previousScreen: "Previous screenshot",
  nextScreen: "Next screenshot",
  gallery: "App screenshots",
  watch: "Watch on YouTube",
  print: "Print or save PDF",
  copyFail: "Select the address to copy it",
  motionOn: "Pause motion",
  motionOff: "Resume motion",
  skip: "Skip to content",
  lookAround:
    "Scroll to travel. Drag sideways to look around, or tap the water and wildlife.",
  startTour: "Play journey",
  stopTour: "Stop auto-scroll",
  trail: "Jungle trail",
  bridge: "Canopy bridge",
  lagoon: "The lagoon",
  reef: "Coral reef",
  ocean: "Open ocean",
  deep: "The depths",
  coast: "The shore",
  explorerIntro:
    "I built The Explorer for conservation teams working beyond mobile coverage. It records GPS trails, photos and field observations offline, then syncs them when the team reconnects.",
  neuralIntro:
    "What makes a language model choose “island” or “islands”? I traced that choice through Pythia-70M. You can change the answer by swapping a single signal.",
  profileIntro:
    "I’m a full-stack developer based in Espoo, Finland. I build cloud software for healthcare teams at Tieto Caretech. My personal projects explore AI, interactive 3D and tools for nature conservation.",
  projectsLead: "Personal project",
  contactLead: "Have a project in mind or a role you’d like to discuss?",
} as const;
