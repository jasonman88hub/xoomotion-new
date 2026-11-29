import { estimateRenderMinutes } from "@/lib/long-video";

export type PublishCopy = {
  steps: [string, string, string];
  start: string;
  generate: string;
  customize: string;
  defaults: string;
  make: string;
  edit: string;
  buy: string;
  leave: string;
  eta: string;
  landscape: string;
  portrait: string;
  subtitles: string;
  another: string;
  copy: string;
  copied: string;
  wide: string;
  tall: string;
  fixed: string;
};

const en: PublishCopy = {
  steps: ["Upload", "Confirm", "Generate"],
  start: "Paste a link or upload a file",
  generate: "Generate",
  customize: "Customize",
  defaults: "Uses your pack's defaults: Professional, a voice, your language when it is included, random music, and the aspects your pack includes.",
  make: "Make it like this",
  edit: "Edit the words",
  buy: "Buy videos and come back",
  leave: "You can leave this page. We email you when the video is ready.",
  eta: "About {minutes} min left",
  landscape: "Download landscape",
  portrait: "Download portrait",
  subtitles: "Download subtitles",
  another: "Make another",
  copy: "Copy the link",
  copied: "Link copied",
  wide: "16:9",
  tall: "9:16",
  fixed: "The logo size and corner are fixed. You cannot move it.",
};

const zh: PublishCopy = {
  steps: ["上传", "确认", "生成"],
  start: "贴网址或上传文件",
  generate: "一键生成",
  customize: "自定义",
  defaults: "按你的额度包自动填好：专业风格、一种声音、额度包含的语言、随机音乐，以及额度允许的画幅。",
  make: "就这样生成",
  edit: "改一改文字",
  buy: "购买额度并回到这里",
  leave: "可以离开这个页面。做好了会发邮件给你。",
  eta: "大约还要 {minutes} 分钟",
  landscape: "下载横版",
  portrait: "下载竖版",
  subtitles: "下载字幕",
  another: "再做一条",
  copy: "复制分享链接",
  copied: "链接已复制",
  wide: "横版 16:9",
  tall: "竖版 9:16",
  fixed: "Logo 的大小和位置是固定的，不能改。",
};

