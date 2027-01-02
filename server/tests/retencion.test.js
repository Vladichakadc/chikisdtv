// Análisis de retención: supervivencia por cobertura del plan, corte en el
// último mes cerrado y promedios ponderados por clientes.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calcularRetencion, leerFiltros, mesesDePlan, ultimoMesCerrado } = require('../services/retencion');

const v = (customerId, fecha, tipoPago, tipoPlan = 'Plan Mensual') => ({ customerId, fecha, tipoPago, tipoPlan });

describe('mesesDePlan', () => {
  test('planes conocidos y planes "N + M"', () => {
    assert.equal(mesesDePlan('Plan Mensual'), 1);
    assert.equal(mesesDePlan('Plan Semestral'), 7);
    assert.equal(mesesDePlan('Plan Anual'), 14);
    assert.equal(mesesDePlan('3+1 Mundial'), 4);
    assert.equal(mesesDePlan('7 MESES + 1 MES GRATIS'), 8);
    assert.equal(mesesDePlan('Retención 6 Meses + 1 gratis'), 7);
    assert.equal(mesesDePlan('Plan Semestral 1 Pantalla'), 7);
    assert.equal(mesesDePlan('Plan Anual 2 Pantallas'), 14);
    assert.equal(mesesDePlan(null), 1);
  });
  test('último mes cerrado', () => {
    assert.equal(ultimoMesCerrado(new Date(2026, 10, 19)), '2026-10');
    assert.equal(ultimoMesCerrado(new Date(2026, 0, 5)), '2025-12');
  });
});

