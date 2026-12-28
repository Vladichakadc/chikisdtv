// Bitácora del asistente: qué guardó (o se canceló), quién lo confirmó y cuándo.
// Las preguntas no se guardan aquí (ver BotPregunta).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const BotAccion = sequelize.define('BotAccion', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId:    DataTypes.INTEGER,
  usuarioEmail: DataTypes.STRING,
  herramienta:  { type: DataTypes.STRING, allowNull: false },
  detalle:      DataTypes.STRING,
  datos:        DataTypes.TEXT,     // JSON con lo que se guardó
  estado:       { type: DataTypes.STRING, allowNull: false }, // 'hecha' | 'cancelada' | 'fallida'
  error:        DataTypes.STRING,
}, { tableName: 'bot_acciones', timestamps: true, updatedAt: false });

module.exports = BotAccion;
