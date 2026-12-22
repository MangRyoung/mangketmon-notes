/* ---------- 그림 줄이기 — 올리는 그림을 webp 로 ----------
   shrink(파일, 최대 너비, 최대 높이, 품질) : 줄여서 webp 로. gif · svg 는 그대로, webp 로 바꾼 것이 더 크면 원본
   forUpload(파일) : 저장소에 올리기 바로 앞(store.js uploadImage)의 마지막 거름 — 아직 webp 가 아닌 그림만 긴 변 2048 · 품질 .86 으로(웹툴 · 제작기 shrinkUpload 와 같은 값)
   12-22 망령 「앞으로 webp 으로 변환 시켜서 저장해두는 처리」: 스탠딩 올리기(stand_edit.js)가 이 거름 없이 PNG 원본(장당 1MB 남짓)을 올리고 있었다 — 어느 화면에서 올리든 여기를 지난다 */
'use strict';
window.NT_IMG = (() => {
  async function shrink(f, W, H, q) {
    try {
      if (!/^image\/(png|jpe?g|webp|bmp)$/i.test(f.type || '')) return f;
      const bmp = await createImageBitmap(f);
      const sc = Math.min(1, W / bmp.width, H / bmp.height);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * sc));
      cv.height = Math.max(1, Math.round(bmp.height * sc));
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const bl = await new Promise(r => cv.toBlob(r, 'image/webp', q || 0.85));
      return bl && bl.size < f.size ? bl : f;
    } catch (e) {
      return f;
    }
  }
  const forUpload = f => (/webp/i.test(f.type || '') ? Promise.resolve(f) : shrink(f, 2048, 2048, 0.86));
  return { shrink, forUpload };
})();
