import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, fotografarTabela, lerNumero } from '../js/calculo.js';
import { montarMensagem } from '../js/mensagem.js';
import { CONFIG_PADRAO } from '../js/dados.js';

const tabela = fotografarTabela(CONFIG_PADRAO);
const item = (extra) => ({ servicoId: 'instalacao', quantidade: '1', btus: '12000', metros: '3', acessoDificil: false, ajusteEletrico: false, ...extra });
const orc = (itens, extra = {}) => ({ cliente: 'Cliente Teste', itens, descontoPct: '', observacoes: '', data: '2026-01-28', ...extra });
const conta = (itens, extra, t = tabela) => calcular(orc(itens, extra), t);

test('instalação simples, com os metros inclusos', () => {
  const r = conta([item()]);
  assert.equal(r.total, 60000);
  assert.equal(r.pendentes, 0);
});

test('2 aparelhos, 5 m, acesso difícil e ajuste elétrico', () => {
  // 2×600 + 2×(2 m × 90) + 20% de 1200 + 2×180
  const r = conta([item({ quantidade: '2', metros: '5', acessoDificil: true, ajusteEletrico: true })]);
  assert.equal(r.total, 120000 + 36000 + 24000 + 36000);
});

test('metros com vírgula', () => {
  assert.equal(conta([item({ metros: '4,5' })]).total, 60000 + 13500);
});

test('vários serviços no mesmo orçamento', () => {
  const r = conta([item(), item({ servicoId: 'visita', btus: '' })]);
  assert.equal(r.total, 72000);
});

test('desconto em porcentagem e limite máximo', () => {
  assert.equal(conta([item()], { descontoPct: '5' }).total, 57000);
  const r = conta([item()], { descontoPct: '50' });
  assert.equal(r.total, 54000);
  assert.equal(r.descontoLimitado, true);
});

test('sem BTUs: serviço a confirmar, sem inventar valor', () => {
  const r = conta([item({ btus: '' })]);
  assert.equal(r.total, null);
  assert.equal(r.pendentes, 1);
});

test('sem metros: total parcial', () => {
  const r = conta([item({ metros: '' })]);
  assert.equal(r.total, 60000);
  assert.equal(r.parcial, true);
});

test('preço não cadastrado (36.000 e conserto)', () => {
  assert.equal(conta([item({ btus: '36000' })]).total, null);
  assert.equal(conta([item({ servicoId: 'conserto' })]).total, null);
});

test('quantidade vazia, zero ou quebrada fica a confirmar', () => {
  for (const quantidade of ['', '0', '1,5', 'abc']) {
    assert.equal(conta([item({ quantidade })]).total, null, quantidade);
  }
});

test('adicional sem preço definido fica a confirmar', () => {
  const t = structuredClone(tabela);
  t.regras.ajusteEletrico = null;
  t.regras.acessoDificilPct = null;
  const r = conta([item({ ajusteEletrico: true, acessoDificil: true })], {}, t);
  assert.equal(r.total, 60000);
  assert.equal(r.pendentes, 2);
});

test('orçamento sem itens não vira R$ 0', () => {
  assert.equal(conta([]).total, null);
});

test('mudar o preço nas configurações não altera a cópia do orçamento', () => {
  const config = structuredClone(CONFIG_PADRAO);
  const copia = fotografarTabela(config);
  config.servicos[0].precos[12000] = 999;
  config.regras.precoMetroExtra = 999;
  assert.equal(calcular(orc([item({ metros: '4' })]), copia).total, 69000);
});

test('número negativo ou texto não é aceito', () => {
  assert.equal(lerNumero('-2'), null);
  assert.equal(lerNumero('dois'), null);
});

test('mensagem mostra total parcial e validade virando o mês', () => {
  const o = orc([item({ metros: '' })]);
  const texto = montarMensagem(o, calcular(o, tabela), CONFIG_PADRAO);
  assert.match(texto, /Total parcial: R\$ 600,00 \+ itens a confirmar/);
  assert.match(texto, /Tubulação: a confirmar/);
  assert.doesNotMatch(texto, /informar/);
  assert.match(texto, /04\/02\/2026/);
  assert.doesNotMatch(texto, /\{\w+\}/);
});
