import { createRequire } from 'module';

const require = createRequire(
  new URL('../server/package.json', import.meta.url)
);
const dotenv = require('dotenv');
const pg = require('pg');
const bcrypt = require('bcryptjs');

dotenv.config({ path: new URL('../server/.env', import.meta.url).pathname });

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  const email = 'demo@sweety.app';
  const passwordHash = await bcrypt.hash('SweetyDemo123!', 10);

  const userRes = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    ['Demo User', email, passwordHash]
  );
  const userId = userRes.rows[0].id;

  const samples = [
    // Prior month (November 2026)
    ['2026-11-12', 'morning_fasting', 102],
    ['2026-11-12', 'after_lunch', 148],
    ['2026-11-24', 'morning_fasting', 96],
    ['2026-11-24', 'after_dinner', 154],
    // Earlier in December 2026 (MTD)
    ['2026-12-10', 'morning_fasting', 108],
    ['2026-12-18', 'after_breakfast', 139],
    // Today (Dec 24, 2026)
    ['2026-12-24', 'morning_fasting', 98],
    ['2026-12-24', 'after_breakfast', 134],
  ];

  for (const [date, slot, value] of samples) {
    await pool.query(
      `INSERT INTO glucose_readings (user_id, reading_date, slot, value_mg_dl)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot)
       DO UPDATE SET value_mg_dl = EXCLUDED.value_mg_dl, updated_at = NOW()`,
      [userId, date, slot, value]
    );
  }

  console.log(`Seeded demo user (${email}) and ${samples.length} glucose readings.`);
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
