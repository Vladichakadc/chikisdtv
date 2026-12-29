// Recordatorios que alguien del equipo le pide a Chiki para sí mismo ("recuérdame
// llamar a Abel el viernes"). No es `Recordatorio`, que son los mensajes de cobro
// enviados a clientes. Fecha y hora son las del reloj de quien lo pidió: el
// navegador las compara con la suya, sin convertir zonas horarias.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RecordatorioPersonal = sequelize.define('RecordatorioPersonal', {
  id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId:  { type: DataTypes.INTEGER, allowNull: false },
  texto:      { type: DataTypes.STRING, allowNull: false },
  fecha:      { type: DataTypes.DATEONLY, allowNull: false },
  hora:       DataTypes.STRING,   // 'HH:MM', o vacío si es para todo el día
  customerId: DataTypes.STRING,   // si nombra a un solo cliente, para abrir su ficha
  hecho:      DataTypes.DATE,
}, {
  tableName: 'recordatorios_personales', timestamps: true,
  indexes: [{ fields: ['usuarioId', 'hecho'] }],
});

module.exports = RecordatorioPersonal;
