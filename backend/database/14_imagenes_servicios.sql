/* =====================================================================
   Imágenes de los servicios.
   servicios.imagen: la de la tarjeta del catálogo (la sube el administrador).
   empleado_servicio.imagen: la de cada prestador para un servicio que ofrece
   (se ve en su perfil y en la lista de prestadores del servicio).
   Sin imagen se sigue mostrando el icono. Idempotente.
   ===================================================================== */
USE GestionMultiservicios;
GO
IF COL_LENGTH('servicios', 'imagen') IS NULL
  ALTER TABLE servicios ADD imagen NVARCHAR(300) NULL;
GO
IF COL_LENGTH('empleado_servicio', 'imagen') IS NULL
  ALTER TABLE empleado_servicio ADD imagen NVARCHAR(300) NULL;
GO
