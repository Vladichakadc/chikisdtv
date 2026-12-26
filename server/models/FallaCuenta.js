// Fallas del servicio. Puede ser de la cuenta padre completa o de un solo
// cliente (customerId). `pantallas` y `clientes` son los afectados al
// registrarla, para no perder el dato si luego se mueven o se dan de baja.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FallaCuenta = sequelize.define('FallaCuenta', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  cuentaId:     { type: DataTypes.STRING, allowNull: false },
  fecha:        { type: DataTypes.DATEONLY, allowNull: false },
  tipo:         { type: DataTypes.STRING, allowNull: false },
  detalle:      DataTypes.STRING,
  customerId:   DataTypes.STRING,    // null = falló la cuenta completa
  cliente:      DataTypes.STRING,    // nombre de quien reportó
  idPantalla:   DataTypes.STRING,
  clientes:     DataTypes.TEXT,      // customerId afectados (JSON); null en las antiguas
  causa:        DataTypes.STRING,    // null = aún no se sabe
  solucion:     DataTypes.STRING,    // qué se hizo
  solucionada:  DataTypes.DATEONLY,  // null = sigue fallando
  pantallas:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  usuarioEmail: DataTypes.STRING,
}, { tableName: 'fallas_cuenta', timestamps: true });

module.exports = FallaCuenta;
