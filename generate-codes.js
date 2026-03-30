// ============================================================
// SCHOLAR'S GAUNTLET — Access Code Generator
// Run with: node generate-codes.js 10
// (replace 10 with however many codes you need)
// Then copy the output into conjure.js VALID_CODES object
// ============================================================

const count = parseInt(process.argv[2]) || 5;

const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous chars like 0/O, 1/I

function randomSegment(len) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateCode() {
  return `GAUNTLET-${randomSegment(4)}-${randomSegment(4)}`;
}

console.log(`\n// Generated ${count} access codes — paste into VALID_CODES in conjure.js\n`);

for (let i = 0; i < count; i++) {
  const code = generateCode();
  console.log(`  "${code}": { used: false, buyer: "" },`);
}

console.log('');
