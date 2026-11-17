// Pequeño ayudante para hablar con el backend.
// Lanza un Error con el mensaje del servidor; err.status trae el código HTTP.
export async function api(url, { method = 'GET', body } = {}) {
  const resp = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await resp.json().catch(() => null);
  if (!resp.ok) {
    const err = new Error(json?.error || 'No se pudo completar la operación');
    err.status = resp.status;
    throw err;
  }
  return json;
}
