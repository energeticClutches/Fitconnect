const fs = require('fs');

const file = 'src/components/ui/WorkoutQualityDashboard.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/Typography\.fonts\.semiBold/g, "'Inter-SemiBold'");
content = content.replace(/Typography\.fonts\.bold/g, "'Inter-Bold'");
content = content.replace(/Typography\.fonts\.medium/g, "'Inter-Medium'");
content = content.replace(/Typography\.fonts\.regular/g, "'Inter-Regular'");

fs.writeFileSync(file, content);
console.log('Fonts fixed!');
