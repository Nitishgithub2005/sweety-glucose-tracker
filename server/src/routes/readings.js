import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createReadingSchema,
  updateReadingSchema,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { date, from, to } = req.query;
  const params = [req.user.id];
  const conditions = ['user_id = $1'];

  if (date) {
    params.push(date);
    conditions.push(`reading_date = $${params.length}`);
  } else {
    if (from) {
      params.push(from);
      conditions.push(`reading_date >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      conditions.push(`reading_date <= $${params.length}`);
    }
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, user_id, reading_date, slot, value_mg_dl, created_at, updated_at
       FROM glucose_readings
       WHERE ${conditions.join(' AND ')}
       ORDER BY reading_date DESC, id ASC`,
      params
    );
    return res.json({ readings: rows });
  } catch (err) {
    console.error('List readings error:', err);
    return res.status(500).json({ error: 'Failed to fetch readings.' });
  }
});

router.post('/', async (req, res) => {
  const parsed = createReadingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const { reading_date, slot, value_mg_dl } = parsed.data;

  try {
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date = $2`,
      [req.user.id, reading_date]
    );

    if (countRes.rows[0].total >= 4) {
      return res.status(409).json({
        error: 'Maximum of 4 readings allowed per day.',
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO glucose_readings (user_id, reading_date, slot, value_mg_dl)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, reading_date, slot, value_mg_dl, created_at, updated_at`,
      [req.user.id, reading_date, slot, value_mg_dl]
    );

    return res.status(201).json({ reading: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: `A reading for ${slot} on ${reading_date} already exists.`,
      });
    }
    if (err.code === '23514') {
      return res.status(400).json({ error: 'Invalid slot or glucose value.' });
    }
    console.error('Create reading error:', err);
    return res.status(500).json({ error: 'Failed to create reading.' });
  }
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid reading id.' });
  }

  const parsed = updateReadingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  try {
    const existingRes = await pool.query(
      `SELECT id, user_id, reading_date, slot, value_mg_dl
       FROM glucose_readings
       WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );

    if (existingRes.rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const current = existingRes.rows[0];
    const currentDateStr =
      current.reading_date instanceof Date
        ? current.reading_date.toISOString().slice(0, 10)
        : String(current.reading_date).slice(0, 10);

    const nextDate = parsed.data.reading_date ?? currentDateStr;
    const nextSlot = parsed.data.slot ?? current.slot;
    const nextValue = parsed.data.value_mg_dl ?? current.value_mg_dl;

    if (nextDate !== currentDateStr) {
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM glucose_readings
         WHERE user_id = $1 AND reading_date = $2`,
        [req.user.id, nextDate]
      );
      if (countRes.rows[0].total >= 4) {
        return res.status(409).json({
          error: 'Maximum of 4 readings allowed per day.',
        });
      }
    }

    const { rows } = await pool.query(
      `UPDATE glucose_readings
       SET reading_date = $1, slot = $2, value_mg_dl = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, reading_date, slot, value_mg_dl, created_at, updated_at`,
      [nextDate, nextSlot, nextValue, id, req.user.id]
    );

    return res.json({ reading: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'A reading for that slot and date already exists.',
      });
    }
    console.error('Update reading error:', err);
    return res.status(500).json({ error: 'Failed to update reading.' });
  }
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid reading id.' });
  }

  try {
    const { rowCount } = await pool.query(
      'DELETE FROM glucose_readings WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }
    return res.status(204).send();
  } catch (err) {
    console.error('Delete reading error:', err);
    return res.status(500).json({ error: 'Failed to delete reading.' });
  }
});

export default router;
