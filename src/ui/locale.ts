import { language, messages } from '../core/naming';
import { storage } from '../storage/names';
import type { Settings } from './contracts';

const zh = {
  ...messages['zh-TW'],
  skip:'跳到主要內容', settings:'設定', back:'返回', home:'回首頁', title:'圖片轉換器',
  subtitle:'轉換圖片格式或縮小照片', privacy:'只在本機處理, 不上傳檔案',
  pick:'選擇圖片', drop:'拖放圖片到這裡', mobilePick:'選擇要處理的圖片', release:'放開以加入圖片',
  formats:'支援 JPEG, PNG 和 WebP', recent:'最近成品', empty:'還沒有成品',
  emptyHelp:'處理完成的圖片會保留在這裡, 隨時可以下載或分享.',
  clear:'全部清除', clearTitle:'清除所有最近成品?', clearHelp:'刪除後無法復原. 已下載的檔案不受影響.',
  selected:'已選圖片', add:'加入圖片', reset:'重新選擇', convert:'轉換格式', reduce:'縮小照片',
  keep:'維持原格式, 不放大', choose:'選擇動作', separate:'逐張設定', start:'開始處理',
  unsupported:'無法處理這批檔案. 請重新選擇 JPEG, PNG 或 WebP 圖片.', mismatch:'副檔名與內容不符',
  confirm:'確認轉換', proceed:'繼續處理', large:'這批圖片包含大檔案',
  limits:'單檔超過手機 500 MB 或電腦 2 GB 時, 處理可能較久或記憶體不足. 仍要繼續嗎?',
  alpha:'透明區域會改為白色.', animation:'動圖只會保留第一幀.',
  cancel:'取消', stop:'取消處理', stopTitle:'要停止處理嗎?', stopHelp:'已完成的成品會保留. 尚未完成的項目將取消.',
  resume:'繼續處理', running:'處理中…', progress:'總進度', processed:'已處理 {n} / {total}',
  summary:'處理結果', again:'換一種', done:'完成', error:'失敗', cancelled:'已取消',
  noGainHelp:'縮小後沒有節省空間, 未另存檔案.', share:'分享', download:'下載', all:'分享全部成品',
  downloadAll:'下載全部成品', copy:'複製診斷', copied:'已複製診斷', manual:'請手動複製以下診斷',
  readError:'無法讀取成品. 請檢查瀏覽器的儲存權限.', exportError:'無法匯出. 請改用單張下載.',
  theme:'外觀', system:'跟隨系統', light:'淺色', dark:'深色', locale:'語言', profile:'縮小設定',
  high:'高畫質', standard:'標準', smallest:'最小', edge:'長邊上限 {size} px', lab:'M0 實機風險驗證',
  external:'請用外部瀏覽器開啟本頁.', update:'有新版本, 要重新載入嗎?', unavailable:'無法啟動轉換器. 請重新載入或更新瀏覽器.',
  preferences:'無法儲存偏好, 此次變更只在本頁生效.', details:'展開或收合完整檔名',
  CORRUPT_INPUT:'無法讀取圖片, 請確認原檔能正常開啟.',
  UNSUPPORTED_INPUT:'不支援這個格式. 請選擇 JPEG, PNG 或 WebP.',
  UNSUPPORTED_CODEC:'瀏覽器不支援此編碼, 請換一種格式.',
  ENCRYPTED:'檔案已加密, 請先解除保護.', OUT_OF_MEMORY:'記憶體不足, 請改用較小的圖片.',
  STORAGE_FULL:'儲存空間不足, 請先下載並清除不需要的成品.', ENGINE_LOAD_FAILED:'無法載入轉換工具, 請重新開啟本頁.',
  OUTPUT_MISMATCH:'成品格式驗證失敗, 請換一種格式.', ABORTED:'處理逾時或中斷, 請重試.', INTERNAL:'處理失敗, 請重試或換一種格式.',
};

