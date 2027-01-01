<!-- tpl: SPEC v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box M1 規格

> M1-2 外場實作完成, 待 Android 與 Windows 11 實機視覺與整合驗收. 沿用 [凍結契約](DATA_CONTRACTS.md) 第 5 節和 [架構](ARCHITECTURE.md). 版本, 進度與實測數字見 [專案狀態](../PROJECT_STATE.md).

## 1. 範圍與交付

- M1-1 內場核心與入口. 以純 TS 規劃和協調圖片工作, 在 Worker 轉檔, 在本機保存成品. 接通分享和檔案關聯, 保留 M0 實機風險驗證及原生狀態提示.
- M1-2 外場 UI 與動效體檢. 接上選檔, 拖放, 動作, 進度, 取消, 成品與設定畫面. 依 [設計系統](DESIGN_SYSTEM.md) 與 [元件清冊](COMPONENTS.md) 執行. 外部設計技能僅調整外觀, 不改事件順序, 參數或契約 (ADR-009).
- 不上傳, 不備份來源, 不加第三方套件. 不含進階圖片工具包和字型, 影音, PDF 或封存. 沿用 M0 資產驗證及獨立快取, 不預快取 WASM (ADR-006).

## 2. 輸入與規劃

1. 由 `src/app/registry.ts#createRuntime` 建立單一實例. 選檔, 拖放, 貼上及系統入口共用 `add(files, source)`. 僅讀檔頭前 64 KiB, 優先依 JPEG, PNG, WebP 特徵辨識. 副檔名僅作後備, 不符時保留旗標. 未完全探測的資料標示 partial.
2. `offers()` 依不可變選取順序取得共用動作. 每個輸入對應一個 job. 轉格式只列其他可編碼格式, 縮小使用 auto 並各自維持格式. 混有不支援的格式時, 不提供整批共用動作. 外場可依序逐檔呼叫 `service.plan` 並傳入每檔一個 offer. 不支援者須告知使用者.
3. 依 Worker 實測可編碼集合篩選宣告. 只開放內建直接路徑, 無下載, 無多跳或靜默降級. 只提示來源具有的損失. 動圖轉為單幀, JPEG 透明區鋪白底 (ADR-001, ADR-002).
4. 單檔嚴格超過手機 500 MB 或電腦 2 GB 才提示 large-file. 採十進位, 不累計, 可返回或繼續. 大檔同時有損失時確認頁也要列出各 job 的 drops.

## 3. 執行與結算

- `state` 符合 ScreenState, 以 `subscribe` 觀察. `dispatch({type: 'choose', offers}, profile)` 直接執行或進 confirm. 確認時傳入相同設定檔. running 收到 back 或 cancel 切換取消提示, 再 confirm 才呼叫 cancelCurrent. result 可用 again 重選動作, back 回首頁.
- 一次執行一個 Worker. 以原檔 Blob 傳入, 依方向轉正, 重繪為 sRGB, 不複製來源中繼資料 (ADR-003). JPEG 與 WebP 一般品質 85, PNG 無損編碼. 縮小等比取整, 最少 1 px, 不放大. PNG 僅套尺寸限制.

| 縮小設定檔 | 長邊上限 (px) | 有損品質 |
| :--- | ---: | ---: |
| 高畫質 high | 4096 | 90 |
| 標準 standard (預設) | 2048 | 80 |
| 最小 smallest | 1280 | 70 |

- BatchProgress 使用從 0 起算的 currentIndex, 未知進度為 null, completedCount 計入所有已結算項目. 成品訊息先暫存, 收到 done 且檔頭與目標相符後才提交. 取消或單項超過 120 秒先送 abort, 250 ms 未回應即終止. 逾時回 failed 和 ABORTED, 使用者取消則未完成者回 cancelled (ADR-004).
- 一般轉檔更換副檔名, JPEG 用 .jpg. 縮小附加 _縮小 或 _shrunk, 英語系用英文, 其餘預設繁中. 同批重名補 (2), (3). 縮小結果大於或等於原檔回 no-gain (沒變小), 不提交新檔或原檔.
- 逐項回 done, failed, no-gain 或 cancelled. 失敗可繼續下一項. 複製診斷僅含代碼, 裝置類型與引擎版本. 最近成品經 `results.list/read/remove/clear/usedBytes` 操作, 只處理專案 OPFS 目錄. 串流寫完最後的清單才可見, 下次列舉清理中斷暫存. 請求持久儲存, 容量不足回 STORAGE_FULL, 清除網站資料仍可能遺失成品.

## 4. 系統入口與重啟 (ADR-005)

- M0 的 Android 相簿再次分享會重啟頁面. 優先 focus-existing, 其次 navigate-existing. 沿用部署子路徑的 share_target 與 file_handlers. 同一支 SW 接收 multipart POST, 寫妥專案快取再回 303. Windows 透過 launchQueue 取得檔案.
- 頁面初次接管重載後, 啟動及再次喚醒時領取. 依 scope 與鎖隔離, 逐批交接. 只有 files-added 進入選取後才刪除該批. 忙碌時留存至可接收, 不覆蓋執行中或結果畫面. 已簽收的來源不再備份.
- 跨重啟只記錄執行旗標, 不記錄檔名. 若鎖已釋放且旗標仍在, 提示上次中斷並保留最近成品. 不自動重跑, 不承諾還原已簽收的來源. 更新只在閒置時提示.

## 5. 驗收清單

### M1-1 自動化

- [x] 型別與契約同步, 守門, Vitest, 建置. 指令為 `npm run verify`.
- [x] 規劃, 跨格式批次, 能力缺漏, 軟護欄邊界, 雙語鍵與佔位符, 同名及去識別診斷.
- [x] 建置後以 `node tests/m1-browser.mjs "<瀏覽器執行檔>"` 執行無頭 Chromium 系列測試. 樣本由本機生成 (ADR-008).
- [x] Canvas 三格式, 透明轉白底, 縮小, 沒變小, 取消保留成品, 逾時, 儲存空間不足, OPFS 讀取與清除.
- [x] SW 實際收件, 拒絕簽收後重載領取, 並行領取去重, 執行鎖與中斷提示, 再重載不重複提示.

### M1-2 外場與實機

- [x] 手機單欄與桌面雙欄, 系統明暗與手動設定, 共用及逐檔動作, 大檔確認與取消提示, 四類結算, 換一種及最近成品.
- [x] 預設進入轉換器, 由設定頁或 `?m0=1` 開啟 M0. 介面可切換繁中與英文, 成品命名仍依系統語言.
- [x] 無頭 Edge 驗證 390 px 與 1280 px 流程, 語系與主題, 檔名展開, 觸控範圍, 對比, 焦點回復與減少動態效果.
- [x] 以 frontend-design 和 web-design-guidelines 檢視外場, 使用瀏覽器原生控制項與本機圖示, 保留使用者實機驗收.
- [ ] 驗證手機批次分享與個別分享, 電腦下載, 失敗診斷複製, 離線重開. LINE 先提示外開.
- [ ] Android Chrome 安裝後從相簿連續分享, 切背景及鎖定再返回. 分別核對排隊, 重啟提示與已完成檔案.
- [ ] Windows 11 Chrome 和 Edge 安裝後開檔, 驗證單檔門檻, 離線與跨視窗收件.
- [ ] 由使用者驗收畫面與互動體感, 包含系統返回, 觸控滑出, 鍵盤操作與明暗切換.
