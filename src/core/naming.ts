export const messages = {
  'zh-TW': {
    shrink: '{name}_縮小', merge: '{name}_合併', page: '{name}_第{page}頁',
    noGain: '沒變小', interrupted: '上次轉換因頁面重新載入而中斷. 已完成的檔案保留在最近成品.',
    received: '已收到 {count} 個檔案', failed: '無法領取檔案, 請再試一次.',
  },
  en: {
    shrink: '{name}_shrunk', merge: '{name}_merged', page: '{name}_p{page}',
    noGain: 'No gain', interrupted: 'The page reloaded during conversion. Completed files are in recent results.',
    received: 'Received {count} files', failed: 'Could not receive files. Please try again.',
  },
} as const;

export const language = (locale = '') => /^en(-|$)/i.test(locale) ? 'en' : 'zh-TW';

export function outputName(source: string, format: string, action: 'convert' | 'shrink' | 'merge' | 'page',
  used: Set<string>, locale?: string, page = 1) {
  const name = source.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '').replace(/[<>:"|?*\x00-\x1f]/g, '_')
    .replace(/^[. ]+|[. ]+$/g, '') || 'image';
  const stem = action === 'convert' ? name : messages[language(locale)][action]
    .replace('{page}', String(page).padStart(2, '0')).replace('{name}', () => name);
  const ext = '.' + (format === 'jpeg' ? 'jpg' : format);
  let candidate = stem + ext;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = stem + ' (' + i + ')' + ext;
  used.add(candidate.toLowerCase());
  return candidate;
}
