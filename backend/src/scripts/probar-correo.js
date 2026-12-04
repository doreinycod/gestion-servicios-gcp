// Envía un correo de prueba para comprobar la configuración SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS…).
// Uso: npm run correo:prueba -- destino@ejemplo.com
import 'dotenv/config'
import { enviarCorreo, correoConfigurado } from '../lib/correo.js'

const [para] = process.argv.slice(2)
if (!para) {
  console.error('Uso: npm run correo:prueba -- destino@ejemplo.com')
  process.exit(1)
}
if (!correoConfigurado()) {
  console.error('SMTP sin configurar: completa SMTP_HOST, SMTP_PORT, SMTP_USER y SMTP_PASS en backend/.env')
  process.exit(1)
}
try {
  await enviarCorreo({
    para, asunto: 'Prueba de correo · Directorio Servicios',
    texto: 'Si recibes este correo, el envío por SMTP funciona y los enlaces de "¿Olvidaste tu contraseña?" llegarán a los usuarios.',
  })
  console.log(`✅ Correo enviado a ${para} desde ${process.env.SMTP_USER}`)
} catch (e) {
  console.error(`❌ No se pudo enviar: ${e.message}`)
  if (/535|Invalid login|BadCredentials/i.test(e.message)) {
    console.error('   Gmail rechazó la clave: usa una "contraseña de aplicación" (myaccount.google.com/apppasswords), no tu contraseña normal.')
  }
  process.exit(1)
}
