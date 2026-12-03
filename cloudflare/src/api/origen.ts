/**
 * Los endpoints de medición son públicos, pero no tienen por qué aceptar
 * escrituras disparadas desde otro sitio. El navegador pone `Sec-Fetch-Site`
 * y una página no puede falsearlo desde JavaScript. Si la cabecera no viene
 * (curl, pruebas, clientes viejos), se acepta: el control es contra el abuso
 * cross-site del navegador, no una autenticación.
 */
export function esPedidoCrossSite(request: Request): boolean {
  return request.headers.get('sec-fetch-site') === 'cross-site';
}
