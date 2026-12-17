import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Gift,
  Lock,
  Medal,
  Music,
  Package,
  PartyPopper,
  Phone,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Language } from '../types';
import { translations } from '../data/translations';
import { IMAGES } from '../constants/images';
import { trackEvent, trackWhatsAppClick } from '../utils/analytics';
import SignupSheet from '../components/SignupSheet';
import { SUPERTORNEO_SEO } from '../data/supertorneoSeo';
import { SUPERTORNEO } from '../data/supertorneo';

interface Props {
  language: Language;
}

// The highlight offer (Christmas Supertorneo, Saturday 19 December) is hidden automatically
// once 20 December is over. End of 20 Dec, Canary Islands time (UTC+0 in winter).
const HIGHLIGHT_END = new Date('2026-12-21T00:00:00Z').getTime();
const FADE_DURATION_MS = 700;

const FEATURES = [
  { key: 'test', Icon: Sparkles },
  { key: 'raffles', Icon: Gift },
  { key: 'racketRaffle', Icon: Trophy },
  { key: 'music', Icon: Music },
  { key: 'welcomePack', Icon: Package },
  { key: 'prizes', Icon: Medal },
  { key: 'bestPlayer', Icon: Star },
] as const;

export default function Tournaments({ language }: Props) {
  const t = translations[language];
  const [showHighlight, setShowHighlight] = useState(() => Date.now() < HIGHLIGHT_END);
  const [highlightFading, setHighlightFading] = useState(false);

  useEffect(() => {
    if (!showHighlight) return;

    const msLeft = HIGHLIGHT_END - Date.now();
    if (msLeft <= 0) {
      setShowHighlight(false);
      return;
    }

    let removeTimer: ReturnType<typeof setTimeout>;
    const timer = setTimeout(() => {
      // Offer expired while the page was open: fade it out before removing it.
      setHighlightFading(true);
      removeTimer = setTimeout(() => setShowHighlight(false), FADE_DURATION_MS);
    }, msLeft);

    return () => {
      clearTimeout(timer);
      clearTimeout(removeTimer);
    };
  }, [showHighlight]);

  // Page title and description in the visitor's language; restored when leaving the page.
  useEffect(() => {
    const seo = SUPERTORNEO_SEO[language];
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previous = { title: document.title, description: meta?.content };
    document.title = seo.title;
    if (meta) meta.content = seo.description;
    return () => {
      document.title = previous.title;
      if (meta && previous.description !== undefined) meta.content = previous.description;
    };
  }, [language]);

  const handleWhatsAppClick = () => {
    trackWhatsAppClick('tournament-participation');
  };

  const handleHighlightWhatsAppClick = () => {
    trackWhatsAppClick('gran-fiesta-del-padel-registration');
  };

  const highlight = t.tournamentsPage.highlight;
  const highlightWhatsAppLink = `https://wa.me/34634774312?text=${encodeURIComponent(
    highlight.whatsappMessage
  )}`;

  return (
    <div className="pt-20 min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-6 text-gray-900">{t.tournamentsPage.title}</h1>
        </div>

        {/* Highlight Tournament Offer (visible until 20 December) */}
        {showHighlight && (
          <div
            className={`mb-12 transition-opacity duration-700 ${highlightFading ? 'opacity-0' : 'opacity-100'}`}
            aria-hidden={highlightFading}
          >
            <div className="relative overflow-hidden rounded-2xl bg-slate-900 shadow-2xl ring-4 ring-lime-400">
              {/* Poster + event headline */}
              <div className="grid md:grid-cols-[minmax(0,320px)_1fr] gap-8 items-center p-6 md:p-10">
                <img
                  src={IMAGES.HIGHLIGHT_TOURNAMENT_POSTER}
                  alt={`${highlight.title} – ${highlight.date}`}
                  className="w-full max-w-xs mx-auto rounded-xl shadow-xl"
                />
                <div className="text-white">
                  <span className="inline-block bg-lime-400 text-slate-900 text-sm font-bold uppercase tracking-wide px-4 py-1 rounded-full mb-4">
                    {highlight.badge}
                  </span>
                  <h2 className="text-3xl md:text-4xl font-extrabold mb-2 text-lime-400">
                    {highlight.title}
                  </h2>
                  <p className="text-xs md:text-sm uppercase tracking-widest text-gray-400 mb-4">
                    {highlight.organizers}
                  </p>
                  <p className="flex items-center gap-2 text-xl font-semibold mb-4">
                    <CalendarDays className="text-lime-400" size={24} />
                    {highlight.date}
                  </p>
                  <p className="text-gray-300 mb-6">{highlight.intro}</p>

                  {SUPERTORNEO.registrationClosed && (
                    <div className="mb-6 flex items-start gap-3 rounded-lg bg-red-500/15 px-4 py-3 ring-1 ring-red-400/40">
                      <Lock className="text-red-300 shrink-0 mt-0.5" size={20} />
                      <div>
                        <p className="font-bold uppercase tracking-wide text-red-200">{highlight.closedBanner}</p>
                        <p className="text-sm text-gray-200">{highlight.closedText}</p>
                      </div>
                    </div>
                  )}

                  {/* Key numbers */}
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
                    {highlight.stats.map((stat: { value: string; label: string }) => (
                      <div key={stat.label} className="rounded-lg bg-white/10 px-2 py-3 text-center">
                        <dt className="text-2xl md:text-3xl font-extrabold text-lime-400">{stat.value}</dt>
                        <dd className="text-[11px] md:text-xs uppercase tracking-wide text-gray-300 mt-1">
                          {stat.label}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    <a
                      href="#apuntate"
                      onClick={() => trackEvent('supertorneo_cta_click')}
                      className="inline-flex items-center gap-3 bg-lime-400 text-slate-900 px-8 py-4 rounded-lg text-xl font-bold hover:bg-lime-300 transition-colors shadow-lg"
                    >
                      <Users size={26} />
                      {SUPERTORNEO.registrationClosed ? highlight.closedCta : highlight.cta}
                    </a>
                    <a
                      href={highlightWhatsAppLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleHighlightWhatsAppClick}
                      className="inline-flex items-center gap-2 text-green-400 font-semibold hover:text-green-300"
                    >
                      <Phone size={18} />
                      {highlight.whatsappCta}
                    </a>
                  </div>
                </div>
              </div>

              {/* Format + programme */}
              <div className="grid md:grid-cols-2 gap-6 px-6 md:px-10 pb-8 md:pb-10">
                <div className="rounded-xl bg-white/5 p-6 ring-1 ring-white/10">
                  <h3 className="flex items-center gap-2 text-xl font-bold text-white mb-3">
                    <Users className="text-lime-400" size={22} />
                    {highlight.format.title}
                  </h3>
                  <p className="text-gray-200 mb-3">{highlight.format.summary}</p>
                  <p className="text-gray-200 mb-3">{highlight.format.levels}</p>
                  <p className="text-sm text-gray-400">{highlight.format.note}</p>
                </div>
                <div className="rounded-xl bg-white/5 p-6 ring-1 ring-white/10">
                  <h3 className="text-xl font-bold text-white mb-3">{highlight.featuresTitle}</h3>
                  <ul className="space-y-2">
                    {FEATURES.map(({ key, Icon }) => (
                      <li key={key} className="flex items-start gap-3 text-gray-200">
                        <Icon className="text-lime-400 shrink-0 mt-0.5" size={18} />
                        <span>{highlight.features[key]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Team sign-up sheet */}
              <SignupSheet language={language} />

              {/* Closing party */}
              <div className="bg-lime-400 px-6 md:px-10 py-6">
                <h3 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 mb-2">
                  <PartyPopper size={22} />
                  {highlight.closing.title}
                </h3>
                <p className="text-slate-900/80">{highlight.closing.text}</p>
              </div>
            </div>
          </div>
        )}

        {/* Tournament Image */}
        <div className="mb-12">
          <img
            src={IMAGES.TOURNAMENT_IMAGE}
            alt={t.tournamentsPage.title}
            className="rounded-lg shadow-xl w-full max-w-4xl mx-auto"
          />
        </div>

        {/* Tournament Details Grid */}
        <div className="grid md:grid-cols-2 gap-8 mb-12">
          {/* Location Section */}
          <div className="bg-gray-50 p-8 rounded-lg shadow-lg">
            <h2 className="text-3xl font-bold mb-4 text-blue-600">{t.tournamentsPage.location.title}</h2>
            <p className="text-lg text-gray-700">
              {t.tournamentsPage.location.address}
            </p>
          </div>

          {/* Price Section */}
          <div className="bg-gray-50 p-8 rounded-lg shadow-lg">
            <h2 className="text-3xl font-bold mb-4 text-blue-600">{t.tournamentsPage.price.title}</h2>
            <p className="text-2xl font-semibold text-gray-900 mb-2">
              {t.tournamentsPage.price.amount}
            </p>
            <p className="text-lg text-gray-700">
              {t.tournamentsPage.price.perTournament}
            </p>
          </div>
        </div>

        {/* Schedule Section */}
        <div className="bg-blue-50 p-8 rounded-lg shadow-lg mb-8">
          <h2 className="text-3xl font-bold mb-6 text-blue-600">{t.tournamentsPage.schedule.title}</h2>
          <div className="space-y-4">
            <p className="text-xl font-semibold text-gray-900">
              {t.tournamentsPage.schedule.days}
            </p>
            <p className="text-lg text-gray-700 italic">
              {t.tournamentsPage.schedule.note}
            </p>
            <div className="mt-4 space-y-2">
              <p className="text-lg text-gray-800">
                <strong>{t.tournamentsPage.schedule.firstTournament}</strong>
              </p>
              <p className="text-lg text-gray-800">
                <strong>{t.tournamentsPage.schedule.secondTournament}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Format Section */}
        <div className="bg-gray-50 p-8 rounded-lg shadow-lg mb-12">
          <h2 className="text-3xl font-bold mb-6 text-blue-600">{t.tournamentsPage.format.title}</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-lg font-semibold text-gray-900 mb-2">Type:</p>
              <p className="text-lg text-gray-700">{t.tournamentsPage.format.type}</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-900 mb-2">Style:</p>
              <p className="text-lg text-gray-700">{t.tournamentsPage.format.style}</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-900 mb-2">Players:</p>
              <p className="text-lg text-gray-700">{t.tournamentsPage.format.players}</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-900 mb-2">Courts:</p>
              <p className="text-lg text-gray-700">{t.tournamentsPage.format.courts}</p>
            </div>
          </div>
        </div>

        {/* WhatsApp CTA */}
        <div className="text-center">
          <a
            href="https://wa.me/34634774312"
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppClick}
            className="inline-flex items-center gap-3 bg-green-500 text-white px-8 py-4 rounded-lg text-xl font-semibold hover:bg-green-600 transition-colors shadow-lg"
          >
            <Phone size={28} />
            {t.tournamentsPage.cta}
          </a>
        </div>
      </div>
    </div>
  );
}
