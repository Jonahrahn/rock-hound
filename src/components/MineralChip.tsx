import { guideEntryFor, guidePhoto, photoUrl } from '../lib/mineral-guide'
import { MineralPixel } from './MineralPixel'

interface MineralChipProps {
  /** The name as written in the site's list */
  name: string
  onOpen: (id: string, label: string) => void
}

/** A mineral tag that opens its field-guide card, with a tiny photo of the real thing */
export function MineralChip({ name, onOpen }: MineralChipProps) {
  const entry = guideEntryFor(name)
  if (!entry) {
    return (
      <span className="mineral-tag">
        <MineralPixel mineral={name} size={18} />
        <span>{name}</span>
      </span>
    )
  }

  const photo = guidePhoto(entry)
  return (
    <button type="button" className="mineral-tag mineral-tag-link" onClick={() => onOpen(entry.id, name)}>
      <span className="mineral-thumb">
        {photo ? (
          <img src={photoUrl(photo, 120)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" crossOrigin="anonymous" />
        ) : (
          <MineralPixel mineral={name} size={16} />
        )}
      </span>
      <span>{name}</span>
      <span className="sr-only">: photo and facts</span>
    </button>
  )
}

/** "Also recorded" names, linked where the guide has a card */
export function MineralNameList({ names, onOpen }: { names: string[]; onOpen: (id: string, label: string) => void }) {
  return names.map((name, i) => {
    const entry = guideEntryFor(name)
    return (
      <span key={name}>
        {i > 0 && ', '}
        {entry ? (
          <button type="button" className="inline-mineral" onClick={() => onOpen(entry.id, name)}>
            {name}
          </button>
        ) : (
          name
        )}
      </span>
    )
  })
}
