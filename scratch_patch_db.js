const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'src', 'database', 'database.ts');
let content = fs.readFileSync(dbPath, 'utf8');

const startIdx = content.indexOf('const comprehensiveExercises = [');
const endMatch = content.match(/\];\s*const existingExercises/);
const endIdx = endMatch ? endMatch.index + 2 : -1;

if (startIdx === -1 || endIdx === -1) {
  console.error("Could not find comprehensiveExercises array");
  process.exit(1);
}

const arrayStr = content.substring(startIdx, endIdx);
// Extract the inner content
const innerStr = arrayStr.substring(arrayStr.indexOf('[') + 1, arrayStr.lastIndexOf(']'));

const lines = innerStr.split('\n').filter(l => l.trim().startsWith('{'));

const updatedLines = lines.map(line => {
  // Parse the simple object
  const nameMatch = line.match(/name:\s*'([^']+)'|name:\s*"([^"]+)"/);
  const catMatch = line.match(/category:\s*'([^']+)'|category:\s*"([^"]+)"/);
  
  if (!nameMatch || !catMatch) return line;
  
  const name = nameMatch[1] || nameMatch[2];
  const category = catMatch[1] || catMatch[2];
  
  const muscles = category.split(',').map(s => s.trim());
  const primary = muscles[0] || '';
  const secondary = muscles.slice(1).join(', ');
  
  const nameLower = name.toLowerCase();
  const compoundWords = ['squat', 'deadlift', 'press', 'row', 'pull-up', 'chin-up', 'push-up', 'dips', 'clean', 'snatch', 'jerk', 'lunge', 'step-up'];
  const isCompound = compoundWords.some(w => nameLower.includes(w));
  const compIso = isCompound ? 'Compound' : 'Isolation';
  
  // Replace the closing bracket with the new fields
  return line.replace(' },', `, primary_muscle: '${primary}', secondary_muscle: '${secondary}', compound_isolation: '${compIso}' },`);
});

const newArrayStr = 'const comprehensiveExercises = [\n' + updatedLines.join('\n') + '\n    ];';
content = content.substring(0, startIdx) + newArrayStr + content.substring(endIdx);

// Now update the INSERT and UPDATE queries
content = content.replace(
  /'INSERT INTO Exercise \(name, category, icon_name, is_custom, level, equipment\) VALUES \(\?, \?, \?, 0, \?, \?\);'/,
  "'INSERT INTO Exercise (name, category, icon_name, is_custom, level, equipment, primary_muscle, secondary_muscle, compound_isolation) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?);'"
);
content = content.replace(
  /\[ex\.name, ex\.category, ex\.icon_name, ex\.level, ex\.equipment\]/,
  "[ex.name, ex.category, ex.icon_name, ex.level, ex.equipment, ex.primary_muscle, ex.secondary_muscle, ex.compound_isolation]"
);
content = content.replace(
  /'UPDATE Exercise SET category = \?, icon_name = \?, level = \?, equipment = \? WHERE name = \? AND is_custom = 0;'/,
  "'UPDATE Exercise SET category = ?, icon_name = ?, level = ?, equipment = ?, primary_muscle = ?, secondary_muscle = ?, compound_isolation = ? WHERE name = ? AND is_custom = 0;'"
);
content = content.replace(
  /\[ex\.category, ex\.icon_name, ex\.level, ex\.equipment, ex\.name\]/,
  "[ex.category, ex.icon_name, ex.level, ex.equipment, ex.primary_muscle, ex.secondary_muscle, ex.compound_isolation, ex.name]"
);

fs.writeFileSync(dbPath, content, 'utf8');
console.log("Database patched successfully!");
