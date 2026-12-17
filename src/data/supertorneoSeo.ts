// Search and share metadata for the Christmas Supertorneo (/tournaments).
// Used at runtime (page title per language) and at build time by
// scripts/seo-tournaments.mjs, which writes a static copy of the page head so
// Google, WhatsApp and other link previews see it without running JavaScript.

export const SITE_URL = 'https://carlos-calle.pro';
export const TOURNAMENTS_URL = `${SITE_URL}/tournaments`;
export const SHARE_IMAGE = `${SITE_URL}/images/supertorneo-navidad-share.jpg`;
export const POSTER_IMAGE = `${SITE_URL}/images/torneo-gran-fiesta-del-padel.webp`;

export const SUPERTORNEO_SEO = {
  es: {
    title: 'Torneo de Pádel Las Palmas 19 de diciembre 2026 | Supertorneo de Navidad',
    description:
      'Supertorneo de Navidad de pádel en Las Palmas de Gran Canaria, sábado 19 de diciembre de 2026, todo el día. 6 equipos, 25€ con welcome pack, test de palas Adidas 2027, sorteos y premios. Inscripción cerrada.',
    shareTitle: 'Supertorneo de Navidad de Pádel · Sábado 19 de diciembre · Las Palmas',
  },
  en: {
    title: 'Padel Tournament Las Palmas 19 December 2026 | Christmas Super Tournament',
    description:
      'Christmas padel tournament in Las Palmas de Gran Canaria on Saturday 19 December 2026, full day. 6 teams, 25€ with a welcome pack, Adidas 2027 racket test, raffles and prizes. Registration closed.',
    shareTitle: 'Christmas Padel Super Tournament · Saturday 19 December · Las Palmas',
  },
  de: {
    title: 'Padel Turnier Las Palmas 19. Dezember 2026 | Weihnachts-Superturnier',
    description:
      'Weihnachts-Padelturnier in Las Palmas de Gran Canaria am Samstag, 19. Dezember 2026, ganztägig. 6 Teams, 25€ inkl. Welcome Pack, Test der Adidas Schläger 2027, Verlosungen und Preise. Anmeldung geschlossen.',
    shareTitle: 'Weihnachts-Padel-Superturnier · Samstag, 19. Dezember · Las Palmas',
  },
} as const;

// schema.org Event, see https://developers.google.com/search/docs/appearance/structured-data/event
export const SUPERTORNEO_EVENT_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'SportsEvent',
  name: 'Supertorneo de Navidad de Pádel Las Palmas 2026',
  alternateName: ['Gran Fiesta del Pádel', 'Christmas Padel Super Tournament Las Palmas'],
  description: SUPERTORNEO_SEO.es.description,
  sport: 'Padel',
  startDate: '2026-12-19',
  endDate: '2026-12-19',
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  inLanguage: 'es',
  url: TOURNAMENTS_URL,
  image: [SHARE_IMAGE, POSTER_IMAGE],
  location: {
    '@type': 'Place',
    name: 'Las Palmas de Gran Canaria',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Las Palmas de Gran Canaria',
      addressRegion: 'Las Palmas',
      addressCountry: 'ES',
    },
  },
  offers: {
    '@type': 'Offer',
    name: 'Inscripción por jugador con welcome pack',
    price: '25',
    priceCurrency: 'EUR',
    availability: 'https://schema.org/SoldOut',
    url: `${TOURNAMENTS_URL}#apuntate`,
    validFrom: '2026-12-01',
  },
  organizer: [
    { '@type': 'Organization', name: 'Escuela Carlos Calle', url: SITE_URL },
    { '@type': 'Organization', name: 'La Quilla' },
    { '@type': 'Organization', name: 'Moveet' },
  ],
  performer: { '@type': 'Organization', name: 'Escuela Carlos Calle' },
  maximumAttendeeCapacity: 36,
} as const;
