const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Client } = require('../models');
const { verifyToken } = require('../middleware/authMiddleware');

const JWT_SECRET = require('../config/jwt');
const { rateLimit } = require('express-rate-limit');
const { registrarBloqueo, registrarIngreso } = require('../services/ingresosSesion');

// Rate limiter para prevención de fuerza bruta (VibeSec / OWASP)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // 5 intentos por IP
  message: { error: 'Demasiados intentos fallidos. Por favor, inténtalo de nuevo en 15 minutos.' },
  handler: async (req, res, _next, opciones) => {
    await registrarBloqueo(req, req.path === '/login' ? 'entrar' : 'cambiar_clave');
    res.status(opciones.statusCode).json(opciones.message);
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rutas con sesión iniciada: más holgado y aparte del límite de login
const sesionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { error: 'Demasiadas solicitudes. Por favor, inténtalo de nuevo en unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const firmarToken = (client, mustChangePassword) => jwt.sign(
  { id: client.id, role: client.role, name: client.name, email: client.email, customerId: client.customerId, mustChangePassword },
  JWT_SECRET,
  { expiresIn: '8h' }
);

// GET /api/auth/me — datos de la sesión para avisar cuándo vence la contraseña
router.get('/me', sesionLimiter, verifyToken, async (req, res) => {
  try {
    const client = await Client.findByPk(req.user.id, { attributes: ['role', 'passwordLastChanged'] });
    if (!client) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ role: client.role, passwordLastChanged: client.passwordLastChanged });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res) => {
  try {
    const { password } = req.body;
    // Un espacio al copiar/pegar el correo no debe dar "Credenciales incorrectas"
    const email = String(req.body.email ?? '').trim();
    if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' });

    const client = await Client.findOne({ where: { email } });
    if (!client) {
      await registrarIngreso(req, { resultado: 'desconocida' });
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const valid = await bcrypt.compare(password, client.password);
    if (!valid) {
      await registrarIngreso(req, { cliente: client, resultado: 'clave' });
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    // ChikisdTV es una herramienta interna de administración — no existe portal
    // de cliente final. Las cuentas role='user' (importadas históricamente) no
    // tienen acceso al panel.
    if (client.role !== 'admin') {
      await registrarIngreso(req, { cliente: client, resultado: 'sin_permiso' });
      return res.status(403).json({ error: 'Acceso restringido al equipo administrador' });
    }

    if (client.estatus === 'Inactivo') {
      await registrarIngreso(req, { cliente: client, resultado: 'inactiva' });
      return res.status(403).json({ error: 'Cuenta inactiva' });
    }


    let mustChangePassword = client.mustChangePassword;
    if (client.role === 'admin' && client.passwordLastChanged) {
      const daysSinceChange = (new Date() - new Date(client.passwordLastChanged)) / (1000 * 60 * 60 * 24);
      if (daysSinceChange >= 90) {
        mustChangePassword = true;
      }
    }

    const token = firmarToken(client, mustChangePassword);

    await registrarIngreso(req, { cliente: client, resultado: 'ok' });
    res.json({ token, role: client.role, name: client.name, mustChangePassword });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', sesionLimiter, verifyToken, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });

    const client = await Client.findByPk(req.user.id);
    if (!client) return res.status(404).json({ error: 'Usuario no encontrado' });

    const hashed = await bcrypt.hash(newPassword, 10);
    await client.update({ password: hashed, mustChangePassword: false, passwordLastChanged: new Date() });

    await registrarIngreso(req, { cliente: client, accion: 'cambiar_clave', resultado: 'ok' });

    // El token anterior sigue marcado con mustChangePassword y /api/admin lo
    // rechazaría: se entrega uno nuevo para continuar sin volver a iniciar sesión.
    res.json({ message: 'Contraseña actualizada correctamente', token: firmarToken(client, false) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/public-change-password
router.post('/public-change-password', authLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const email = String(req.body.email ?? '').trim();
    if (!email || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    const client = await Client.findOne({ where: { email } });
    if (!client) {
      await registrarIngreso(req, { accion: 'cambiar_clave', resultado: 'desconocida' });
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const valid = await bcrypt.compare(currentPassword, client.password);
    if (!valid) {
      await registrarIngreso(req, { cliente: client, accion: 'cambiar_clave', resultado: 'clave' });
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await Client.update({ password: hashed, mustChangePassword: false, passwordLastChanged: new Date() }, { where: { id: client.id } });

    await registrarIngreso(req, { cliente: client, accion: 'cambiar_clave', resultado: 'ok' });
    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
