import { Notice } from './kit';

const installed = matchMedia('(display-mode: standalone)').matches;
const iphone = /iPhone|iPad/.test(navigator.userAgent);

/**
 * Where the records are. Safari keeps those of the home screen app apart from those of the page, and clears a page's
 * after a week without a visit; so on the iPhone the app is put on the home screen first.
 */
export function WebNote() {
  return (
    <Notice tone="bilgi">
      {installed
        ? 'Bu bir deneme sürümü. Kayıtların bu simgenin içinde durur. Simgeyi silersen onlar da gider, arada bir yedek al.'
        : iphone
          ? 'Bu bir deneme sürümü. Yazmaya başlamadan önce ana ekranına ekle: Safari’de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun ve uygulamayı oradan aç. Burada yazdıkların oraya geçmez.'
          : 'Bu bir deneme sürümü. Kayıtların bu tarayıcıda durur. Tarayıcının verilerini silersen onlar da gider, arada bir yedek al.'}
    </Notice>
  );
}
