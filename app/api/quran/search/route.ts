import { NextResponse } from 'next/server'
import { isQuranTranslation } from '@/lib/quran/catalog'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const query = url.searchParams.get('q')?.trim() ?? ''
  const edition = url.searchParams.get('edition') ?? 'quran-uthmani'

  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ error: 'Search text must be between 2 and 80 characters.' }, { status: 400 })
  }
  if (edition !== 'quran-uthmani' && !isQuranTranslation(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  try {
    const response = await fetch(
      `https://api.alquran.cloud/v1/search/${encodeURIComponent(query)}/all/${encodeURIComponent(edition)}`,
      { next: { revalidate: 3600 } },
    )
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json((payload.data?.matches ?? []).slice(0, 100), {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to search the Quran right now.' }, { status: 503 })
  }
}
