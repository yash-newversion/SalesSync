const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const migrationsPath = path.join(__dirname, 'migrations.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await db.query(schemaSql);

  if (fs.existsSync(migrationsPath)) {
    const migrationsSql = fs.readFileSync(migrationsPath, 'utf8');
    await db.query(migrationsSql);
  }

  console.log('Database schema and migrations initialized successfully.');
}

if (require.main === module) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to initialize database schema:', err);
      process.exit(1);
    });
}

module.exports = initDatabase;
