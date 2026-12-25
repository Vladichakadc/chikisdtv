// Gastos del negocio que no son recargas ni compra de equipos (internet,
// publicidad, sueldos…). Los meses van como 'YYYY-MM'. Cuando un gasto cambia
// de valor se cierra (hasta) y se crea otro, para no alterar los meses pasados.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const GastoFijo = sequelize.define('GastoFijo', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:    { type: DataTypes.STRING, allowNull: false },
  categoria: { type: DataTypes.STRING, allowNull: false },
  monto:     { type: DataTypes.FLOAT, allowNull: false },                    // COP cada vez que se paga
  cadaMeses: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }, // 0 = una sola vez
  dia:       { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }, // día de pago
  desde:     { type: DataTypes.STRING, allowNull: false },                   // primer mes en que se paga
  hasta:     DataTypes.STRING,                                               // último mes (null = sigue)
}, { tableName: 'gastos_fijos', timestamps: true });

module.exports = GastoFijo;
