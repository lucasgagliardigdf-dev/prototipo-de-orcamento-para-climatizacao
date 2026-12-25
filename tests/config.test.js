import test from 'node:test';
import assert from 'node:assert/strict';
import { lerValor, textoSobre, normalizarConfig, normalizarOrcamento } from '../js/config.js';
import { calcular, fotografarTabela } from '../js/calculo.js';
import { dataValidade } from '../js/mensagem.js';
import { orcamentosDeExemplo } from '../js/exemplos.js';
import { CONFIG_PADRAO } from '../js/dados.js';

test('lê preços no jeito brasileiro e recusa o que não entende', () => {
  assert.equal(lerValor('1.200,50'), 1200.5);
  assert.equal(lerValor('1.200'), 1200);
  assert.equal(lerValor('90'), 90);
  assert.equal(lerValor(''), null);
  assert.equal(lerValor('noventa'), undefined);
});

test('exportar e importar não muda o cálculo', () => {
  const importada = normalizarConfig(JSON.parse(JSON.stringify(normalizarConfig(CONFIG_PADRAO))));
  const o = orcamentosDeExemplo(CONFIG_PADRAO, () => '2026-01-10')[4];
  assert.equal(calcular(o, fotografarTabela(importada)).total, calcular(o, o.tabela).total);
});

test('arquivo adulterado não injeta imagem, cor nem código no identificador', () => {
  const x = structuredClone(CONFIG_PADRAO);
  x.empresa.logo = 'https://exemplo.invalid/rastreio.png';
  x.cores.principal = 'red;}';
  x.servicos[0].id = '"><script>';
  const c = normalizarConfig(x);
  assert.equal(c.empresa.logo, '');
  assert.equal(c.cores.principal, '#0b6e8f');
  assert.equal(c.servicos[0].id, 'script');
});

test('arquivo que não é do app é recusado', () => {
  assert.throws(() => normalizarConfig({}));
  assert.throws(() => normalizarOrcamento({ id: 'a' }));
});

test('a cópia de preços do orçamento não carrega imagens', () => {
  assert.equal(fotografarTabela(CONFIG_PADRAO).servicos[0].imagem, undefined);
});

test('validade sem regra definida não é inventada', () => {
  assert.equal(dataValidade('2026-01-10', null), 'a confirmar');
});

test('cor clara recebe texto escuro', () => {
  assert.equal(textoSobre('#ffee00'), '#17242b');
  assert.equal(textoSobre('#0b6e8f'), '#ffffff');
});
