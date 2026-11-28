import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const response = await fetch('https://api.alquran.cloud/v1/surah', { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to load the verified surah index right now.' }, { status: 503 })
  }
}
