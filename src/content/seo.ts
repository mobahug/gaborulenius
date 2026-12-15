import { languages, type AppLocale } from "./messages";

export const SITE_URL = "https://mobahug.github.io/gaborulenius_new/";
const SITE_NAME = "Gábor Ulenius Portfolio";
// Both documents are usable by crawlers and share the same static assets.
export const localeFile = (lang: AppLocale) => (lang === "fi" ? "fi.html" : "");
const canonicalUrl = (lang: AppLocale) => SITE_URL + localeFile(lang);
export const alternates = {
  en: canonicalUrl("en"),
  fi: canonicalUrl("fi"),
  "x-default": SITE_URL,
};
/** Generated from the 3D cover and the opening morpho by tools/brand.mjs. */
const cardFile = (lang: AppLocale) =>
  lang === "fi" ? "social-card-fi.jpg" : "social-card.jpg";
const SOCIAL_IMAGE_WIDTH = 1200;
const SOCIAL_IMAGE_HEIGHT = 630;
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
  profile: string;
};

const SEO_BY_LOCALE: Record<AppLocale, SeoContent> = {
  en: {
    title: "Gábor Ulenius | Full-Stack Developer in Espoo, Finland",
    description:
      "Explore Gábor Ulenius’s work on Lifecare Patient Insights at Tieto Caretech, his offline mapping app The Explorer and his AI research project Neural Decompiler.",
    ogLocale: "en_US",
    ogLocaleAlternate: "fi_FI",
    imageAlt:
      "A blue morpho butterfly above Gábor Ulenius’s name, role and location on a sunlit rainforest trail.",
    profile:
      "Full-stack developer in Espoo, Finland and primary developer of Lifecare Patient Insights at Tieto Caretech. The application brings patient records from multiple systems into one view for clinicians.",
  },
  fi: {
    title: "Gábor Ulenius | Full stack -kehittäjä Espoosta",
    description:
      "Tutustu Gábor Uleniuksen työhön Tieto Caretechillä, The Explorer -karttasovellukseen ja Neural Decompiler -tutkimukseen kielimallien toiminnasta.",
    ogLocale: "fi_FI",
    ogLocaleAlternate: "en_US",
    imageAlt:
      "Sininen perhonen Gábor Uleniuksen nimen yläpuolella. Kuvassa näkyvät myös ammatti, asuinpaikka ja auringon valaisema viidakkopolku.",
    profile:
      "Espoolainen full stack -kehittäjä ja Lifecare Patient Insightsin pääkehittäjä Tieto Caretechillä. Sovellus kokoaa eri järjestelmien potilastiedot terveydenhuollon ammattilaisille yhteen näkymään.",
  },
};

const RECRUITER_KEYWORDS = [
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

const getStructuredData = (locale: AppLocale) => {
  const seo = SEO_BY_LOCALE[locale];
  const page = canonicalUrl(locale);
  const t = languages[locale];
  const person = { "@id": SITE_URL + "#person" };
  const language = locale === "fi" ? "fi-FI" : "en";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${page}#profile-page`,
        url: page,
        name: seo.title,
        description: seo.description,
        inLanguage: language,
        mainEntity: person,
        isPartOf: { "@id": SITE_URL + "#website" },
        hasPart: [
          {
            "@type": "CreativeWork",
            "@id": page + "#explorer",
            name: t.projectExplorerTitle,
            description: t.explorerIntro,
            url: page + "#explorer",
            sameAs: EXPLORER_PLAY_URL,
            creator: person,
          },
          {
            "@type": "SoftwareSourceCode",
            "@id": page + "#neural",
            name: t.neuralTitle,
            description: t.neuralIntro,
            url: page + "#neural",
            codeRepository: NEURAL_REPOSITORY_URL,
            programmingLanguage: "Python",
            creator: person,
          },
        ],
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: PROFILE_IMAGE_URL,
          width: 860,
          height: 860,
        },
      },
      {
        "@type": "Person",
        ...person,
        name: "Gábor Ulenius",
        // Every spelling a search may use: the CV (no accents), LinkedIn and
        // the Tieto story (grave accents).
        alternateName: [
          "Gábor Horváth-Ulenius",
          "Gabor Ulenius",
          "Gabor Horvath-Ulenius",
          "Gàbor Horvàth-Ulenius",
        ],
        jobTitle: t.role,
        description: seo.profile,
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
      {
        "@type": "WebSite",
        "@id": SITE_URL + "#website",
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: ["en", "fi-FI"],
        author: person,
      },
    ],
  };
};

export function metadata(locale: AppLocale) {
  const { title, description, ogLocale, ogLocaleAlternate, imageAlt } =
    SEO_BY_LOCALE[locale];
  const url = canonicalUrl(locale);
  const image = SITE_URL + cardFile(locale) + "?v=morpho";
  return {
    title,
    url,
    graph: getStructuredData(locale),
    names: {
      description,
      author: "Gábor Ulenius",
      keywords: RECRUITER_KEYWORDS,
      robots: "index,follow,max-image-preview:large",
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": description,
      "twitter:image": image,
      "twitter:image:alt": imageAlt,
    },
    properties: {
      "og:title": title,
      "og:description": description,
      "og:type": "website",
      "og:site_name": SITE_NAME,
      "og:url": url,
      "og:locale": ogLocale,
      "og:locale:alternate": ogLocaleAlternate,
      "og:image": image,
      "og:image:secure_url": image,
      "og:image:type": "image/jpeg",
      "og:image:width": String(SOCIAL_IMAGE_WIDTH),
      "og:image:height": String(SOCIAL_IMAGE_HEIGHT),
      "og:image:alt": imageAlt,
    },
  };
}
