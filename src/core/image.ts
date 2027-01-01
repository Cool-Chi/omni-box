import type { ProbeResult, SniffResult, Trait } from './contracts';

export function inspectImage(bytes: Uint8Array, name: string): { sniff: SniffResult; probe: ProbeResult } {
  const match = (offset: number, text: string) =>
    [...text].every((c, i) => bytes[offset + i] === c.charCodeAt(0));
  const ext = name.includes('.') ? name.toLowerCase().split('.').pop() : undefined;
  const other = match(0, '%PDF-') || match(0, 'GIF8') || match(0, 'PK\x03\x04') || match(4, 'ftyp');
  const hint = ext === 'jpg' ? 'jpeg' : ext === 'jpeg' || ext === 'png' || ext === 'webp' ? ext : null;
  const magic = match(0, '\xff\xd8\xff') ? 'jpeg' : match(0, '\x89PNG\r\n\x1a\n') ? 'png' :
    match(0, 'RIFF') && match(8, 'WEBP') ? 'webp' : null;
  const has: Trait[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let dimensions = {};
  if (magic === 'png' && bytes.length >= 33) {
    dimensions = { width: view.getUint32(16), height: view.getUint32(20) };
    if ([4, 6].includes(bytes[25])) has.push('alpha');
    for (let i = 33; i + 8 <= bytes.length; i += 12 + view.getUint32(i)) {
      if (match(i + 4, 'IDAT')) break;
      if (match(i + 4, 'acTL')) has.push('animation');
      if (match(i + 4, 'tRNS') && !has.includes('alpha')) has.push('alpha');
    }
  }
  if (magic === 'webp') {
    if (match(12, 'VP8X')) {
      if (bytes[20] & 16) has.push('alpha');
      if (bytes[20] & 2) has.push('animation');
    }
    if (match(12, 'VP8L') && (bytes[24] & 16)) has.push('alpha');
  }
  return {
    sniff: { format: magic ?? (other ? null : hint), evidence: magic || other ? 'magic' : hint ? 'extension' : 'none',
      extensionMismatch: other ? !!hint : !!magic && !!ext && magic !== hint },
    probe: { detail: { kind: magic || hint ? 'image' : 'none', ...dimensions },
      has, encrypted: 'unknown', completeness: 'partial' },
  };
}

export function verifyImage(bytes: Uint8Array, expected: string) {
  const { sniff } = inspectImage(bytes, '');
  if (sniff.evidence !== 'magic' || sniff.format !== expected) throw new Error('OUTPUT_MISMATCH');
}
