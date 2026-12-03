require('ts-node/register');
const pool = require('../src/config/database').default || require('../src/config/database');
const crypto = require('crypto');

async function seed() {
  try {
    const users = [
      {
        username: 'bokang',
        email: 'bokang@example.com',
        password_hash: crypto.createHash('sha256').update('changeme').digest('hex'),
        role: 'issuer',
        full_name: 'Bokang Letsapo'
      },
      {
        username: 'verifier1',
        email: 'verifier1@example.com',
        password_hash: crypto.createHash('sha256').update('changeme').digest('hex'),
        role: 'verifier',
        full_name: 'Verifier One'
      },
      {
        username: 'institution1',
        email: 'institution@example.com',
        password_hash: crypto.createHash('sha256').update('changeme').digest('hex'),
        role: 'institution',
        full_name: 'Institution User'
      },
      {
        username: 'ecol1',
        email: 'ecol@example.com',
        password_hash: crypto.createHash('sha256').update('changeme').digest('hex'),
        role: 'ecol',
        full_name: 'ECOL User'
      },
      {
        username: 'admin',
        email: 'admin@example.com',
        password_hash: crypto.createHash('sha256').update('changeme').digest('hex'),
        role: 'admin',
        full_name: 'Admin User'
      }
    ];

    for (const u of users) {
      const exists = await pool.query('SELECT id FROM users WHERE email = $1', [u.email]);
      if (exists.rows.length === 0) {
        await pool.query(
          `INSERT INTO users (username, email, password_hash, role, full_name, is_active) VALUES ($1,$2,$3,$4,$5,$6)`,
          [u.username, u.email, u.password_hash, u.role, u.full_name, true]
        );
        console.log('Inserted', u.email);
      } else {
        console.log('Already exists', u.email);
      }
    }

    console.log('Seeding complete');
    process.exit(0);
  } catch (err) {
    console.error('Seed error', err);
    process.exit(1);
  }
}

seed();
