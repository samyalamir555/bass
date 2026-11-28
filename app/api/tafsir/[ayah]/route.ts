import { NextResponse } from 'next/server'
import { isQuranTafsir } from '@/lib/quran/catalog'

export async function GET(request: Request, context: { params: Promise<{ ayah: string }> }) {
  const { ayah } = await context.params
  const number = Number(ayah)
  const edition = new URL(request.url).searchParams.get('edition') ?? 'ar.muyassar'
  if (!Number.isInteger(number) || number < 1 || number > 6236) {
    return NextResponse.json({ error: 'Ayah number must be between 1 and 6236.' }, { status: 400 })
  }
  if (!isQuranTafsir(edition)) return NextResponse.json({ error: 'Unsupported tafsir edition.' }, { status: 400 })

  try {
    const response = await fetch(`https://api.alquran.cloud/v1/ayah/${number}/${encodeURIComponent(edition)}`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Tafsir source unavailable')
    const payload = await response.json()
    return NextResponse.json({ text: payload.data.text, source: payload.data.edition.name }, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to load this tafsir right now.' }, { status: 503 })
  }
}
