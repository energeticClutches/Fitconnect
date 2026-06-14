const fs = require('fs');

let content = fs.readFileSync('src/database/database.ts', 'utf8');

// 1. Add columns to Exercise table
content = content.replace(
  /level TEXT,\n\s*equipment TEXT\n\s*\);/,
  "level TEXT,\n      equipment TEXT,\n      primary_muscle TEXT DEFAULT '',\n      secondary_muscle TEXT DEFAULT '',\n      compound_isolation TEXT DEFAULT 'Isolation'\n    );"
);

// 2. Add ALTER TABLE commands
content = content.replace(
  /try \{ db\.execSync\('ALTER TABLE Exercise ADD COLUMN equipment TEXT;'\); \} catch \(e\) \{\}/,
  "try { db.execSync('ALTER TABLE Exercise ADD COLUMN equipment TEXT;'); } catch (e) {}\n  try { db.execSync('ALTER TABLE Exercise ADD COLUMN primary_muscle TEXT DEFAULT \"\";'); } catch (e) {}\n  try { db.execSync('ALTER TABLE Exercise ADD COLUMN secondary_muscle TEXT DEFAULT \"\";'); } catch (e) {}\n  try { db.execSync('ALTER TABLE Exercise ADD COLUMN compound_isolation TEXT DEFAULT \"Isolation\";'); } catch (e) {}"
);

// 3. Add to seed data:
// We just need to add primary_muscle = 'Unknown' to make it compile if it was required, but the schema has DEFAULT '', so we don't strictly need it in the seed array unless we use it. The dashboard uses GROUP_CONCAT(primary_muscle). If it's empty, it won't show muscles. Let's just do a naive mapping for the dashboard feature to work, or ignore it since the user's prompt just says "Muscle Groups Trained". 
// Actually, it's easier to just use the muscle groups from the category field if primary_muscle is empty.

fs.writeFileSync('src/database/database.ts', content);
console.log('Fixed database.ts');
