// A qué clientes se les escribió por una falla, para no avisar dos veces y
// saber a quién contarle que ya quedó.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AvisoFalla = sequelize.define('AvisoFalla', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  fallaId:      { type: DataTypes.INTEGER, allowNull: false },
  clave:        { type: DataTypes.STRING, allowNull: false },   // 'c:<customerId>' o 'p:<idPantalla>' si no tiene
  etapa:        { type: DataTypes.STRING, allowNull: false },   // 'aviso' | 'arreglada'
  canal:        { type: DataTypes.STRING, allowNull: false },   // 'whatsapp' | 'copiado'
  usuarioEmail: DataTypes.STRING,
}, {
  tableName: 'avisos_falla', timestamps: true,
  indexes: [{ unique: true, fields: ['fallaId', 'clave', 'etapa'] }],
});

module.exports = AvisoFalla;
