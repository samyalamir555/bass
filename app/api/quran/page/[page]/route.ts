import { NextResponse } from 'next/server'
import { isQuranTranslation } from '@/lib/quran/catalog'

export async function GET(request: Request, context: { params: Promise<{ page: string }> }) {
  const { page } = await context.params
  const number = Number(page)
  const edition = new URL(request.url).searchParams.get('edition') ?? 'quran-uthmani'
  if (!Number.isInteger(number) || number < 1 || number > 604) {
    return NextResponse.json({ error: 'Page number must be between 1 and 604.' }, { status: 400 })
  }
  if (edition !== 'quran-uthmani' && !isQuranTranslation(edition)) {
    return NextResponse.json({ error: 'Unsupported Quran edition.' }, { status: 400 })
  }

  try {
    const response = await fetch(`https://api.alquran.cloud/v1/page/${number}/${encodeURIComponent(edition)}`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to load this Quran page right now.' }, { status: 503 })
  }
}
