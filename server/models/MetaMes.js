// Meta de cada mes: ingresos totales (COP), clientes nuevos (activaciones),
// renovaciones cobradas y clientes que se habían ido y volvieron a pagar.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MetaMes = sequelize.define('MetaMes', {
  mes:          { type: DataTypes.STRING, primaryKey: true }, // 'YYYY-MM'
  ingresos:     DataTypes.FLOAT,
  activaciones: DataTypes.INTEGER,
  renovaciones: DataTypes.INTEGER,
  recuperados:  DataTypes.INTEGER,
}, { tableName: 'metas_mes', timestamps: true });

module.exports = MetaMes;
