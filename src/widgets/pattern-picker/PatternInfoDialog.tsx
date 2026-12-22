import type { PatternConfig } from '@/entities/pattern'
import { useTranslation } from '@/shared/lib/i18n'
import { HeadphonesIcon } from '@/shared/ui/headphones-icon'
import { EvidenceBadge } from '@/shared/ui/evidence-badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog'

interface PatternInfoDialogProps {
  pattern: PatternConfig | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PatternInfoDialog({ pattern, open, onOpenChange }: PatternInfoDialogProps) {
  const { t, tp, showDevanagari } = useTranslation()

  if (!pattern) return null

  const patternT = tp(pattern.id)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-3xl border-border-ornament bg-bg-mid">
        <DialogHeader className="pr-6">
          {showDevanagari && pattern.nameDevanagari && (
            <p className="font-devanagari text-lg text-gold">{pattern.nameDevanagari}</p>
          )}
          <DialogTitle className="font-display text-2xl font-medium text-text-bright">
            {patternT.name}
          </DialogTitle>
          <DialogDescription className="font-body text-sm font-light text-text-muted">
            {patternT.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Instruction */}
          <section>
            <h3 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.patternInfo.howToPractice}
            </h3>
            <p className="mt-1.5 font-body text-sm font-light leading-relaxed text-text-bright">
              {patternT.instruction}
            </p>
          </section>

          {/* Effect */}
          <section>
            <h3 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.patternInfo.whatToExpect}
            </h3>
            <p className="mt-1.5 font-body text-sm font-light leading-relaxed text-text-bright">
              {patternT.effect}
            </p>
          </section>

          {/* Origins */}
          <section>
            <h3 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.patternInfo.origins}
            </h3>
            <p className="mt-1.5 font-body text-sm font-light leading-relaxed text-text-muted">
              {patternT.origins}
            </p>
          </section>

          {/* Benefits */}
          <section>
            <h3 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.patternInfo.benefits}
            </h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {patternT.benefits.map((b) => (
                <span
                  key={b}
                  className="rounded-full border border-border-ornament bg-bg-surface px-2.5 py-0.5 font-heading text-[10px] tracking-wide text-text-muted"
                >
                  {b}
                </span>
              ))}
            </div>
          </section>

          {/* Evidence Level */}
          <section>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-heading text-xs tracking-widest text-turmeric uppercase">
                {t.patternInfo.evidenceLevel}
              </h3>
              <EvidenceBadge level={pattern.evidenceLevel} size="md" />
            </div>
            <p className="mt-1.5 font-body text-sm font-light leading-relaxed text-text-muted">
              {patternT.evidenceDescription}
            </p>
          </section>

          {/* Headphones notice */}
          {pattern.requiresHeadphones && (
            <div className="flex items-center gap-2 rounded-lg border border-indigo/30 bg-indigo/10 px-3 py-2">
              <HeadphonesIcon className="h-5 w-5 text-indigo" />
              <span className="font-body text-sm font-light text-indigo">
                {t.patternInfo.headphonesNote}
              </span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
