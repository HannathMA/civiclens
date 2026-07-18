const router = require('express').Router();
const AuthorityModel = require('../models/authority');
const { requireAuth, requireRole } = require('../middleware/auth');

// GET /api/authorities - list all authorities (public)
router.get('/', async (_req, res, next) => {
  try {
    const authorities = await AuthorityModel.findAll();
    res.json({ authorities });
  } catch (err) { next(err); }
});

// GET /api/authorities/:id
router.get('/:id', async (req, res, next) => {
  try {
    const authority = await AuthorityModel.findById(req.params.id);
    if (!authority) return res.status(404).json({ error: 'Not found' });
    res.json({ authority });
  } catch (err) { next(err); }
});

module.exports = router;