const locales: Record<string, PublishCopy> = {
  en,
  "zh-CN": zh,
  "zh-TW": {
    ...zh,
    steps: ["上傳", "確認", "生成"],
    start: "貼網址或上傳檔案",
    generate: "一鍵生成",
    customize: "自訂",
    defaults: "按你的額度包自動填好：專業風格、一種聲音、額度包含的語言、隨機音樂，以及額度允許的畫幅。",
    make: "就這樣生成",
    edit: "改一改文字",
    buy: "購買額度並回到這裡",
    leave: "可以離開這個頁面。做好了會發郵件給你。",
    eta: "大約還要 {minutes} 分鐘",
    landscape: "下載橫式",
    portrait: "下載直式",
    subtitles: "下載字幕",
    another: "再做一條",
    copy: "複製分享連結",
    copied: "連結已複製",
    wide: "橫式 16:9",
    tall: "直式 9:16",
    fixed: "Logo 的大小和位置是固定的，不能改。",
  },
  ja: {
    ...en,
    steps: ["アップロード", "確認", "書き出す"],
    start: "リンクを貼るかファイルをアップロード",
    generate: "ワンクリックで作成",
    customize: "詳細設定",
    defaults: "パックの初期値を使います。プロの語り、音声、使える言語、ランダムな音楽、パックの画角です。",
    make: "この内容で作る",
    edit: "文章を直す",
    buy: "クレジットを買って戻る",
    leave: "このページを離れても大丈夫です。できたらメールします。",
    eta: "あと約 {minutes} 分",
    landscape: "横をダウンロード",
    portrait: "縦をダウンロード",
    subtitles: "字幕をダウンロード",
    another: "もう1本作る",
    copy: "リンクをコピー",
    copied: "コピーしました",
    wide: "16:9",
    tall: "9:16",
    fixed: "ロゴの大きさと位置は固定です。",
  },
  ko: {
    ...en,
    steps: ["업로드", "확인", "만들기"],
    start: "링크를 붙이거나 파일을 올리세요",
    generate: "한 번에 만들기",
    customize: "직접 설정",
    defaults: "팩의 기본값을 씁니다. 프로 말투, 목소리, 가능한 언어, 무작위 음악, 팩의 화면비.",
    make: "이대로 만들기",
    edit: "문장 고치기",
    buy: "영상을 사고 돌아오기",
    leave: "이 페이지를 떠나도 됩니다. 끝나면 이메일로 알려 드립니다.",
    eta: "약 {minutes}분 남음",
    landscape: "가로 받기",
    portrait: "세로 받기",
    subtitles: "자막 받기",
    another: "하나 더 만들기",
    copy: "링크 복사",
    copied: "복사했습니다",
    fixed: "로고 크기와 위치는 고정입니다.",
  },
  es: {
    ...en,
    steps: ["Subir", "Confirmar", "Generar"],
    start: "Pega un enlace o sube un archivo",
    generate: "Generar",
    customize: "Personalizar",
    make: "Hacerlo así",
    edit: "Editar el texto",
    buy: "Comprar y volver",
    leave: "Puedes salir. Te escribimos cuando el vídeo esté listo.",
    eta: "Quedan unos {minutes} min",
    landscape: "Descargar horizontal",
    portrait: "Descargar vertical",
    subtitles: "Descargar subtítulos",
    another: "Hacer otro",
    copy: "Copiar el enlace",
    copied: "Enlace copiado",
    fixed: "El tamaño y la esquina del logo son fijos.",
  },
  pt: {
    ...en,
    steps: ["Enviar", "Confirmar", "Gerar"],
    start: "Cole uma ligação ou envie um ficheiro",
    generate: "Gerar",
    customize: "Personalizar",
    make: "Fazer assim",
    edit: "Editar o texto",
    buy: "Comprar e voltar",
    leave: "Pode sair. Enviamos um email quando o vídeo estiver pronto.",
    eta: "Faltam cerca de {minutes} min",
    landscape: "Descarregar horizontal",
    portrait: "Descarregar vertical",
    subtitles: "Descarregar legendas",
    another: "Fazer outro",
    copy: "Copiar a ligação",
    copied: "Ligação copiada",
    fixed: "O tamanho e o canto do logo são fixos.",
  },
  ru: {
    ...en,
    steps: ["Загрузка", "Подтвердить", "Сборка"],
    start: "Вставьте ссылку или загрузите файл",
    generate: "Собрать",
    customize: "Настроить",
    make: "Сделать так",
    edit: "Изменить текст",
    buy: "Купить и вернуться",
    leave: "Можно уйти со страницы. Мы напишем, когда ролик будет готов.",
    eta: "Осталось около {minutes} мин",
    landscape: "Скачать горизонтальный",
    portrait: "Скачать вертикальный",
    subtitles: "Скачать субтитры",
    another: "Сделать ещё",
    copy: "Скопировать ссылку",
    copied: "Ссылка скопирована",
    fixed: "Размер и угол логотипа фиксированы.",
  },
  sv: {
    ...en,
    steps: ["Ladda upp", "Bekräfta", "Skapa"],
    start: "Klistra in en länk eller ladda upp en fil",
    generate: "Skapa",
    customize: "Anpassa",
    make: "Gör så här",
    edit: "Ändra texten",
    buy: "Köp och gå tillbaka",
    leave: "Du kan lämna sidan. Vi mejlar när filmen är klar.",
    eta: "Ungefär {minutes} min kvar",
    landscape: "Ladda ner liggande",
    portrait: "Ladda ner stående",
    subtitles: "Ladda ner undertexter",
    another: "Gör en till",
    copy: "Kopiera länken",
    copied: "Länken är kopierad",
    fixed: "Logotypens storlek och hörn är fasta.",
  },
  th: {
    ...en,
    steps: ["อัปโหลด", "ยืนยัน", "สร้าง"],
    start: "วางลิงก์หรืออัปโหลดไฟล์",
    generate: "สร้างเลย",
    customize: "กำหนดเอง",
    make: "ทำแบบนี้",
    edit: "แก้ข้อความ",
    buy: "ซื้อแล้วกลับมา",
    leave: "ออกจากหน้านี้ได้ เราจะอีเมลเมื่อวิดีโอเสร็จ",
    eta: "อีกประมาณ {minutes} นาที",
    landscape: "ดาวน์โหลดแนวนอน",
    portrait: "ดาวน์โหลดแนวตั้ง",
    subtitles: "ดาวน์โหลดคำบรรยาย",
    another: "ทำอีกอัน",
    copy: "คัดลอกลิงก์",
    copied: "คัดลอกแล้ว",
    fixed: "ขนาดและมุมของโลโก้คงที่",
  },
  vi: {
    ...en,
    steps: ["Tải lên", "Xác nhận", "Tạo"],
    start: "Dán liên kết hoặc tải tệp",
    generate: "Tạo ngay",
    customize: "Tùy chỉnh",
    make: "Làm như thế này",
    edit: "Sửa chữ",
    buy: "Mua và quay lại",
    leave: "Bạn có thể rời trang. Chúng tôi gửi email khi video xong.",
    eta: "Còn khoảng {minutes} phút",
    landscape: "Tải khung ngang",
    portrait: "Tải khung dọc",
    subtitles: "Tải phụ đề",
    another: "Làm thêm một video",
    copy: "Sao chép liên kết",
    copied: "Đã sao chép",
    fixed: "Kích thước và góc logo là cố định.",
  },
  ar: {
    ...en,
    steps: ["رفع", "تأكيد", "إنشاء"],
    start: "ألصق رابطًا أو ارفع ملفًا",
    generate: "إنشاء",
    customize: "تخصيص",
    make: "اصنعه هكذا",
    edit: "عدّل الكلام",
    buy: "اشترِ وعد",
    leave: "يمكنك مغادرة الصفحة. نرسل بريدًا عندما يجهز الفيديو.",
    eta: "يتبقى حوالي {minutes} د",
    landscape: "تنزيل الأفقي",
    portrait: "تنزيل العمودي",
    subtitles: "تنزيل الترجمة",
    another: "اصنع آخر",
    copy: "انسخ الرابط",
    copied: "تم نسخ الرابط",
    fixed: "حجم الشعار وزاويته ثابتان.",
  },
};

