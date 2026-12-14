// Follow the calendar tint in both themes.
const SEGMENT_COLORS = [25, 35, 45, 55, 70, 85, 100].map(
  percent => `color-mix(in srgb, var(--saccada-teal) ${percent}%, transparent)`,
)

const EMPTY_COLOR = 'rgba(90,77,110,0.18)'

interface GoalProgressBarProps {
  progress: number
  goal: number
}

export function GoalProgressBar({ progress, goal }: GoalProgressBarProps) {
  const filled = Math.min(progress, goal)
  const maxIdx = SEGMENT_COLORS.length - 1

  return (
    <div className="flex h-1.5 gap-0.5">
      {Array.from({ length: goal }, (_, i) => (
        <div
          key={i}
          className="flex-1 transition-colors duration-300"
          style={{
            backgroundColor: i < filled
              ? SEGMENT_COLORS[Math.round(((i + 1) / goal) * maxIdx)]
              : EMPTY_COLOR,
            borderRadius: i === 0
              ? '9999px 0 0 9999px'
              : i === goal - 1
                ? '0 9999px 9999px 0'
                : '0',
          }}
        />
      ))}
    </div>
  )
}
