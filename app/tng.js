// One tap for Touch 'n Go: save the QR to the phone, then open the TNG eWallet app.
// In TNG: Scan → pick the saved QR from the gallery → pay. Client only; the owner still checks the payment.
const PKG = 'my.com.tngdigital.ewallet';
const PLAY = `https://play.google.com/store/apps/details?id=${PKG}`;
const IOS = 'https://apps.apple.com/app/id1344696702';

export const tngPlatform = () => {
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
};

export async function saveTngQr(src = '/app/pay/tng.jpg') {
  try {
    const blob = await (await fetch(src)).blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ZolaiGPT-TouchNGo.jpg';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch { return false; }
}

export function tngAppUrl(p = tngPlatform()) {
  if (p === 'android') return `intent://#Intent;package=${PKG};S.browser_fallback_url=${encodeURIComponent(PLAY)};end`;
  if (p === 'ios') return IOS;
  return null;
}

/** Make the "Open Touch 'n Go" button. toast(msg) shows a short note. */
export function tngButton(toast, L = (en) => en) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn tng wide';
  b.innerHTML = `<b>${L("Open Touch 'n Go", "Touch 'n Go ဖွင့်မယ်", "Touch 'n Go hong in")}</b><small>${L('Saves the QR, then opens the app. In TNG: Scan → Gallery → pick the QR.', 'QR ကို သိမ်းပြီး app ဖွင့်ပေးမယ်။ TNG ထဲမှာ Scan → Gallery → QR ကို ရွေးပါ။', 'QR koih in app hong ding. TNG sungah: Scan → Gallery → QR teel in.')}</small>`;
  b.onclick = async () => {
    const p = tngPlatform();
    const ok = await saveTngQr();
    const url = tngAppUrl(p);
    if (!url) { toast(ok ? L('QR saved. Open Touch \'n Go on your phone and scan it.', 'QR သိမ်းပြီးပါပြီ။ ဖုန်းထဲက Touch \'n Go နဲ့ scan ဖတ်ပါ။', 'QR koih zo. Phone ah Touch \'n Go tawh scan in.') : L('Scan the QR with Touch \'n Go on your phone.', 'ဖုန်းထဲက Touch \'n Go နဲ့ QR ကို scan ဖတ်ပါ။', 'Phone ah Touch \'n Go tawh QR scan in.')); return; }
    toast(ok ? L('QR saved. Opening Touch \'n Go…', 'QR သိမ်းပြီးပါပြီ။ Touch \'n Go ဖွင့်နေပါတယ်…', 'QR koih zo. Touch \'n Go hong lai…') : L('Opening Touch \'n Go… take a screenshot of the QR first.', 'Touch \'n Go ဖွင့်နေပါတယ်… QR ကို screenshot အရင်ရိုက်ပါ။', 'Touch \'n Go hong lai…'));
    setTimeout(() => { location.href = url; }, 700);
  };
  return b;
}
