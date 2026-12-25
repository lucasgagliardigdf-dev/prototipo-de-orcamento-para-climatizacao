// Fotos do local. Ficam no IndexedDB, um espaço do navegador maior que o usado pelo resto.
const pedir = (req) => new Promise((ok, erro) => { req.onsuccess = () => ok(req.result); req.onerror = () => erro(req.error); });

let banco;
function abrir() {
  banco ??= new Promise((ok, erro) => {
    const req = indexedDB.open('orcamento-fotos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('fotos');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
  return banco;
}
const loja = async (modo) => (await abrir()).transaction('fotos', modo).objectStore('fotos');

export async function guardarFoto(id, dados) { await pedir((await loja('readwrite')).put(dados, id)); }
export async function lerFoto(id) { return pedir((await loja('readonly')).get(id)); }

// Apaga as fotos que nenhum orçamento usa mais.
export async function limparFotos(emUso) {
  const ids = await pedir((await loja('readonly')).getAllKeys());
  for (const id of ids) if (!emUso.has(id)) await pedir((await loja('readwrite')).delete(id));
}
