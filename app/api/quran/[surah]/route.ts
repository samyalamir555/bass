import { NextResponse } from 'next/server'

export async function GET(_request: Request, context: { params: Promise<{ surah: string }> }) {
  const { surah } = await context.params
  const number = Number(surah)
  if (!Number.isInteger(number) || number < 1 || number > 114) {
    return NextResponse.json({ error: 'رقم السورة غير صحيح' }, { status: 400 })
  }

  try {
    const response = await fetch(`https://api.alquran.cloud/v1/surah/${number}`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Quran source unavailable')
    const payload = await response.json()
    return NextResponse.json(payload.data, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    return NextResponse.json({ error: 'تعذر تحميل السورة الآن.' }, { status: 503 })
  }
}
