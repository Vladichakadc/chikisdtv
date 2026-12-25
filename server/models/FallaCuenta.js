// Fallas del servicio por cuenta padre. `pantallas` es cuántas estaban en uso
// el día de la falla, para no perder el dato si luego se mueven.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FallaCuenta = sequelize.define('FallaCuenta', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  cuentaId:     { type: DataTypes.STRING, allowNull: false },
  fecha:        { type: DataTypes.DATEONLY, allowNull: false },
  tipo:         { type: DataTypes.STRING, allowNull: false },
  detalle:      DataTypes.STRING,
  solucionada:  DataTypes.DATEONLY,  // null = sigue fallando
  pantallas:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  usuarioEmail: DataTypes.STRING,
}, { tableName: 'fallas_cuenta', timestamps: true });

module.exports = FallaCuenta;
