export function rangeMatches(header: string | null, start: number, end: number, total: number) {
  return header === 'bytes ' + start + '-' + end + '/' + total;
}
