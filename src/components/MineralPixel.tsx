import { ART_VIEWBOX, PIXEL_ART, resolveMineralArtKey } from '../data/mineral-pixels'

interface MineralPixelProps {
  mineral: string
  /** Render size in CSS pixels */
  size?: number
  className?: string
  /** Accessible label; omit for decorative icons next to visible text */
  title?: string
}

export function MineralPixel({ mineral, size = 16, className = '', title }: MineralPixelProps) {
  const pixels = PIXEL_ART[resolveMineralArtKey(mineral)] ?? PIXEL_ART.Quartz

  return (
    <svg
      width={size}
      height={size}
      viewBox={ART_VIEWBOX}
      className={`mineral-pixel ${className}`.trim()}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {pixels.map(([x, y, fill], i) => (
        <rect key={i} x={x} y={y} width={1} height={1} fill={fill} />
      ))}
    </svg>
  )
}
