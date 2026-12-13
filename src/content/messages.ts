import en from "./en";
import fi from "./fi";

export type AppLocale = "en" | "fi";
export type Messages = Record<keyof typeof en, string>;
export const languages: Record<AppLocale, Messages> = { en, fi };
