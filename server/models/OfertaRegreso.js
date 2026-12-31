// Ofertas hechas a clientes dados de baja para que vuelvan. Si volvió no se
// guarda aquí: se deduce de sus pagos posteriores (services/ofertasRegreso.js).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const OfertaRegreso = sequelize.define('OfertaRegreso', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  idBaja:       { type: DataTypes.STRING, allowNull: false },
  fecha:        { type: DataTypes.DATEONLY, allowNull: false },
  descuento:    DataTypes.INTEGER,   // %; null = no se sabe
  plan:         DataTypes.STRING,    // planes que se le ofrecieron: 'Mensual, Anual'
  valor:        DataTypes.INTEGER,   // COP del plan destacado, ya con descuento
  validaHasta:  DataTypes.DATEONLY,
  medio:        { type: DataTypes.STRING, allowNull: false },
  respuesta:    DataTypes.STRING,    // 'interesado' | 'no' (null = no ha respondido)
  nota:         DataTypes.STRING,
  usuarioEmail: DataTypes.STRING,
}, { tableName: 'ofertas_regreso', timestamps: true });

module.exports = OfertaRegreso;
