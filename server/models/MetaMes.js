// Meta de cada mes: ingresos totales (COP) y clientes nuevos (activaciones).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MetaMes = sequelize.define('MetaMes', {
  mes:          { type: DataTypes.STRING, primaryKey: true }, // 'YYYY-MM'
  ingresos:     DataTypes.FLOAT,
  activaciones: DataTypes.INTEGER,
}, { tableName: 'metas_mes', timestamps: true });

module.exports = MetaMes;
