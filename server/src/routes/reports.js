import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function parseDateParts(dateStr) {
  if (typeof dateStr !== 'string' || !dateRegex.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { year: y, month: m, day: d };
}

function fmt(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getBounds(period, selectedDateStr) {
  const parts = parseDateParts(selectedDateStr);
  if (!parts) return null;

  const { year, month, day } = parts;

  if (period === 'daily') {
    return { start: selectedDateStr, end: selectedDateStr };
  }

  if (period === 'mtd') {
    return { start: fmt(year, month, 1), end: selectedDateStr };
  }

  if (period === 'monthly') {
    const prevMonthDate = new Date(Date.UTC(year, month - 2, 1));
    const py = prevMonthDate.getUTCFullYear();
    const pm = prevMonthDate.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(py, pm, 0)).getUTCDate();
    return { start: fmt(py, pm, 1), end: fmt(py, pm, lastDay) };
  }

  return null;
}

router.get('/', async (req, res) => {
  const period = String(req.query.period || 'daily').toLowerCase();
  const dateParam =
    req.query.date || new Date().toISOString().slice(0, 10);

  const bounds = getBounds(period, dateParam);
  if (!bounds) {
    return res.status(400).json({
      error: 'Invalid query. Use period=(daily|mtd|monthly) and date=YYYY-MM-DD.',
    });
  }

  try {
    const summaryRes = await pool.query(
      `SELECT
         COUNT(*)::int AS count,
         ROUND(AVG(value_mg_dl)::numeric, 1)::float AS average,
         MIN(value_mg_dl)::int AS min,
         MAX(value_mg_dl)::int AS max
       FROM glucose_readings
       WHERE user_id = $1
         AND reading_date BETWEEN $2::date AND $3::date`,
      [req.user.id, bounds.start, bounds.end]
    );

    const summary = summaryRes.rows[0];
    const hasReadings = summary.count > 0;

    let readings = [];
    if (period === 'daily') {
      const readingsRes = await pool.query(
        `SELECT id, reading_date, slot, value_mg_dl
         FROM glucose_readings
         WHERE user_id = $1 AND reading_date = $2::date
         ORDER BY CASE slot
           WHEN 'morning_fasting' THEN 1
           WHEN 'after_breakfast' THEN 2
           WHEN 'after_lunch' THEN 3
           WHEN 'after_dinner' THEN 4
         END`,
        [req.user.id, bounds.start]
      );
      readings = readingsRes.rows;
    }

    return res.json({
      period,
      selected_date: dateParam,
      range: bounds,
      summary: {
        count: summary.count,
        average: hasReadings ? summary.average : null,
        min: hasReadings ? summary.min : null,
        max: hasReadings ? summary.max : null,
      },
      readings,
    });
  } catch (err) {
    console.error('Reports error:', err);
    return res.status(500).json({ error: 'Failed to generate report.' });
  }
});

export default router;
