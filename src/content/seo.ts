import type { AppLocale } from "./messages";

export const SITE_URL = "https://mobahug.github.io/gaborulenius_new/";
export const SITE_NAME = "Gábor Ulenius Portfolio";
export const canonicalUrl = (locale: AppLocale) =>
  SITE_URL + (locale === "fi" ? "?lang=fi" : "");
/** Rendered from the cover by tools/media.mjs. */
export const SOCIAL_IMAGE_URL = `${SITE_URL}social-card.jpg`;
export const SOCIAL_IMAGE_WIDTH = 1200;
export const SOCIAL_IMAGE_HEIGHT = 630;
const PROFILE_IMAGE_URL = `${SITE_URL}images/profile2-small.webp`;
export const LINKEDIN_URL =
  "https://www.linkedin.com/in/g%C3%A0bor-horv%C3%A0th-ulenius-07526719a/";
export const GITHUB_URL = "https://github.com/mobahug";
export const INSTAGRAM_URL = "https://www.instagram.com/mobahug/";
export const YOUTUBE_URL = "https://www.youtube.com/@mobahug";
export const EMAIL = "gaborulenius@gmail.com";
export const NEURAL_REPOSITORY_URL =
  "https://github.com/mobahug/neural-decompiler";
export const EXPLORER_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.mobahugstudio.theexplorer";

export const TIETO_CAREERS_PROFILE_URL =
  "https://careers.tieto.com/career-story/2025-5/gabor-horvath-ulenius-a-non-traditional-journey-into-coding";

type SeoContent = {
  title: string;
  description: string;
  ogLocale: string;
  ogLocaleAlternate: string;
  imageAlt: string;
};

export const SEO_BY_LOCALE: Record<AppLocale, SeoContent> = {
  en: {
    title:
      "Gábor Ulenius | Full-Stack Developer in Finland | Healthcare Data & AI",
    description:
      "Gábor Ulenius is a full-stack developer in Espoo, Finland. Explore his work in healthcare, cloud and AI, including Lifecare Patient Insights at Tieto Caretech.",
    ogLocale: "en_US",
    ogLocaleAlternate: "fi_FI",
    imageAlt:
      "Gábor Ulenius, Full-Stack Developer in Espoo, Finland. A sunlit jungle trail leads into the mountains.",
  },
  fi: {
    title:
      "Gábor Ulenius | Full stack -kehittäjä Suomessa | Terveysdata ja tekoäly",
    description:
      "Gábor Ulenius on espoolainen full stack -kehittäjä ja Lifecare Patient Insightsin pääkehittäjä Tieto Caretechillä. Tutustu terveydenhuollon, pilven ja tekoälyn projekteihin.",
    ogLocale: "fi_FI",
    ogLocaleAlternate: "en_US",
    imageAlt:
      "Gábor Ulenius, full stack -kehittäjä Espoosta. Auringon valaisema viidakkopolku johtaa vuorille.",
  },
};

export const RECRUITER_KEYWORDS = [
  "Gábor Ulenius",
  "Gábor Horváth-Ulenius",
  "Full-Stack Developer Finland",
  "web application developer",
  "cloud delivery developer",
  "healthcare software developer",
  "AI developer",
  "Tieto Caretech",
  "Lifecare Patient Insights",
  "Espoo",
].join(", ");

export const getStructuredData = (locale: AppLocale) => {
  const seo = SEO_BY_LOCALE[locale];
  const language = locale === "fi" ? "fi-FI" : "en";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${SITE_URL}#profile-page`,
        url: canonicalUrl(locale),
        name: "Gábor Ulenius | Full-Stack Developer Portfolio",
        description: seo.description,
        inLanguage: language,
        about: {
          "@id": `${SITE_URL}#person`,
        },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: PROFILE_IMAGE_URL,
          width: 860,
          height: 860,
        },
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}#person`,
        name: "Gábor Ulenius",
        // Every spelling a search may use: the CV (no accents), LinkedIn and
        // the Tieto story (grave accents).
        alternateName: [
          "Gábor Horváth-Ulenius",
          "Gabor Ulenius",
          "Gabor Horvath-Ulenius",
          "Gàbor Horvàth-Ulenius",
        ],
        jobTitle: "Full-Stack Developer",
        description:
          "Espoo-based Full-Stack Developer at Tieto Caretech and primary developer of Lifecare Patient Insights, which brings patient information from multiple systems into one view for healthcare professionals.",
        url: SITE_URL,
        image: PROFILE_IMAGE_URL,
        email: `mailto:${EMAIL}`,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Espoo",
          addressCountry: "FI",
        },
        alumniOf: {
          "@type": "EducationalOrganization",
          name: "Hive Helsinki",
        },
        worksFor: {
          "@type": "Organization",
          name: "Tieto Caretech",
        },
        knowsAbout: [
          "Lifecare Patient Insights",
          "Web application development",
          "Backend services",
          "Cloud delivery",
          "Release automation",
          "Observability",
          "Healthcare software",
          "Healthcare data platforms",
          "Generative AI",
        ],
        sameAs: [
          LINKEDIN_URL,
          GITHUB_URL,
          INSTAGRAM_URL,
          YOUTUBE_URL,
          TIETO_CAREERS_PROFILE_URL,
        ],
      },
    ],
  };
};