describe('calcularRetencion', () => {
  // Corte: 2026-06. Cohorte 2026-01 con 4 clientes:
  //  A mensual que renueva feb y mar (sigue hasta mar) → se va en abril
  //  B anual (cubre ene 2026 – feb 2027) → sigue
  //  C semestral (ene–jul) → sigue al corte
  //  D mensual que vuelve a pagar en mayo (pago tardío): sigue hasta mayo
  const ventas = [
    v('A', '2026-01-10', 'Activacion Pantalla'), v('A', '2026-02-10', 'Renovacion'), v('A', '2026-03-10', 'Renovacion'),
    v('B', '2026-01-15', 'Activacion Pantalla', 'Plan Anual'),
    v('C', '2026-01-20', 'Activacion Pantalla', 'Plan Semestral'),
    v('D', '2026-01-25', 'Activacion Pantalla'), v('D', '2026-05-02', 'Renovacion'),
    v('D', '2026-02-01', 'Cortesia'),
    // Cliente sin activación registrada: no entra
    v('X', '2026-01-05', 'Renovacion'),
    // Cohorte posterior al corte: no se mide
    v('E', '2026-07-03', 'Activacion Pantalla'),
  ];
  const r = calcularRetencion(ventas, { corte: '2026-06' });

  test('solo clientes con activación dentro del corte', () => {
    assert.equal(r.totalClientes, 4);
  });

  test('curva de supervivencia: mide hasta dónde llega la cobertura', () => {
    // D pagó tarde (mayo): cuenta como cliente que siguió, no como perdido y recuperado
    assert.equal(r.curva[0].pct, 100);
    const valores = r.curva.slice(0, 6).map(p => p.pct);
    assert.deepEqual([...valores].sort((a, b) => b - a), valores, 'la curva nunca sube');
  });

  test('hasta dónde llega cada cliente', () => {
    // A cubre hasta 2026-03 → cuenta en M0..M2; B y C siguen al corte; D llega a 2026-05
    assert.equal(r.siguenHoy, 2); // B y C (cobertura ≥ 2026-06)
    assert.deepEqual(r.curva.slice(0, 6).map(p => p.pct), [100, 100, 100, 75, 75, 50]);
  });

  test('ningún mes posterior al corte se mide', () => {
    assert.equal(r.curva[6].base, 0);
    assert.equal(r.curva[6].pct, null);
  });

  test('salidas: de los que seguían, cuántos se fueron ese mes', () => {
    assert.deepEqual(r.salidas.slice(0, 5).map(s => s.seVan), [0, 0, 1, 0, 1]);
  });

  test('retención por plan inicial', () => {
    const mensual = r.porPlan.find(p => p.plan === 'Plan Mensual');
    assert.equal(mensual.clientes, 2);
    assert.equal(r.porPlan.find(p => p.plan === 'Plan Anual').clientes, 1);
  });

  test('movimiento mes a mes: llegan, se van y con servicio', () => {
    const ene = r.movimientos.find(m => m.mes === '2026-01');
    assert.deepEqual(ene, { mes: '2026-01', llegan: 4, seVan: 0, neto: 4, conServicio: 4 });
    // A cubre hasta marzo → se va en abril; D cubre hasta mayo → se va en junio
    assert.equal(r.movimientos.find(m => m.mes === '2026-04').seVan, 1);
    assert.deepEqual(r.movimientos.find(m => m.mes === '2026-06'), { mes: '2026-06', llegan: 0, seVan: 1, neto: -1, conServicio: 2 });
    assert.equal(r.movimientos.at(-1).mes, '2026-06');
  });

  test('antigüedad de quienes siguen hoy', () => {
    // B y C activaron en enero: 5 meses al corte de junio
    assert.deepEqual(r.antiguedad.map(a => a.clientes), [0, 2, 0, 0, 0]);
  });

  test('curvas por año y por plan', () => {
    assert.equal(r.porAnio.length, 0); // menos de 5 clientes en 2026
    assert.equal(r.porPlan.find(p => p.plan === 'Plan Mensual').curva[0], 100);
  });

  test('filtros: por plan, año, tipo y país, sin perder las opciones', () => {
    const fichas = [
      { customerId: 'A', nombre: 'Ana', apellido: 'Paz', tipoCliente: 'Final', pais: 'Colombia' },
      { customerId: 'B', nombre: 'Beto', tipoCliente: 'Revendedor', pais: 'España' },
    ];
    const con = (filtros) => calcularRetencion(ventas, { corte: '2026-06', fichas, filtros });
    const f = con({ planes: ['Plan Mensual', 'Plan Anual'] });
    assert.equal(f.totalClientes, 3);
    assert.equal(f.siguenHoy, 1);
    assert.equal(f.sinFiltrar, 4);
    assert.deepEqual(f.opciones.planes, ['Plan Mensual', 'Plan Semestral', 'Plan Anual']);
    assert.deepEqual(f.opciones.paises, ['Colombia', 'España', 'Sin país']);
    assert.deepEqual(con({ tipos: ['Final'], paises: ['Colombia'] }).clientes, [
      { id: 'A', nombre: 'Ana Paz', activo: '2026-01', plan: 'Plan Mensual', tipo: 'Final', pais: 'Colombia', hasta: '2026-03', vence: '2026-04-10', sigue: false, meses: 3 },
    ]);
    const vacio = con({ anios: ['2020'] });
    assert.equal(vacio.totalClientes, 0);
    assert.equal(vacio.curva[0].pct, null);
  });

  test('grupos y últimos 12 meses', () => {
    assert.deepEqual(r.porPlanEntrada.find(p => p.nombre === 'Plan Mensual'), { nombre: 'Plan Mensual', clientes: 2, siguen: 0, pct: 0 });
    assert.deepEqual(r.ultimos12, { llegan: { valor: 4, antes: 0 }, seVan: { valor: 2, antes: 0 } });
    assert.deepEqual(r.clientes.map(c => c.meses), [3, 6, 6, 5]);
  });

  test('filtros de la URL: solo claves conocidas y listas de texto', () => {
    assert.deepEqual(leerFiltros('{"planes":["Plan Anual"],"otra":["x"]}'), { planes: ['Plan Anual'] });
    assert.equal(leerFiltros('{"planes":"x"}'), null);
    assert.equal(leerFiltros('no json'), null);
  });

  test('promedio ponderado por clientes, no por cohortes', () => {
    const ventas2 = [
      // Cohorte grande (10 clientes), ninguno renueva
      ...Array.from({ length: 10 }, (_, i) => v(`g${i}`, '2026-01-05', 'Activacion Pantalla')),
      // Cohorte pequeña (1 cliente), renueva
      v('p', '2026-02-05', 'Activacion Pantalla'), v('p', '2026-03-05', 'Renovacion'),
    ];
    const r2 = calcularRetencion(ventas2, { corte: '2026-06' });
    // Mes 1: 1 de 11 sigue → 9,1% (un promedio simple por cohorte daría 50%)
    assert.equal(r2.curva[1].pct, 9.1);
  });

  test('cohortes de distinta antigüedad no hacen subir la curva', () => {
    // Cohorte vieja con mucha fuga a M1 + cohorte reciente sin fuga, medida solo hasta M1
    const ventas3 = [
      ...Array.from({ length: 4 }, (_, i) => v(`o${i}`, '2026-01-05', 'Activacion Pantalla')),
      v('o0', '2026-02-05', 'Renovacion'), v('o0', '2026-03-05', 'Renovacion'),
      ...Array.from({ length: 6 }, (_, i) => v(`n${i}`, '2026-05-05', 'Activacion Pantalla')),
      ...Array.from({ length: 6 }, (_, i) => v(`n${i}`, '2026-06-05', 'Renovacion')),
    ];
    const r3 = calcularRetencion(ventas3, { corte: '2026-06' });
    const valores = r3.curva.slice(0, 4).map(p => p.pct)
    assert.deepEqual([...valores].sort((a, b) => b - a), valores);
  });

  // Con la fecha de hoy se ve el mes en curso, sin dar por perdido a quien aún no vence
  describe('mes en curso', () => {
    const lista = [
      v('A', '2026-01-10', 'Activacion Pantalla'), v('A', '2026-05-28', 'Renovacion'), // vence el 28 de junio
      v('B', '2026-02-05', 'Activacion Pantalla'), v('B', '2026-05-05', 'Renovacion'), // venció el 5 de junio
      v('C', '2026-03-10', 'Activacion Pantalla'), v('C', '2026-06-10', 'Renovacion'), // ya renovó
      v('D', '2026-06-12', 'Activacion Pantalla'), // llegó este mes
      v('E', '2025-06-08', 'Activacion Pantalla'), v('F', '2025-06-25', 'Activacion Pantalla'), // hace un año: antes y después del día 15
    ];
    const h = calcularRetencion(lista, { hoy: '2026-06-15' });

    test('llega hasta hoy y separa a quien aún no vence', () => {
      assert.equal(h.hasta, '2026-06');
      assert.equal(h.corte, '2026-05');
      assert.deepEqual(h.movimientos.at(-1), { mes: '2026-06', llegan: 1, seVan: 1, neto: 0, conServicio: 3, parcial: true, porRenovar: 1 });
      assert.equal(h.totalClientes, 6);
      assert.equal(h.siguenHoy, 3); // A, C y D
      assert.deepEqual(h.clientes.filter(c => c.sigue).map(c => c.id), ['A', 'C', 'D']);
      assert.equal(h.antiguedad.reduce((s, a) => s + a.clientes, 0), 3);
    });
    test('los que siguen cuadran con el mes anterior más lo que entró y salió', () => {
      const [antes, ahora] = h.movimientos.slice(-2);
      assert.equal(ahora.conServicio, antes.conServicio + ahora.llegan - ahora.seVan);
    });
    test('12 meses contra los 12 anteriores, al mismo día', () => {
      assert.deepEqual(h.ultimos12.llegan, { valor: 4, antes: 1 }); // de junio de 2025 solo cuenta el que llegó hasta el 15
    });
    test('quien vence hoy no cuenta, ni este año ni en la comparación del anterior', () => {
      const tres = ['2025-05-15', '2026-05-15'].flatMap(f => [1, 2, 3].map(i => v(`${f}${i}`, f, 'Activacion Pantalla')));
      assert.deepEqual(calcularRetencion(tres, { hoy: '2026-06-15' }).ultimos12.seVan, { valor: 0, antes: 0 });
      assert.deepEqual(calcularRetencion(tres, { hoy: '2026-06-16' }).ultimos12.seVan, { valor: 3, antes: 3 });
    });
    test('una venta con fecha futura todavía no cuenta', () => {
      assert.equal(calcularRetencion([...lista, v('Y', '2026-06-28', 'Activacion Pantalla')], { hoy: '2026-06-15' }).totalClientes, 6);
    });
    test('quien se fue y volvió a pagar este mes cuenta como que sigue', () => {
      const r2 = calcularRetencion([v('Z', '2026-01-10', 'Activacion Pantalla'), v('Z', '2026-06-02', 'Renovacion')], { hoy: '2026-06-15' });
      assert.equal(r2.siguenHoy, 1);
    });
    test('las curvas siguen midiéndose con meses completos', () => {
      const sin = calcularRetencion(lista.filter(x => x.customerId !== 'D'), { corte: '2026-05' });
      assert.deepEqual(h.salidas, sin.salidas);
    });
    test('el día de vencer se ajusta en meses cortos', () => {
      const r2 = calcularRetencion([v('Z', '2026-01-31', 'Activacion Pantalla')], { hoy: '2026-02-28' });
      assert.equal(r2.siguenHoy, 1); // vence el 28 de febrero, no el 3 de marzo
      assert.equal(calcularRetencion([v('Z', '2026-01-31', 'Activacion Pantalla')], { hoy: '2026-03-01' }).siguenHoy, 0);
    });
  });
});

test('un país escrito de varias formas es uno solo en el filtro y en la lista', () => {
  const fichas = ['Colombia', 'colombia ', 'Colombia', 'MÉXICO'].map((pais, i) => ({ customerId: `P${i}`, pais }));
  const r = calcularRetencion(fichas.map(f => v(f.customerId, '2026-01-05', 'Activacion Pantalla')), { corte: '2026-06', fichas });
  assert.deepEqual(r.opciones.paises, ['Colombia', 'México']);
  assert.deepEqual(r.porPais.map(p => [p.nombre, p.clientes]), [['Colombia', 3], ['México', 1]]);
});
