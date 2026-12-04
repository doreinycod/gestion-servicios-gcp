import multer from 'multer'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { badRequest } from './http.js'
import { DIR_UPLOADS, DIR_IMAGENES } from '../config/rutas.js'

// Archivos adjuntos: JPG, PNG o PDF de hasta 5 MB (validaciones sección 29.1)
const DIR = DIR_UPLOADS
fs.mkdirSync(DIR, { recursive: true })
const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' }

export const upload = multer({
  storage: multer.diskStorage({
    destination: DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) =>
    TIPOS[file.mimetype] ? cb(null, true) : cb(badRequest('Tipo o tamaño de archivo no permitido')),
})

export const urlArchivo = (file) => (file ? `/uploads/${file.filename}` : null)

// Imágenes de los servicios (públicas): JPG, PNG o WebP de hasta 3 MB, en su propia carpeta
fs.mkdirSync(DIR_IMAGENES, { recursive: true })
const TIPOS_IMAGEN = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }

export const uploadImagen = multer({
  storage: multer.diskStorage({
    destination: DIR_IMAGENES,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${TIPOS_IMAGEN[file.mimetype]}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    TIPOS_IMAGEN[file.mimetype] ? cb(null, true) : cb(badRequest('La imagen debe ser JPG, PNG o WebP de hasta 3 MB')),
})

export const urlImagen = (file) => (file ? `/api/imagenes/${file.filename}` : null)

/** Borra del disco una imagen que se reemplazó o quitó (ignora si ya no existe). */
export function borrarImagen(url) {
  if (url?.startsWith('/api/imagenes/')) fs.rm(path.join(DIR_IMAGENES, path.basename(url)), { force: true }, () => {})
}
