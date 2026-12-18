-- Canal de origen del clic a WhatsApp.
--
-- Separa los clics que llegan desde Google, Bing, las aplicaciones de IA, las
-- redes y el tráfico directo. `canal` entra en la clave porque un mismo día y
-- una misma página pueden recibir clics de canales distintos.
--
-- Los clics anteriores a esta migración no tienen canal: quedan como
-- 'desconocido', que no es lo mismo que 'directo'. La clasificación en
-- `lib/canal-referente.ts` usa esta misma lista cerrada de valores.
CREATE TABLE whatsapp_clicks_canal (
  fecha TEXT NOT NULL CHECK (length(fecha) = 10 AND fecha IS date(fecha, '+0 days')),
  origen TEXT NOT NULL CHECK (length(origen) BETWEEN 1 AND 120 AND substr(origen, 1, 1) = '/'),
  movil INTEGER NOT NULL CHECK (movil IN (0, 1)),
  canal TEXT NOT NULL DEFAULT 'desconocido' CHECK (canal IN (
    'desconocido', 'directo', 'google', 'bing', 'chatgpt', 'gemini', 'perplexity',
    'copilot', 'claude', 'yahoo', 'duckduckgo', 'ecosia', 'instagram', 'facebook', 'otro'
  )),
  clicks INTEGER NOT NULL DEFAULT 0 CHECK (clicks BETWEEN 0 AND 2147483647),
  PRIMARY KEY (fecha, origen, movil, canal)
) STRICT;

INSERT INTO whatsapp_clicks_canal (fecha, origen, movil, canal, clicks)
  SELECT fecha, origen, movil, 'desconocido', clicks FROM whatsapp_clicks;

DROP TABLE whatsapp_clicks;
ALTER TABLE whatsapp_clicks_canal RENAME TO whatsapp_clicks;
