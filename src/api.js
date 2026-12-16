async function request(path, options) {
  let res;
  try {
    res = await fetch(`/api${path}`, options);
  } catch {
    throw new Error("Can't reach the garden server. Check that it's running, then try again.");
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    throw new Error(body?.error ?? "The garden server isn't answering. Check that it's running, then try again.");
  }
  return body;
}

export const loadGarden = () => request('/garden').then((body) => body.flowers);
const send = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const plantFlower = (flower) => request('/flowers', send('POST', flower));
export const replaceGarden = (flowers) => request('/garden', send('PUT', { flowers })).then((body) => body.flowers);
export const digUpFlower = (id) => request(`/flowers/${id}`, { method: 'DELETE' });
