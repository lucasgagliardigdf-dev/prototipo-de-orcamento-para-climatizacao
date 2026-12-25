import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from '../js/calculo.js';
import { salvar, mudarStatus, duplicar, mudou, fotosEmUso } from '../js/historico.js';
import { orcamentosDeExemplo } from '../js/exemplos.js';
import { CONFIG_PADRAO } from '../js/dados.js';

const exemplos = () => orcamentosDeExemplo(CONFIG_PADRAO, () => '2026-01-10');
const maisCaro = () => {
  const c = structuredClone(CONFIG_PADRAO);
  c.servicos[0].precos[9000] = 700;
  return c;
};

test('há 5 exemplos e todos calculam', () => {
  const lista = exemplos();
  assert.equal(lista.length, 5);
  for (const o of lista) assert.ok(calcular(o, o.tabela).total > 0, o.cliente);
});

test('orçamento novo entra no topo como enviado', () => {
  const base = exemplos();
  const { lista, registro } = salvar(base, { ...base[0], id: undefined }, 'novo');
  assert.equal(lista.length, 6);
  assert.equal(lista[0].id, 'novo');
  assert.equal(registro.status, 'enviado');
});

test('salvar sem mudar nada mantém o status; mudando, volta a enviado', () => {
  const base = exemplos();
  const aprovado = base[1];
  assert.equal(salvar(base, aprovado, 'x').registro.status, 'aprovado');
  const r = salvar(base, { ...aprovado, descontoPct: '10' }, 'x');
  assert.equal(r.registro.status, 'enviado');
  assert.equal(r.lista.length, 5);
});

test('muda só o status escolhido', () => {
  const lista = mudarStatus(exemplos(), 'exemplo-1', 'aprovado');
  assert.equal(lista[0].status, 'aprovado');
  assert.equal(lista[2].status, 'recusado');
});

test('duplicar usa preços atuais e não altera o original', () => {
  const original = exemplos()[0];
  const copia = duplicar(original, maisCaro(), '2026-02-01');
  assert.equal(copia.id, undefined);
  assert.equal(copia.data, '2026-02-01');
  assert.equal(calcular(copia, copia.tabela).total, 70000);
  assert.equal(calcular(original, original.tabela).total, 55000);
});

test('fotos: contam como mudança, acompanham a cópia e são listadas', () => {
  const [a] = exemplos();
  const comFoto = { ...a, fotos: ['f-1'] };
  assert.equal(mudou(comFoto, a), true);
  assert.deepEqual(duplicar(comFoto, CONFIG_PADRAO, '2026-02-01').fotos, ['f-1']);
  assert.deepEqual([...fotosEmUso([comFoto, a])], ['f-1']);
});
