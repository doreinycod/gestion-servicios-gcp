import { exec } from '../config/db.js'

/**
 * Auditoría automática (sección 25.3): toda acción que modifica datos (POST/PUT/PATCH/DELETE) hecha por un
 * usuario con sesión queda en la bitácora, aunque la ruta no llame a auditar().
 * Las rutas que ya auditan con detalle (valor anterior / nuevo) marcan req._auditado y no se duplican.
 */
const METODOS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Acciones que no cambian datos del negocio (consultas, chat, lectura de avisos): no se registran
const EXCLUIDAS = [
  /^\/api\/notificaciones\//,
  /^\/api\/solicitudes\/cotizar$/,
  /^\/api\/ia\/reportes/,
  /^\/api\/ia\/conversaciones(\/\d+\/(mensajes|cerrar))?$/,
  /^\/api\/tareas\//,
  /^\/api\/webhooks\//,
]

// Nombre legible de cada acción: [método, ruta, acción, entidad]
const ACCIONES = [
  ['PUT', /^\/api\/auth\/perfil$/, 'Perfil actualizado', 'usuarios'],
  ['PATCH', /^\/api\/admin\/prestadores\/\d+\/documentos$/, 'Documentos del prestador revisados', 'empleados'],
  ['POST', /^\/api\/suscripciones$/, 'Suscripción contratada', 'suscripciones'],
  ['POST', /^\/api\/suscripciones\/\d+\/cancelar$/, 'Suscripción cancelada', 'suscripciones'],
  ['POST', /^\/api\/facturas\/solicitudes-nota-credito\/\d+\/cancelar$/, 'Solicitud de nota de crédito cancelada', 'solicitudes_nota_credito'],
  ['POST', /^\/api\/admin\/facturacion\/secuencias\/sincronizar$/, 'Secuencias e-NCF sincronizadas', 'secuencias_ecf'],
  ['POST', /^\/api\/admin\/facturacion\/ecf\/\d+\/consultar$/, 'Estado del e-CF consultado en la DGII', 'ecf'],
  ['POST', /^\/api\/admin\/facturacion\/facturas\/\d+\/emitir$/, 'e-CF emitido', 'facturas'],
  ['POST', /^\/api\/ia\/sugerencias\/\d+\/aceptar$/, 'Sugerencia del asistente aceptada', 'ia_sugerencias'],
  ['PUT', /^\/api\/pagos\/comprobante\/[^/]+$/, 'Comprobante de pago actualizado', 'pagos'],
  ['POST', /^\/api\/pagos$/, 'Pago iniciado', 'pagos'],
  ['POST', /^\/api\/pagos\/\d+\/paypal\/capturar$/, 'Pago con PayPal', 'pagos'],
  ['POST', /^\/api\/pagos\/\d+\/tarjeta$/, 'Pago con tarjeta', 'pagos'],
  ['POST', /^\/api\/pagos\/\d+\/transferencia$/, 'Comprobante de transferencia enviado', 'pagos'],
  ['POST', /^\/api\/pagos\/efectivo$/, 'Cobro en efectivo registrado', 'pagos'],
  ['POST', /^\/api\/solicitudes$/, 'Solicitud creada', 'solicitudes_servicio'],
  ['POST', /^\/api\/solicitudes\/[^/]+\/confirmar$/, 'Finalización del servicio confirmada', 'solicitudes_servicio'],
  ['POST', /^\/api\/solicitudes\/[^/]+\/calificar$/, 'Servicio calificado', 'solicitudes_servicio'],
  ['POST', /^\/api\/prestador\/asignaciones\/\d+\/aceptar$/, 'Asignación aceptada', 'asignaciones_servicio'],
  ['POST', /^\/api\/prestador\/asignaciones\/\d+\/rechazar$/, 'Asignación rechazada', 'asignaciones_servicio'],
  ['POST', /^\/api\/prestador\/asignaciones\/\d+\/completar$/, 'Servicio marcado como completado', 'asignaciones_servicio'],
  ['POST', /^\/api\/prestador\/cargos\/\d+\/anular$/, 'Cargo adicional anulado', 'cargos_adicionales'],
  ['PATCH', /^\/api\/prestador\/disponibilidad$/, 'Disponibilidad actualizada', 'empleados'],
  ['PUT', /^\/api\/prestador\/perfil$/, 'Perfil de prestador actualizado', 'empleados'],
  ['POST', /^\/api\/prestador\/servicios\/\d+\/imagen$/, 'Imagen de su servicio actualizada', 'empleado_servicio'],
  ['DELETE', /^\/api\/prestador\/servicios\/\d+\/imagen$/, 'Imagen de su servicio quitada', 'empleado_servicio'],
]

// Datos que nunca se guardan en la bitácora
const SENSIBLE = /contrasena|password|token|tarjeta|card|cvv|cvc|vencimiento|secret/i

function limpiar(v, nivel = 0) {
  if (v === null || typeof v !== 'object') return typeof v === 'string' ? v.slice(0, 300) : v
  if (nivel > 3) return '…'
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => limpiar(x, nivel + 1))
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SENSIBLE.test(k) ? '••••' : limpiar(x, nivel + 1)]))
}

function describir(metodo, ruta) {
  const a = ACCIONES.find(([m, re]) => m === metodo && re.test(ruta))
  if (a) return { accion: a[2], entidad: a[3] }
  // Ruta sin nombre: se describe por su método y el recurso
  const partes = ruta.replace(/^\/api\//, '').split('/').filter((p) => !/^\d+$/.test(p))
  const verbo = { POST: 'Registro', PUT: 'Actualización', PATCH: 'Cambio', DELETE: 'Eliminación' }[metodo]
  return { accion: `${verbo}: ${partes.join(' › ')}`.slice(0, 80), entidad: (partes[partes.length - 1] || null)?.slice(0, 40) }
}

export function auditoriaAutomatica(req, res, next) {
  if (!METODOS.has(req.method)) return next()
  res.on('finish', () => {
    if (res.statusCode >= 400 || req._auditado || !req.usuario) return
    const ruta = req.originalUrl.split('?')[0]
    if (EXCLUIDAS.some((re) => re.test(ruta))) return
    const { accion, entidad } = describir(req.method, ruta)
    const id = ruta.match(/\/(\d+)(?:\/|$)/)?.[1]
    const datos = limpiar(req.body || {})
    if (req.file) datos.archivo = req.file.originalname
    if (req.files?.length) datos.archivos = req.files.map((f) => f.originalname)
    const nuevo = JSON.stringify({ ruta: `${req.method} ${ruta}`, ...(Object.keys(datos).length ? { datos } : {}) }).slice(0, 4000)
    exec(
      'INSERT INTO bitacora (id_usuario, accion, entidad, id_entidad, valor_nuevo, ip) VALUES (?, ?, ?, ?, ?, ?)',
      [req.usuario.id_usuario, accion, entidad, id ? Number(id) : null, nuevo, req.ip ?? null],
    ).catch((e) => console.error('[Bitácora]', e.message))
  })
  next()
}
