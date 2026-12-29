import { POSTAL_ADDRESS } from './sede.ts';
import { NUMERO_CAU } from './whatsapp.ts';

export const RUTA_EXCEL = '/clases-apoyo/computacion/excel';
export const TITULO_EXCEL = 'Clases de Excel en Villa Lugano';
export const DESCRIPCION_EXCEL = 'Clases individuales y presenciales de Excel en Villa Lugano para preparar finales, resolver trabajos prácticos o corregir simulacros.';
export const DIRECCION_EXCEL = `${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}`;
export const WHATSAPP_EXCEL = `https://wa.me/${NUMERO_CAU}?text=${encodeURIComponent('Hola, quiero consultar por las clases presenciales de Excel en Villa Lugano.')}`;

export const CLASES_EXCEL = [
  ['Clase puntual', 'Una hora para trabajar un tema o revisar un práctico.'],
  ['Preparación para un final', 'De 4 a 6 clases de una hora, según los temas del examen.'],
  ['Corrección de simulacros', 'Revisamos juntos tu archivo y cómo corregir los errores.'],
];

export const TEMAS_EXCEL = [
  ['Cálculos', 'Porcentajes y referencias de celdas'],
  ['Funciones lógicas', 'SI, Y, O, SI con Y y SI con O'],
  ['Búsquedas', 'BUSCARV, ÍNDICE y COINCIDIR'],
  ['Datos', 'Tablas, listas desplegables e inmovilización de paneles'],
  ['Presentación', 'Formato condicional y gráficos'],
  ['Impresión', 'Encabezado, pie de página y títulos repetidos'],
];
