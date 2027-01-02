// GET /api/widget/cifras — qué está bien y qué está pendiente, para el widget del celular.
// Sin sesión a propósito (ver services/cifrasWidget.js): solo lectura, con límite
// de consultas y con interruptor: WIDGET_CIFRAS=no la apaga.
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { cifrasWidget } = require('../services/cifrasWidget');

const router = express.Router();
const limite = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, message: { error: 'Demasiadas consultas.' }, standardHeaders: true, legacyHeaders: false });

router.get('/cifras', limite, async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  if (process.env.WIDGET_CIFRAS === 'no') return res.status(404).json({ error: 'No disponible.' });
  try {
    res.json(await cifrasWidget());
  } catch (err) {
    console.error('[WIDGET]', err.message);
    res.status(500).json({ error: 'No se pudieron leer las cifras.' });
  }
});

module.exports = router;
