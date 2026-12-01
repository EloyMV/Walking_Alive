export function compareDecimal(left, right) {
  const [wholeA, partA = ''] = String(left).split('.');
  const [wholeB, partB = ''] = String(right).split('.');
  const scale = Math.max(partA.length, partB.length);
  const a = BigInt(wholeA + partA.padEnd(scale, '0'));
  const b = BigInt(wholeB + partB.padEnd(scale, '0'));
  return a < b ? -1 : a > b ? 1 : 0;
}
