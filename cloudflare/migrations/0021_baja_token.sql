-- Token de baja por consentimiento: rota al renovar el alta y vence a los 90
-- días. Las filas existentes reciben un token y una ventana legada de 90 días
-- para que los enlaces viejos (sin token) sigan funcionando mientras tanto;
-- al renovar el consentimiento esa ventana se borra y el enlace viejo deja de
-- servir.
ALTER TABLE suscripciones_newsletter ADD COLUMN baja_token TEXT;
ALTER TABLE suscripciones_newsletter ADD COLUMN baja_token_expira_at TEXT;
ALTER TABLE suscripciones_newsletter ADD COLUMN baja_token_legacy_hasta TEXT;

UPDATE suscripciones_newsletter
   SET baja_token = lower(hex(randomblob(16))),
       baja_token_expira_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+90 days'),
       baja_token_legacy_hasta = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+90 days')
 WHERE baja_token IS NULL;
