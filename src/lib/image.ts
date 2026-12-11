import { db, type Photo } from '../db/db'
import { newId } from './id'

/**
 * Verkleinert ein Foto (längste Seite max. 1600 px) und speichert es als JPEG.
 * Spart Platz auf dem Handy – Wildkamera-Bilder sind oft mehrere MB groß.
 */
export async function resizeImage(file: Blob, maxDim = 1600, quality = 0.82) {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    bitmap = await createImageBitmap(file)
  }
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Bild kann nicht verarbeitet werden')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht gespeichert werden'))), 'image/jpeg', quality),
  )
  return { blob, width: w, height: h }
}

/** Foto verkleinert als JPEG in Base64 (ohne „data:…,“) – für die KI. Neu gezeichnet → ohne EXIF/GPS. */
export async function toBase64Jpeg(file: Blob, maxDim: number, quality = 0.85): Promise<{ mediaType: 'image/jpeg'; data: string }> {
  const { blob } = await resizeImage(file, maxDim, quality)
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('Foto konnte nicht gelesen werden'))
    r.readAsDataURL(blob)
  })
  return { mediaType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) }
}

/** Foto verkleinert speichern; maxDim größer z. B. für Revierkarten (Beschriftung lesbar) */
export async function savePhoto(file: Blob, demo = false, maxDim = 1600): Promise<string> {
  const { blob, width, height } = await resizeImage(file, maxDim, maxDim > 1600 ? 0.88 : 0.82)
  const photo: Photo = { id: newId(), blob, mime: 'image/jpeg', width, height, demo, createdAt: Date.now() }
  await db.photos.add(photo)
  return photo.id
}
