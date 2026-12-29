// Quién entró a la aplicación, cuándo y desde qué equipo, y los intentos que no
// pasaron. El correo escrito solo se guarda si es de una cuenta que existe: a
// veces ahí se escribe la contraseña por error.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const IngresoSesion = sequelize.define('IngresoSesion', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId: DataTypes.INTEGER,
  email:     DataTypes.STRING,
  accion:    { type: DataTypes.STRING, allowNull: false },   // 'entrar' | 'cambiar_clave'
  resultado: { type: DataTypes.STRING, allowNull: false },   // 'ok' | 'clave' | 'desconocida' | 'sin_permiso' | 'inactiva' | 'bloqueado'
  equipo:    DataTypes.STRING,                                // "iPhone, Chrome"
  ip:        DataTypes.STRING,
}, {
  tableName: 'ingresos_sesion', timestamps: true, updatedAt: false,
  indexes: [{ fields: ['createdAt'] }],
});

module.exports = IngresoSesion;
