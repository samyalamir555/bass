import Image from 'next/image'

export type RamadanSymbolName = 'moon' | 'lantern' | 'dates' | 'prayer-rug' | 'quran' | 'mosque'

const symbolSources: Record<RamadanSymbolName, string> = {
  moon: '/images/ramadan-moon.png',
  lantern: '/images/ramadan-lantern.png',
  dates: '/images/ramadan-dates.png',
  'prayer-rug': '/images/ramadan-prayer-rug.png',
  quran: '/images/ramadan-quran.png',
  mosque: '/images/ramadan-mosque.png',
}

export function RamadanSymbol({ name, size = 32, className = '' }: { name: RamadanSymbolName; size?: number; className?: string }) {
  return (
    <span className={`ramadan-symbol ${className}`} aria-hidden="true" style={{ width: size, height: size }}>
      <Image src={symbolSources[name]} alt="" width={size} height={size} />
    </span>
  )
}
