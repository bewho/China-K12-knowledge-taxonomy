import fs from 'fs';

const raw = JSON.parse(fs.readFileSync('F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/_raw/ct_tree.json','utf8'));
const tree = raw.tree;
console.log('total entries:', tree.length);

const paths = tree.filter(e=>e.type==='blob').map(e=>e.path);
console.log('blob files:', paths.length);

// distinct top-level (stage) dirs
const stages = new Set();
for (const p of paths) {
  const top = p.split('/')[0];
  stages.add(top);
}
console.log('\n=== TOP-LEVEL (学段) ===');
for (const s of [...stages].sort()) console.log(' -', s);

// For each stage, list subjects
console.log('\n=== STAGE -> SUBJECTS ===');
const stageSubjects = {};
for (const p of paths) {
  const parts = p.split('/');
  if (parts.length>=2) {
    const st = parts[0];
    const subj = parts[1];
    if (!stageSubjects[st]) stageSubjects[st] = new Set();
    stageSubjects[st].add(subj);
  }
}
for (const st of Object.keys(stageSubjects).sort()) {
  console.log(`\n[${st}] ${stageSubjects[st].size} subjects:`);
  for (const s of [...stageSubjects[st]].sort()) console.log('   -', s);
}
