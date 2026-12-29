// Pulgar arriba o abajo a las respuestas del asistente, sumado por tema. No
// guarda la respuesta, quién opinó ni datos de nadie (bot/opiniones.js).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const BotOpinion = sequelize.define('BotOpinion', {
  intencion: { type: DataTypes.STRING, primaryKey: true },
  buenas:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  malas:     { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  ultima:    { type: DataTypes.DATEONLY, allowNull: false },
}, { tableName: 'bot_opiniones', timestamps: false });

module.exports = BotOpinion;
