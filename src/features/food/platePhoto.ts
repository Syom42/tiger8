import { MAX_PLATE_BYTES } from '../../../shared/plate';

export async function preparePlatePhoto(file: File): Promise<string> {
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error('אפשר לבחור תמונה בגודל של עד 12MB.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('יש לבחור תמונת JPG, PNG או WebP.');
  const reader = new FileReader();
  const raw = await new Promise<string>((resolve, reject) => {
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('לא ניתן לקרוא את התמונה.'));
    reader.onerror = () => reject(new Error('לא ניתן לקרוא את התמונה.'));
    reader.readAsDataURL(file);
  });
  const img = new Image();
  img.src = raw;
  try { await img.decode(); } catch { throw new Error('לא ניתן לפתוח את התמונה. נסה תמונה אחרת.'); }
  const scale = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('עיבוד תמונות לא נתמך בדפדפן הזה. אפשר להמשיך במילים.');
  // Encode pixels only: the original file name and camera/EXIF metadata are not submitted.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL('image/jpeg', 0.8);
  if (!jpeg.startsWith('data:image/jpeg;base64,') || jpeg.length > 23 + Math.ceil(MAX_PLATE_BYTES / 3) * 4)
    throw new Error('לא ניתן להכין את התמונה לשליחה. נסה תמונה קטנה יותר.');
  return jpeg;
}
