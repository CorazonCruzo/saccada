import type { SafetyCopy } from './copy'
import { GroundingList } from './GroundingList'

/** The text itself, without the question. Settings show it on its own. */
export function ConsentText({ copy }: { copy: SafetyCopy }) {
  const { consent } = copy
  return (
    <>
      <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-text-bright">
        {consent.paragraphs.map(text => <p key={text}>{text}</p>)}
      </div>

      <details className="mt-5 border-y border-border-ornament py-1 text-[15px] leading-relaxed">
        <summary className="flex min-h-11 cursor-pointer items-center text-gold">{consent.more}</summary>
        <div className="space-y-5 pb-4">
          <div>
            <h3 className="font-semibold text-text-bright">{consent.stopTitle}</h3>
            <p className="mt-1 text-text-muted">{consent.stop}</p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-text-bright">{consent.groundingTitle}</h3>
            <GroundingList copy={copy} />
          </div>
          <div>
            <h3 className="font-semibold text-text-bright">{consent.dataTitle}</h3>
            <p className="mt-1 text-text-muted">{consent.data}</p>
          </div>
          <p className="text-text-bright">{consent.crisis}</p>
        </div>
      </details>
    </>
  )
}
