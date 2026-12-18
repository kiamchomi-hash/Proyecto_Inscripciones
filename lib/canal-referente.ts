/**
 * Clasificación del dominio desde el que llega una visita (o el clic a
 * WhatsApp) para separar Google, Bing, las aplicaciones de IA, las redes y el
 * tráfico directo.
 *
 * La lista es cerrada a propósito: el referrer lo manda el navegador y una
 * tabla con un dominio distinto por cada sitio crecería sin techo. Lo que no
 * se reconoce cae en `otro`; lo que no llegó a viajar (un cliente viejo, sin
 * el campo) cae en `desconocido`, que no es lo mismo que una visita directa.
 */

export const CANALES = [
  'desconocido',
  'directo',
  'google',
  'bing',
  'chatgpt',
  'gemini',
  'perplexity',
  'copilot',
  'claude',
  'yahoo',
  'duckduckgo',
  'ecosia',
  'instagram',
  'facebook',
  'otro',
] as const;

export type Canal = (typeof CANALES)[number];

export const ETIQUETAS_CANAL: Record<Canal, string> = {
  desconocido: 'sin dato',
  directo: 'directo',
  google: 'Google',
  bing: 'Bing',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  copilot: 'Copilot',
  claude: 'Claude',
  yahoo: 'Yahoo',
  duckduckgo: 'DuckDuckGo',
  ecosia: 'Ecosia',
  instagram: 'Instagram',
  facebook: 'Facebook',
  otro: 'otro',
};

/** Agrupación para el resumen: todas las aplicaciones de IA en una sola fila. */
export const GRUPO_CANAL: Record<Canal, string> = {
  desconocido: 'sin dato',
  directo: 'directo',
  google: 'Google',
  bing: 'Bing',
  chatgpt: 'IA',
  gemini: 'IA',
  perplexity: 'IA',
  copilot: 'IA',
  claude: 'IA',
  yahoo: 'otros buscadores',
  duckduckgo: 'otros buscadores',
  ecosia: 'otros buscadores',
  instagram: 'redes',
  facebook: 'redes',
  otro: 'otros',
};

function normalizarHost(valor: string): string {
  const limpio = valor.trim().toLowerCase();
  if (!limpio) return '';
  try {
    const url = new URL(limpio.includes('://') ? limpio : `https://${limpio}`);
    return url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    return limpio.replace(/^www\./, '').replace(/\.$/, '').slice(0, 120);
  }
}

/**
 * `undefined` o algo que no es texto es `desconocido` (cliente anterior al
 * campo); el texto vacío es una visita directa. Acepta un host (`www.bing.com`)
 * o un valor de `utm_source` (`chatgpt.com`, `google`).
 */
export function clasificarCanal(referente: unknown): Canal {
  if (typeof referente !== 'string') return 'desconocido';
  const texto = referente.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().toLowerCase();
  if (!texto) return 'directo';
  const host = normalizarHost(texto);
  if (!host) return 'directo';

  // Los de IA van antes que Google: gemini.google.com también matchea Google.
  if (host === 'chatgpt.com' || host === 'chat.openai.com' || host === 'chatgpt' || host === 'openai') return 'chatgpt';
  if (host === 'gemini.google.com' || host === 'gemini') return 'gemini';
  if (host === 'perplexity.ai' || host === 'perplexity') return 'perplexity';
  if (host === 'copilot.microsoft.com' || host === 'copilot.cloud.microsoft.com' || host === 'copilot') return 'copilot';
  if (host === 'claude.ai' || host === 'claude') return 'claude';
  if (host === 'bing.com' || host === 'bing') return 'bing';
  if (host === 'google' || host === 'com.google.android.googlequicksearchbox' || /^google\.[a-z.]+$/.test(host)) return 'google';
  if (host === 'yahoo.com' || host.endsWith('.yahoo.com')) return 'yahoo';
  if (host === 'duckduckgo.com' || host === 'duckduckgo') return 'duckduckgo';
  if (host === 'ecosia.org' || host === 'ecosia') return 'ecosia';
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
  if (host === 'facebook.com' || host.endsWith('.facebook.com')) return 'facebook';
  return 'otro';
}
