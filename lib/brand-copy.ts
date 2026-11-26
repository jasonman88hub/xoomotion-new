type BrandCopy = {
  title: string;
  empty: string;
  logo: string;
  color: string;
  upload: string;
  replace: string;
  remove: string;
  locked: string;
  preview: string;
};

const copy: Record<string, BrandCopy> = {
  en: {
    title: "Brand",
    empty: "No logo yet.",
    logo: "Upload a logo (PNG, JPG, or SVG, under 2MB)",
    color: "Brand colour",
    upload: "Upload",
    replace: "Replace",
    remove: "Remove",
    locked: "A logo on a white plate, bottom-right for the whole video, and a brand colour need the $59.90 pack.",
    preview: "In the video the logo sits bottom-right on a white plate.",
  },
  "zh-CN": {
    title: "品牌",
    empty: "还没有 Logo。",
    logo: "上传 Logo（PNG、JPG 或 SVG，小于 2MB）",
    color: "品牌色",
    upload: "上传",
    replace: "替换",
    remove: "移除",
    locked: "右下角白色底托上的 Logo，以及品牌色，需要 $59.90 额度包。",
    preview: "成片里的样子：Logo 在右下角的白色底托上。",
  },
  "zh-TW": {
    title: "品牌",
    empty: "還沒有 Logo。",
    logo: "上傳 Logo（PNG、JPG 或 SVG，小於 2MB）",
    color: "品牌色",
    upload: "上傳",
    replace: "替換",
    remove: "移除",
    locked: "右下角白色底托上的 Logo，以及品牌色，需要 $59.90 額度包。",
    preview: "成片裡的樣子：Logo 在右下角的白色底托上。",
  },
  ja: {
    title: "ブランド",
    empty: "ロゴはまだありません。",
    logo: "ロゴをアップロード（PNG、JPG、SVG、2MB未満）",
    color: "ブランドカラー",
    upload: "アップロード",
    replace: "差し替え",
    remove: "削除",
    locked: "右下の白い台に載るロゴとブランドカラーは $59.90 パックです。",
    preview: "動画ではロゴが右下の白い台に載ります。",
  },
  ko: {
    title: "브랜드",
    empty: "로고가 아직 없습니다.",
    logo: "로고 업로드 (PNG, JPG, SVG, 2MB 미만)",
    color: "브랜드 색",
    upload: "업로드",
    replace: "교체",
    remove: "제거",
    locked: "오른쪽 아래 흰 받침대 위의 로고와 브랜드 색은 $59.90 팩입니다.",
    preview: "영상에서는 로고가 오른쪽 아래 흰 받침대 위에 있습니다.",
  },
  es: {
    title: "Marca",
    empty: "Todavía no hay logo.",
    logo: "Sube un logo (PNG, JPG o SVG, menos de 2MB)",
    color: "Color de marca",
    upload: "Subir",
    replace: "Reemplazar",
    remove: "Quitar",
    locked: "El logo sobre una placa blanca, abajo a la derecha, y el color de marca son del pack de $59.90.",
    preview: "En el vídeo el logo queda abajo a la derecha, sobre una placa blanca.",
  },
  pt: {
    title: "Marca",
    empty: "Ainda não há logo.",
    logo: "Carregue um logo (PNG, JPG ou SVG, menos de 2MB)",
    color: "Cor da marca",
    upload: "Carregar",
    replace: "Substituir",
    remove: "Remover",
    locked: "O logo numa placa branca, em baixo à direita, e a cor da marca são do pacote de $59.90.",
    preview: "No vídeo o logo fica em baixo à direita, sobre uma placa branca.",
  },
  ru: {
    title: "Бренд",
    empty: "Логотипа пока нет.",
    logo: "Загрузите логотип (PNG, JPG или SVG, до 2 МБ)",
    color: "Цвет бренда",
    upload: "Загрузить",
    replace: "Заменить",
    remove: "Удалить",
    locked: "Логотип на белой плашке справа снизу и цвет бренда входят в пакет $59.90.",
    preview: "В ролике логотип стоит справа снизу на белой плашке.",
  },
  sv: {
    title: "Varumärke",
    empty: "Ingen logotyp ännu.",
    logo: "Ladda upp en logotyp (PNG, JPG eller SVG, under 2 MB)",
    color: "Varumärkesfärg",
    upload: "Ladda upp",
    replace: "Byt",
    remove: "Ta bort",
    locked: "En logotyp på en vit platta nere till höger och en färg kräver paketet för $59.90.",
    preview: "I filmen sitter logotypen nere till höger på en vit platta.",
  },
  th: {
    title: "แบรนด์",
    empty: "ยังไม่มีโลโก้",
    logo: "อัปโหลดโลโก้ (PNG, JPG หรือ SVG ไม่เกิน 2MB)",
    color: "สีแบรนด์",
    upload: "อัปโหลด",
    replace: "เปลี่ยน",
    remove: "ลบ",
    locked: "โลโก้มุมขวาล่างบนแผ่นขาวและสีแบรนด์ต้องใช้แพ็ก $59.90",
    preview: "ในวิดีโอ โลโก้อยู่มุมขวาล่างบนแผ่นขาว",
  },
  vi: {
    title: "Thương hiệu",
    empty: "Chưa có logo.",
    logo: "Tải logo (PNG, JPG hoặc SVG, dưới 2MB)",
    color: "Màu thương hiệu",
    upload: "Tải lên",
    replace: "Thay",
    remove: "Xóa",
    locked: "Logo trên tấm nền trắng ở góc dưới bên phải và màu thương hiệu thuộc gói $59.90.",
    preview: "Trong video, logo nằm góc dưới bên phải trên tấm nền trắng.",
  },
  ar: {
    title: "العلامة",
    empty: "لا يوجد شعار بعد.",
    logo: "ارفع شعارًا (PNG أو JPG أو SVG، أقل من 2MB)",
    color: "لون العلامة",
    upload: "رفع",
    replace: "استبدال",
    remove: "إزالة",
    locked: "الشعار على لوحة بيضاء أسفل اليمين ولون العلامة يحتاجان باقة $59.90.",
    preview: "في الفيديو يظهر الشعار أسفل اليمين على لوحة بيضاء.",
  },
};

export function brandCopy(locale: string): BrandCopy {
  return copy[locale] ?? copy.en;
}
