import { NextResponse } from 'next/server'
import { isQuranReciter, isQuranTranslation } from '@/lib/quran/catalog'

export async function GET(request: Request, context: { params: Promise<{ surah: string }> }) {
  const { surah } = await context.params
  const number = Number(surah)
  const edition = new URL(request.url).searchParams.get('edition')
  if (!Number.isInteger(number) || number < 1 || number > 114) {
    return NextResponse.json({ error: 'Surah number must be between 1 and 114.' }, { status: 400 })
  }
  if (edition && !isQuranTranslation(edition) && !isQuranReciter(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  try {
    const source = edition
      ? `https://api.alquran.cloud/v1/surah/${number}/${encodeURIComponent(edition)}`
      : `https://api.alquran.cloud/v1/surah/${number}`
    const response = await fetch(source, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    return NextResponse.json({ error: 'Unable to load this Quran edition right now.' }, { status: 503 })
  }
}
