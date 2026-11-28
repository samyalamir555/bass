import { randomUUID } from 'node:crypto'
import { and, asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { favorites } from '@/lib/db/schema'

async function getAuthenticatedUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user ?? null
}

export async function GET() {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لعرض المفضلة.' }, { status: 401 })

  const items = await db
    .select({ itemType: favorites.itemType, itemKey: favorites.itemKey })
    .from(favorites)
    .where(eq(favorites.userId, user.id))
    .orderBy(asc(favorites.createdAt))
  return NextResponse.json({ items })
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لحفظ المحتوى.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'الطلب غير صحيح.' }, { status: 400 })
  const { itemType, itemKey } = body as Record<string, unknown>
  if (!['book', 'dua', 'surah'].includes(String(itemType)) || typeof itemKey !== 'string' || itemKey.trim().length < 1 || itemKey.length > 150) {
    return NextResponse.json({ error: 'المحتوى المطلوب غير صحيح.' }, { status: 400 })
  }

  await db.insert(favorites).values({ id: randomUUID(), userId: user.id, itemType: String(itemType), itemKey: itemKey.trim() }).onConflictDoNothing()
  return NextResponse.json({ ok: true }, { status: 201 })
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'سجّل الدخول لحذف المحتوى.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'الطلب غير صحيح.' }, { status: 400 })
  const { itemType, itemKey } = body as Record<string, unknown>
  if (!['book', 'dua', 'surah'].includes(String(itemType)) || typeof itemKey !== 'string') {
    return NextResponse.json({ error: 'المحتوى المطلوب غير صحيح.' }, { status: 400 })
  }

  await db.delete(favorites).where(and(
    eq(favorites.userId, user.id),
    eq(favorites.itemType, String(itemType)),
    eq(favorites.itemKey, itemKey),
  ))
  return NextResponse.json({ ok: true })
}
