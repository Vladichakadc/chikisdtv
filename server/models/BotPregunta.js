// Preguntas que el asistente no supo contestar, para enseñárselas después. Se
// guardan sin nombres, números ni quién la hizo (bot/aprender.js).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const BotPregunta = sequelize.define('BotPregunta', {
  id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  texto:  { type: DataTypes.STRING, allowNull: false, unique: true },
  motivo: { type: DataTypes.STRING, allowNull: false }, // 'no_entendida' | 'sin_respuesta' | 'equivocada'
  veces:  { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  ultima: { type: DataTypes.DATEONLY, allowNull: false },
}, { tableName: 'bot_preguntas', timestamps: false });

module.exports = BotPregunta;
