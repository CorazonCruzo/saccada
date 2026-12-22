import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/shared/ui/page-heading'
import { useTranslation } from '@/shared/lib/i18n'
import { useDocumentMeta } from '@/shared/lib/seo'
import { getResearchCopy } from './copy'

const GITHUB_URL = 'https://github.com/CorazonCruzo/saccada'
const ISSUES_URL = 'https://github.com/CorazonCruzo/saccada/issues'
const LINKEDIN_URL = 'https://www.linkedin.com/in/anastasiia-chestnykh-0953922a8/'

export default function AboutPage() {
  const { t, locale } = useTranslation()
  const { copy: research, lang } = getResearchCopy(locale)
  useDocumentMeta('about')

  return (
    <main className="library-page">
      <div className="mx-auto w-full max-w-2xl">
        <PageHeading title={t.about.title} />

        <div className="mt-7 space-y-8">
          <Section title={t.about.ideaTitle} body={t.about.ideaBody} />
          <Section title={t.about.soundTitle} body={t.about.soundBody} />
          <Section title={t.about.eyeTrackingTitle} body={t.about.eyeTrackingBody} />
          <Section title={t.about.evidenceTitle} body={t.about.evidenceBody} />
          <section lang={lang}>
            <h2 className="font-display text-xl font-medium text-gold sm:text-2xl">{research.title}</h2>
            <p className="mt-3 text-[15px] leading-7 text-text-muted sm:text-base sm:leading-7">{research.intro}</p>
            <ol className="mt-4 space-y-4 border-l border-border-ornament pl-5 text-[15px] leading-7 sm:text-base sm:leading-7">
              {research.levels.map(([name, text]) => (
                <li key={name}>
                  <strong className="font-semibold text-text-bright">{name}</strong>
                  <p className="text-text-muted">{text}</p>
                </li>
              ))}
            </ol>
            <Link to="/emdr" className="mt-5 flex min-h-12 items-center gap-3 border-y border-border-ornament py-2 text-[15px] text-text-bright hover:text-gold">
              <span className="flex-1">{research.emdrLink}</span>
              <ChevronRight size={16} className="shrink-0 text-text-dim" />
            </Link>
          </section>
          <Section title={t.about.controlsTitle} body={t.about.controlsBody} />
          <Section title={t.about.privacyTitle} body={t.about.privacyBody} />
          {/* Author */}
          <section>
            <h2 className="font-display text-xl font-medium text-gold sm:text-2xl">
              {t.about.authorTitle}
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-text-muted sm:text-base sm:leading-7">
              {t.about.authorBody.split(t.about.authorName).map((part, i, arr) =>
                i < arr.length - 1 ? (
                  <span key={i}>
                    {part}
                    <a
                      href={LINKEDIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-normal text-text-bright underline decoration-gold/40 underline-offset-2 transition-colors hover:text-turmeric hover:decoration-turmeric/60"
                    >
                      {t.about.authorName}
                    </a>
                  </span>
                ) : (
                  <span key={i}>{part}</span>
                ),
              )}
            </p>
          </section>

          {/* Support */}
          <section>
            <h2 className="font-display text-xl font-medium text-gold sm:text-2xl">
              {t.about.supportTitle}
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-text-muted sm:text-base sm:leading-7">
              {t.about.supportBody}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-border-ornament px-4 py-2 font-heading text-sm font-semibold text-text-bright transition-colors hover:bg-bg-surface"
              >
                <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                  <path d="M8 .2a8 8 0 00-2.53 15.59c.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.42 7.42 0 014 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8.01 8.01 0 008 .2z" />
                </svg>
                {t.about.starOnGithub}
              </a>
            </div>
          </section>

          {/* Feedback */}
          <section>
            <h2 className="font-display text-xl font-medium text-gold sm:text-2xl">
              {t.about.feedbackTitle}
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-text-muted sm:text-base sm:leading-7">
              {t.about.feedbackBody}
            </p>
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block font-heading text-sm font-semibold text-teal transition-colors hover:text-teal/80"
            >
              {t.about.openIssue} &rarr;
            </a>
          </section>
        </div>

        {/* Disclaimer */}
        <p className="mt-10 border-t border-border-ornament pt-6 text-sm leading-relaxed text-text-muted">
          {t.about.disclaimer}
        </p>

        {/* Bottom spacing */}
        <div className="h-12" />
      </div>
    </main>
  )
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <section>
      <h2 className="font-display text-xl font-medium text-gold sm:text-2xl">
        {title}
      </h2>
      <p className="mt-3 text-[15px] leading-7 text-text-muted sm:text-base sm:leading-7">
        {body}
      </p>
    </section>
  )
}
