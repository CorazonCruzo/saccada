interface Props {
  filled?: boolean
  size?: number
  className?: string
}

export function FacetHeart({ filled = false, size = 20, className }: Props) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 21 2 11V7L5.5 3.5H9L12 6.5 15 3.5H18.5L22 7V11Z"
        fill={filled ? 'currentColor' : 'none'} />
      <path d="M2 11 8 9.5 12 21 16 9.5 22 11 M8 9.5 12 6.5 16 9.5Z"
        stroke={filled ? '#fff7e9' : 'currentColor'} strokeWidth="1" opacity={filled ? .8 : .52} />
    </svg>
  )
}
