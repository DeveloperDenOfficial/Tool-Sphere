export const SUPPORTED_LOCALES = ['en', 'es', 'fr', 'de', 'hi'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const DICTIONARY: Record<SupportedLocale, { readonly heroTitle: string; readonly searchPlaceholder: string }> = {
  en: {
    heroTitle: 'Fast, private utilities for everyday work',
    searchPlaceholder: 'Search tools, formats, or tasks (e.g. json, compress pdf, jwt)...',
  },
  es: {
    heroTitle: 'Utilidades rápidas y privadas para el trabajo diario',
    searchPlaceholder: 'Buscar herramientas o formatos...',
  },
  fr: {
    heroTitle: 'Des utilitaires rapides et privés pour votre quotidien',
    searchPlaceholder: 'Rechercher des outils ou des formats...',
  },
  de: {
    heroTitle: 'Schnelle, private Werkzeuge für die tägliche Arbeit',
    searchPlaceholder: 'Tools oder Formate suchen...',
  },
  hi: {
    heroTitle: 'रोज़मर्रा के काम के लिए तेज़ और निजी टूल',
    searchPlaceholder: 'टूल या फ़ॉर्मेट खोजें...',
  },
};

export function getLocaleStrings(locale: SupportedLocale = 'en') {
  return DICTIONARY[locale] ?? DICTIONARY.en;
}

export function formatCurrencyMinor(amountMinor: number, currency = 'USD', locale: SupportedLocale = 'en'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amountMinor / 100);
}

export function formatUtcTimestamp(iso: string, locale: SupportedLocale = 'en'): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(iso));
}