const en: Record<keyof typeof zh, string> = {
  ...messages.en,
  skip:'Skip to main content', settings:'Settings', back:'Back', home:'Home', title:'Image converter',
  subtitle:'Convert images or shrink photos', privacy:'Processed on this device. No uploads.',
  pick:'Choose images', drop:'Drop images here', mobilePick:'Choose images to process', release:'Release to add images',
  formats:'Supports JPEG, PNG and WebP', recent:'Recent results', empty:'No results yet',
  emptyHelp:'Your converted images will stay here for you to download or share.',
  clear:'Clear all', clearTitle:'Clear all recent results?', clearHelp:'This cannot be undone. Downloaded files will stay on your device.',
  selected:'Selected images', add:'Add images', reset:'Start over', convert:'Convert format', reduce:'Shrink photos',
  keep:'Keep original format and never enlarge', choose:'Choose an action', separate:'Choose per image', start:'Start processing',
  unsupported:'Cannot process this selection. Choose JPEG, PNG or WebP images.', mismatch:'File extension does not match the contents',
  confirm:'Confirm conversion', proceed:'Continue', large:'Large file detected',
  limits:'Files over 500 MB on mobile or 2 GB on desktop may take longer or run out of memory. Continue?',
  alpha:'Transparent areas will turn white.', animation:'Only the first frame will be kept.',
  cancel:'Cancel', stop:'Stop processing', stopTitle:'Stop processing?', stopHelp:'Completed results will be kept. Unfinished items will be cancelled.',
  resume:'Keep processing', running:'Processing…', progress:'Overall progress', processed:'Processed {n} of {total}',
  summary:'Results', again:'Try another format', done:'Done', error:'Failed', cancelled:'Cancelled',
  noGainHelp:'No space saved. No new file was created.', share:'Share', download:'Download', all:'Share all results',
  downloadAll:'Download all results', copy:'Copy diagnostics', copied:'Diagnostics copied', manual:'Copy these diagnostics manually',
  readError:'Cannot read results. Check browser storage permissions.', exportError:'Export failed. Try downloading one image at a time.',
  theme:'Appearance', system:'System', light:'Light', dark:'Dark', locale:'Language', profile:'Shrink profile',
  high:'High quality', standard:'Standard', smallest:'Smallest', edge:'Longest side up to {size} px', lab:'M0 device tests',
  external:'Open this page in an external browser.', update:'A new version is available. Reload?', unavailable:'Cannot start the converter. Reload or update your browser.',
  preferences:'Preferences could not be saved. Changes only apply to this page.', details:'Show or hide full filename',
  CORRUPT_INPUT:'Cannot read this image. Check that the original opens.',
  UNSUPPORTED_INPUT:'Unsupported input. Choose JPEG, PNG or WebP.',
  UNSUPPORTED_CODEC:'This browser cannot encode this format. Choose another format.',
  ENCRYPTED:'Unlock this file before converting.', OUT_OF_MEMORY:'Not enough memory. Try a smaller image.',
  STORAGE_FULL:'Not enough storage space. Download and clear unwanted results.', ENGINE_LOAD_FAILED:'Cannot load the converter. Reopen this page.',
  OUTPUT_MISMATCH:'Output verification failed. Choose another format.', ABORTED:'Processing timed out or stopped. Try again.', INTERNAL:'Processing failed. Try again or choose another format.',
};

export const copy = { 'zh-TW': zh, en };
export type Locale = keyof typeof copy;
export type Text = typeof en;
export type Preferences = Pick<Settings,'theme'|'shrinkProfile'> & { locale: Locale };
export const preferenceKey = storage.settings + ':ui';
export function preferences(): Preferences {
  const fallback: Preferences = { theme:'system', shrinkProfile:'standard', locale:language(navigator.language) };
  try {
    const p = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}');
    return {
      theme: p.theme === 'dark' || p.theme === 'light' ? p.theme : 'system',
      shrinkProfile: p.shrinkProfile === 'high' || p.shrinkProfile === 'smallest' ? p.shrinkProfile : 'standard',
      locale: p.locale === 'en' || p.locale === 'zh-TW' ? p.locale : fallback.locale,
    };
  } catch { return fallback; }
}

export function bytes(size: number, locale: Locale) {
  const unit = size >= 1e9 ? 3 : size >= 1e6 ? 2 : size >= 1000 ? 1 : 0;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(size / 1000 ** unit)
    + '\u00a0' + ['B','KB','MB','GB'][unit];
}
