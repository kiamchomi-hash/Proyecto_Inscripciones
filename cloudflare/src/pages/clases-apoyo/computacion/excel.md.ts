import type { APIRoute } from 'astro';
import {
  CLASES_EXCEL, DESCRIPCION_EXCEL, DIRECCION_EXCEL, TEMAS_EXCEL,
  TITULO_EXCEL, WHATSAPP_EXCEL,
} from '@/lib/clases-excel';

export const GET: APIRoute = () => new Response([
  `# ${TITULO_EXCEL}`, '', DESCRIPCION_EXCEL, '', DIRECCION_EXCEL, '',
  `[Consultar por WhatsApp](${WHATSAPP_EXCEL})`, '', '## Temas de Excel 365 en español', '',
  ...TEMAS_EXCEL.map(([tema, detalle]) => `- **${tema}:** ${detalle}`), '',
  ...CLASES_EXCEL.map(([tipo, detalle]) => `## ${tipo}\n\n${detalle}\n`),
].join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
