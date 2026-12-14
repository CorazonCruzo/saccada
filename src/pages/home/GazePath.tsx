import { useEffect, useRef, useState } from 'react'
import { useSessionStore } from '@/entities/session'
import { SessionPlayer } from '@/widgets/session-player'

/** Play the selected practice silently, only while the preview is on screen. */
export function GazePath({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const { selectedPattern, speed, visualScale, backgroundPattern, backgroundRotation } = useSessionStore()

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="gaze-path" ref={ref} aria-hidden="true">
      <SessionPlayer
        pattern={selectedPattern}
        isPlaying={visible && !paused}
        speed={speed}
        visualScale={visualScale}
        backgroundPattern={backgroundPattern}
        backgroundRotation={backgroundRotation}
      />
    </div>
  )
}
