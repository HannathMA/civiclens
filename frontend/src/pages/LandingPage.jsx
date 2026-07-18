import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const FEATURES = [
  {
    icon: '🤖',
    titleKey: 'landing.feature_1_title',
    descKey: 'landing.feature_1_desc',
    accent: 'from-orange-500 to-amber-400',
  },
  {
    icon: '🎯',
    titleKey: 'landing.feature_2_title',
    descKey: 'landing.feature_2_desc',
    accent: 'from-emerald-500 to-teal-400',
  },
  {
    icon: '⚡',
    titleKey: 'landing.feature_3_title',
    descKey: 'landing.feature_3_desc',
    accent: 'from-fuchsia-500 to-rose-400',
  },
  {
    icon: '📶',
    titleKey: 'landing.feature_4_title',
    descKey: 'landing.feature_4_desc',
    accent: 'from-sky-500 to-cyan-400',
  },
];

const AUTHORITIES = [
  { name: 'Fire Force', icon: '🔥', color: 'text-red-500' },
  { name: 'Police', icon: '🚓', color: 'text-blue-600' },
  { name: 'PWD', icon: '🏗️', color: 'text-amber-600' },
  { name: 'KSEB', icon: '⚡', color: 'text-yellow-600' },
  { name: 'Water Authority', icon: '💧', color: 'text-cyan-600' },
];

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="overflow-x-hidden">
      <section className="relative overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white/70 px-5 py-10 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:px-8 sm:py-14 lg:px-12 lg:py-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute left-[-6rem] top-[-4rem] h-56 w-56 rounded-full bg-orange-200/50 blur-3xl" />
          <div className="absolute bottom-[-3rem] right-[-2rem] h-64 w-64 rounded-full bg-emerald-200/40 blur-3xl" />
        </div>

        <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-2 text-sm font-semibold text-orange-700">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Kerala Civic Safety Platform
            </div>
            <h1 className="text-4xl font-black leading-tight text-slate-900 sm:text-5xl lg:text-6xl">
              <span className="gradient-text">{t('landing.hero_title')}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
              {t('landing.hero_subtitle')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/report" className="btn-primary !w-auto justify-center px-6 py-3 text-base">
                🚨 Report a hazard
              </Link>
              <Link to="/login" className="btn-secondary !w-auto justify-center px-6 py-3 text-base">
                🧭 Open citizen portal
              </Link>
            </div>
          </div>

          <div className="grid gap-4">
            <Link to="/login" className="group rounded-[1.4rem] border border-orange-200 bg-gradient-to-br from-white via-orange-50 to-amber-50 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/10 text-2xl">🧑‍🤝‍🧑</div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">Citizen Portal</h3>
                  <p className="text-sm text-slate-500">Report hazards and track your issues</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Residents can submit reports, attach evidence, and follow updates from the nearest authority.
              </p>
            </Link>
            <Link to="/authority/login" className="group rounded-[1.4rem] border border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-teal-50 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-2xl">🏛️</div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">Authority Portal</h3>
                  <p className="text-sm text-slate-500">Coordinate response and close cases faster</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Government teams can review incoming reports, update statuses, and keep residents informed.
              </p>
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-[1.5rem] border border-slate-200/80 bg-white/70 px-4 py-6 shadow-sm sm:px-6 lg:px-8">
        <p className="text-center text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Reports routed instantly to</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3 sm:gap-5">
          {AUTHORITIES.map(a => (
            <div key={a.name} className="chip">
              <span className="text-lg">{a.icon}</span>
              <span className={a.color}>{a.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="section-card p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-orange-600">Why residents use CivicLens</p>
          <h2 className="mt-3 text-3xl font-bold text-slate-800">Everything you need to stay safe</h2>
          <p className="mt-3 text-base leading-8 text-slate-600">
            CivicLens turns a stressful report into a clear, guided action with AI-assisted categorization and fast routing.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.titleKey} className="rounded-[1.2rem] border border-slate-200/80 bg-white/80 p-5">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${feature.accent} text-2xl text-white`}>
                  {feature.icon}
                </div>
                <h3 className="mt-4 font-semibold text-slate-800">{t(feature.titleKey)}</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">{t(feature.descKey)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="section-card p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">How it works</p>
          <div className="mt-6 space-y-4">
            {[
              { step: '01', icon: '📸', title: 'Capture', desc: 'Take a photo, record a voice note, or describe the hazard in seconds.' },
              { step: '02', icon: '🤖', title: 'AI routes it', desc: 'Your report is classified instantly and sent to the right agency.' },
              { step: '03', icon: '✅', title: 'Track & resolve', desc: 'Get updates as the issue moves through the response workflow.' },
            ].map(item => (
              <div key={item.step} className="flex gap-4 rounded-[1.2rem] border border-slate-200/70 bg-white/70 p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white">
                  {item.step}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">{item.title}</h3>
                  <p className="mt-1 text-sm leading-7 text-slate-600">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-[2rem] border border-slate-200/80 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-6 py-10 text-center text-white shadow-[0_20px_60px_rgba(15,23,42,0.18)] sm:px-10">
        <h2 className="text-3xl font-bold">Spotted a hazard? Report it now.</h2>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-8 text-slate-300">
          Every report matters. Help keep Kerala safer while the right authorities respond quickly.
        </p>
        <Link to="/report" className="btn-primary !mt-6 !w-auto justify-center px-6 py-3 text-base">
          🚨 Report a Hazard
        </Link>
      </section>
    </div>
  );
}
