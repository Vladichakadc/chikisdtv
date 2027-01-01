// Tipo de cliente. "Individual" y "Final" son lo mismo (decisión del dueño) y se
// guarda siempre "Final", que es el que ofrece el formulario de Clientes.
// "Revendedor" y "Familiar" siguen aparte; solo se corrige cómo se escriben.
const { DataTypes } = require('sequelize');

const ALIAS = [
  { patron: /^(cliente\s+)?(final|finales|individual|individuales)$/i, valor: 'Final' },
  { patron: /^revendedor(a|es|as)?$/i, valor: 'Revendedor' },
  { patron: /^familiar(es)?$/i, valor: 'Familiar' },
];

// Vacío se queda vacío: no se inventa un tipo. Uno desconocido se respeta.
function unificarTipoCliente(tipo) {
  if (tipo == null) return tipo;
  const t = String(tipo).trim();
  const alias = ALIAS.find(a => a.patron.test(t));
  return alias ? alias.valor : t;
}

// Columna que se unifica sola al guardar, también en las importaciones de Excel
// (bulkCreate no pasa por los hooks beforeSave, pero sí por el `set`)
const columnaTipoCliente = (campo) => ({
  type: DataTypes.STRING,
  set(v) { this.setDataValue(campo, unificarTipoCliente(v)); },
});

const COLUMNAS = [['tabla_clientes', 'tipoCliente'], ['ventas', 'tipoPantalla'], ['ventas_equipos', 'tipoPantalla'], ['bajas', 'tipoPantalla']];

// Corrige lo ya guardado (idempotente). Si hay algo que cambiar, llama antes a
// `copiar`; si la copia falla no toca nada y se intenta en el próximo arranque.
// Devuelve los cambios: [{ tabla, antes, ahora, n }].
async function unificarTiposGuardados(sequelize, copiar = async () => {}) {
  const cambios = [];
  for (const [tabla, columna] of COLUMNAS) {
    const [filas] = await sequelize.query(`SELECT ${columna} AS antes, COUNT(*) AS n FROM ${tabla} WHERE ${columna} IS NOT NULL GROUP BY ${columna}`);
    for (const { antes, n } of filas) {
      const ahora = unificarTipoCliente(antes);
      if (ahora !== antes) cambios.push({ tabla, columna, antes, ahora, n: Number(n) });
    }
  }
  if (!cambios.length) return [];
  await copiar();
  // Todo o nada: nunca una tabla corregida y otra no
  await sequelize.transaction(async (transaction) => {
    for (const { tabla, columna, antes, ahora } of cambios) {
      await sequelize.query(`UPDATE ${tabla} SET ${columna} = :ahora WHERE ${columna} = :antes`, { replacements: { ahora, antes }, transaction });
    }
  });
  return cambios.map(({ tabla, antes, ahora, n }) => ({ tabla, antes, ahora, n }));
}

module.exports = { unificarTipoCliente, columnaTipoCliente, unificarTiposGuardados };