export function publishCopy(locale: string) {
  return locales[locale] ?? en;
}

export function renderEtaMinutes(progress: number, targetSeconds?: number | null) {
  const total = targetSeconds && targetSeconds > 120 ? Math.max(3, estimateRenderMinutes(targetSeconds)) : 3;
  const remaining = (total * (100 - Math.min(Math.max(progress, 0), 95))) / 100;
  return Math.max(1, Math.ceil(remaining));
}

export type ConfirmCopy = {
  music: string;
  voice: string;
  captions: string;
  preview: string;
  stop: string;
  generate: string;
  narration: string;
  seconds: string;
};

const confirmLocales: Record<string, ConfirmCopy> = {
  en: {
    music: "Background music",
    voice: "Voice",
    captions: "On-screen text",
    preview: "Preview",
    stop: "Stop",
    generate: "Generate the video",
    narration: "Narration",
    seconds: "About {seconds}s",
  },
  "zh-CN": {
    music: "背景音乐",
    voice: "人声",
    captions: "字幕文字",
    preview: "试听",
    stop: "停止",
    generate: "生成视频",
    narration: "旁白",
    seconds: "大约 {seconds} 秒",
  },
  "zh-TW": {
    music: "背景音樂",
    voice: "人聲",
    captions: "字幕文字",
    preview: "試聽",
    stop: "停止",
    generate: "生成影片",
    narration: "旁白",
    seconds: "大約 {seconds} 秒",
  },
  ja: {
    music: "BGM",
    voice: "声",
    captions: "画面の文字",
    preview: "試聴",
    stop: "停止",
    generate: "動画を作る",
    narration: "ナレーション",
    seconds: "約 {seconds} 秒",
  },
  ko: {
    music: "배경 음악",
    voice: "목소리",
    captions: "화면 글자",
    preview: "미리 듣기",
    stop: "정지",
    generate: "영상 만들기",
    narration: "내레이션",
    seconds: "약 {seconds}초",
  },
  es: {
    music: "Música",
    voice: "Voz",
    captions: "Texto en pantalla",
    preview: "Escuchar",
    stop: "Parar",
    generate: "Generar el vídeo",
    narration: "Narración",
    seconds: "Unos {seconds} s",
  },
  pt: {
    music: "Música",
    voice: "Voz",
    captions: "Texto no ecrã",
    preview: "Ouvir",
    stop: "Parar",
    generate: "Gerar o vídeo",
    narration: "Narração",
    seconds: "Cerca de {seconds} s",
  },
  ru: {
    music: "Музыка",
    voice: "Голос",
    captions: "Текст на экране",
    preview: "Прослушать",
    stop: "Стоп",
    generate: "Собрать видео",
    narration: "Закадр",
    seconds: "Около {seconds} с",
  },
  sv: {
    music: "Musik",
    voice: "Röst",
    captions: "Text i bild",
    preview: "Lyssna",
    stop: "Stopp",
    generate: "Skapa filmen",
    narration: "Berättelse",
    seconds: "Ungefär {seconds} s",
  },
  th: {
    music: "เพลง",
    voice: "เสียง",
    captions: "ตัวอักษรบนจอ",
    preview: "ฟัง",
    stop: "หยุด",
    generate: "สร้างวิดีโอ",
    narration: "คำบรรยาย",
    seconds: "ประมาณ {seconds} วินาที",
  },
  vi: {
    music: "Nhạc",
    voice: "Giọng",
    captions: "Chữ trên hình",
    preview: "Nghe",
    stop: "Dừng",
    generate: "Tạo video",
    narration: "Lời dẫn",
    seconds: "Khoảng {seconds} giây",
  },
  ar: {
    music: "موسيقى",
    voice: "صوت",
    captions: "نص على الشاشة",
    preview: "استماع",
    stop: "إيقاف",
    generate: "إنشاء الفيديو",
    narration: "التعليق",
    seconds: "حوالي {seconds} ث",
  },
};

export function confirmCopy(locale: string) {
  return confirmLocales[locale] ?? confirmLocales.en;
}

export function safeJobReturn(locale: string, value: string | null | undefined) {
  if (!value || !value.startsWith(`/${locale}/dashboard/jobs/`)) return null;
  if (value.includes("..") || value.includes("?") || value.includes("#")) return null;
  return value;
}
