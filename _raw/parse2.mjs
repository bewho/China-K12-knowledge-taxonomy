import fs from 'fs';
const raw = JSON.parse(fs.readFileSync('F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/_raw/ct_tree.json','utf8'));
const blobs = raw.tree.filter(e=>e.type==='blob');

// Skip non-curriculum special dirs
const SKIP_TOP = new Set(['.cache','README.md','学数学最重要的刷习题在这里']);

// We'll collect, for each (stage, subject, edition, grade) the textbook files
const stats = {}; // stage -> subject -> edition -> [grades]
const gradeSet = new Set();
const editionSet = new Set();
const fileExt = {};
let pdfFiles = 0, splitFiles = 0, otherFiles = 0;

for (const b of blobs) {
  const p = b.path;
  const parts = p.split('/');
  const top = parts[0];
  if (SKIP_TOP.has(top)) continue;
  if (parts.length < 4) continue; // need stage/subject/edition/grade/file at least
  const [stage, subject, edition, grade, ...rest] = parts;
  editionSet.add(edition);
  gradeSet.add(grade);
  const fname = rest.join('/') || (parts[parts.length-1]);
  const ext = (fname.split('.').pop()||'').toLowerCase();
  fileExt[ext] = (fileExt[ext]||0)+1;
  if (ext === 'pdf') { if (/\.\d+$/.test(fname.replace(/\.pdf$/,''))) splitFiles++; else pdfFiles++; }
  else otherFiles++;
  if (!stats[stage]) stats[stage] = {};
  if (!stats[stage][subject]) stats[stage][subject] = {};
  if (!stats[stage][subject][edition]) stats[stage][subject][edition] = new Set();
  stats[stage][subject][edition].add(grade);
}

console.log('=== FILE TYPES ===', fileExt);
console.log('pdf (whole):', pdfFiles, ' split(.1/.2):', splitFiles, ' other:', otherFiles);
console.log('\n=== DISTINCT EDITIONS (', editionSet.size, ') ===');
console.log([...editionSet].sort().join('\n'));
console.log('\n=== DISTINCT GRADES (', gradeSet.size, ') ===');
console.log([...gradeSet].sort().join('\n'));

// Per stage: #subjects, total textbook counts
console.log('\n=== PER-STAGE SUMMARY ===');
for (const stage of Object.keys(stats).sort()) {
  let nsubj = 0, nedit = 0, ngrade = 0, nfiles = 0;
  for (const subj of Object.keys(stats[stage])) {
    nsubj++;
    for (const ed of Object.keys(stats[stage][subj])) {
      nedit++;
      ngrade += stats[stage][subj][ed].size;
      nfiles += stats[stage][subj][ed].size;
    }
  }
  console.log(`[${stage}] subjects=${nsubj} editions=${nedit} grade-branches=${ngrade}`);
}
