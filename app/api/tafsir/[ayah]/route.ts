import { NextResponse } from 'next/server'

export async function GET(_request: Request, context: { params: Promise<{ ayah: string }> }) {
  const { ayah } = await context.params
  const number = Number(ayah)
  if (!Number.isInteger(number) || number < 1 || number > 6236) {
    return NextResponse.json({ error: 'رقم الآية غير صحيح.' }, { status: 400 })
  }

  try {
    const response = await fetch(`https://api.alquran.cloud/v1/ayah/${number}/ar.muyassar`, { next: { revalidate: 86400 } })
    if (!response.ok) throw new Error('Tafsir source unavailable')
    const payload = await response.json()
    return NextResponse.json({ text: payload.data.text, source: payload.data.edition.name }, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.json({ error: 'تعذر تحميل التفسير الآن.' }, { status: 503 })
  }
}
