interface LogoProps {
  size?: number
  className?: string
}

/** The Rock Hound mascot (public/logo.svg) */
export function Logo({ size = 40, className }: LogoProps) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo.svg`}
      width={size}
      height={size}
      alt=""
      className={className}
      draggable={false}
    />
  )
}
