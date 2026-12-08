/* =====================================================================
   Auditoría: la bitácora registra ahora toda acción que modifica datos,
   así que crece rápido. Índices para la pantalla Auditoría del
   administrador (filtro por usuario, por entidad y por fecha). Idempotente.
   ===================================================================== */
USE GestionMultiservicios;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_bitacora_usuario' AND object_id = OBJECT_ID('bitacora'))
  CREATE INDEX IX_bitacora_usuario ON bitacora (id_usuario, id_bitacora DESC);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_bitacora_fecha' AND object_id = OBJECT_ID('bitacora'))
  CREATE INDEX IX_bitacora_fecha ON bitacora (fecha) INCLUDE (id_usuario, entidad);
GO
