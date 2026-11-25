import type { NarrationStyle, VideoLanguage } from "@/lib/script/types";

type StyleLines = {
  intro: (title: string, description: string) => string;
  point: (heading: string) => string;
  close: (title: string) => string;
};

export type LanguageCopy = {
  caption: (heading: string) => string;
  endHeadline: string;
} & Record<NarrationStyle, StyleLines>;

function trimSentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 180) return text;
  return `${text.slice(0, 177).trim()}…`;
}

function lines(
  intro: StyleLines["intro"],
  point: StyleLines["point"],
  close: StyleLines["close"],
): StyleLines {
  return { intro, point, close };
}

export const templateCopy: Record<VideoLanguage, LanguageCopy> = {
  en: {
    caption: (heading) => heading,
    endHeadline: "See it for yourself",
    professional: lines(
      (title, description) => `Here is the brief. ${title}. ${trimSentence(description)} Here is the short version.`,
      (heading) => `${heading}. This is one of the parts worth showing.`,
      (title) => `That is ${title}. The link and the contact are on the end card.`,
    ),
    friendly: lines(
      (title, description) =>
        `Okay, here is the friendly version. ${title}. ${trimSentence(description)} Here is the short version.`,
      (heading) => `You are going to like this part. ${heading}. This is one of the parts worth showing.`,
      (title) => `That is the whole thing, and it is ready when you are. That is ${title}. The link and the contact are on the end card.`,
    ),
    storytelling: lines(
      (title, description) => `It starts here. ${title}. ${trimSentence(description)} Here is the short version.`,
      (heading) => `Then the story turns. ${heading}. This is one of the parts worth showing.`,
      (title) => `And that is how the story lands. That is ${title}. The link and the contact are on the end card.`,
    ),
  },
  "zh-CN": {
    caption: (heading) => heading,
    endHeadline: "自己打开看看",
    professional: lines(
      (title, description) => `${title}。${trimSentence(description)}下面用几句话讲清楚。`,
      (heading) => `${heading}。这一段值得停下来看。`,
      (title) => `这就是${title}。网址和联系方式在片尾。`,
    ),
    friendly: lines(
      (title, description) => `${title}。${trimSentence(description)}我们用轻松一点的说法，很快讲完。`,
      (heading) => `这部分你会喜欢。${heading}。`,
      (title) => `讲完了，随时可以看看。这就是${title}。网址和联系方式在片尾。`,
    ),
    storytelling: lines(
      (title, description) => `故事从这里开始。${title}。${trimSentence(description)}`,
      (heading) => `然后转到这里。${heading}。`,
      (title) => `故事就落到这里。这就是${title}。网址和联系方式在片尾。`,
    ),
  },
  "zh-TW": {
    caption: (heading) => heading,
    endHeadline: "自己打開看看",
    professional: lines(
      (title, description) => `${title}。${trimSentence(description)}下面用幾句話講清楚。`,
      (heading) => `${heading}。這一段值得停下來看。`,
      (title) => `這就是${title}。網址和聯絡方式在片尾。`,
    ),
    friendly: lines(
      (title, description) => `${title}。${trimSentence(description)}我們用輕鬆一點的說法，很快講完。`,
      (heading) => `這部分你會喜歡。${heading}。`,
      (title) => `講完了，隨時可以看看。這就是${title}。網址和聯絡方式在片尾。`,
    ),
    storytelling: lines(
      (title, description) => `故事從這裡開始。${title}。${trimSentence(description)}`,
      (heading) => `然後轉到這裡。${heading}。`,
      (title) => `故事就落到這裡。這就是${title}。網址和聯絡方式在片尾。`,
    ),
  },
  ja: {
    caption: (heading) => heading,
    endHeadline: "実際に見てみる",
    professional: lines(
      (title, description) => `${title}。${trimSentence(description)}短い動画で要点だけお伝えします。`,
      (heading) => `${heading}。ここは一度立ち止まって見てほしいところです。`,
      (title) => `${title}のご紹介は以上です。リンクと連絡先はエンドカードにあります。`,
    ),
    friendly: lines(
      (title, description) => `${title}。${trimSentence(description)}やさしい調子で、短くお話しします。`,
      (heading) => `ここ、気に入ると思います。${heading}。`,
      (title) => `ひととおりお伝えしました。${title}のリンクと連絡先は最後の画面です。`,
    ),
    storytelling: lines(
      (title, description) => `話はここから始まります。${title}。${trimSentence(description)}`,
      (heading) => `そして場面は移ります。${heading}。`,
      (title) => `物語はここに着地します。${title}のリンクと連絡先は最後の画面です。`,
    ),
  },
  ko: {
    caption: (heading) => heading,
    endHeadline: "직접 확인해 보세요",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} 핵심만 짧게 설명하겠습니다.`,
      (heading) => `${heading}. 여기서 한번 멈춰 볼 만한 부분입니다.`,
      (title) => `${title}에 대한 설명은 여기까지입니다. 링크와 연락처는 엔딩 카드에 있습니다.`,
    ),
    friendly: lines(
      (title, description) => `${title}. ${trimSentence(description)} 편한 말투로 짧게 들려드릴게요.`,
      (heading) => `이 부분은 마음에 드실 거예요. ${heading}.`,
      (title) => `필요한 이야기는 다 했습니다. ${title}의 링크와 연락처는 마지막 화면에 있어요.`,
    ),
    storytelling: lines(
      (title, description) => `이야기는 여기서 시작됩니다. ${title}. ${trimSentence(description)}`,
      (heading) => `그리고 장면이 넘어갑니다. ${heading}.`,
      (title) => `이야기는 여기에 닿습니다. ${title}의 링크와 연락처는 마지막 화면입니다.`,
    ),
  },
  th: {
    caption: (heading) => heading,
    endHeadline: "เปิดดูด้วยตัวเอง",
    professional: lines(
      (title, description) => `${title} ${trimSentence(description)} ขอเล่าให้สั้น ๆ ดังนี้`,
      (heading) => `${heading} จุดนี้ควรหยุดดูสักครู่`,
      (title) => `นี่คือ ${title} ลิงก์และช่องทางติดต่ออยู่ที่การ์ดท้ายวิดีโอ`,
    ),
    friendly: lines(
      (title, description) => `${title} ${trimSentence(description)} ขอเล่าแบบกันเองและสั้น ๆ`,
      (heading) => `ส่วนนี้น่าจะถูกใจ ${heading}`,
      (title) => `เล่าครบแล้ว ${title} ลิงก์และช่องทางติดต่ออยู่ท้ายคลิป`,
    ),
    storytelling: lines(
      (title, description) => `เรื่องเริ่มตรงนี้ ${title} ${trimSentence(description)}`,
      (heading) => `แล้วเรื่องก็พลิกมาที่ ${heading}`,
      (title) => `เรื่องจบลงที่นี่ ${title} ลิงก์และช่องทางติดต่ออยู่ท้ายคลิป`,
    ),
  },
  vi: {
    caption: (heading) => heading,
    endHeadline: "Xem tận mắt",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} Đây là bản ngắn.`,
      (heading) => `${heading}. Đây là phần đáng dừng lại xem.`,
      (title) => `Đó là ${title}. Liên kết và thông tin liên hệ ở thẻ cuối.`,
    ),
    friendly: lines(
      (title, description) => `${title}. ${trimSentence(description)} Nói ngắn, giọng thân mật.`,
      (heading) => `Phần này bạn sẽ thích. ${heading}.`,
      (title) => `Vậy là đủ rồi. ${title} để liên kết và liên hệ ở thẻ cuối.`,
    ),
    storytelling: lines(
      (title, description) => `Câu chuyện bắt đầu từ đây. ${title}. ${trimSentence(description)}`,
      (heading) => `Rồi mạch chuyện chuyển. ${heading}.`,
      (title) => `Và câu chuyện dừng ở đó. ${title} để liên kết và liên hệ ở thẻ cuối.`,
    ),
  },
  es: {
    caption: (heading) => heading,
    endHeadline: "Míralo tú mismo",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} Esta es la versión corta.`,
      (heading) => `${heading}. Esta parte merece una pausa.`,
      (title) => `Esto es ${title}. El enlace y el contacto están en la tarjeta final.`,
    ),
    friendly: lines(
      (title, description) => `Va, te lo cuento en corto. ${title}. ${trimSentence(description)}`,
      (heading) => `Esta parte te va a gustar. ${heading}.`,
      (title) => `Eso es todo y ya está listo. ${title}. El enlace y el contacto están en la tarjeta final.`,
    ),
    storytelling: lines(
      (title, description) => `Empieza aquí. ${title}. ${trimSentence(description)}`,
      (heading) => `Y entonces la historia gira. ${heading}.`,
      (title) => `Así aterriza la historia. ${title}. El enlace y el contacto están en la tarjeta final.`,
    ),
  },
  pt: {
    caption: (heading) => heading,
    endHeadline: "Veja com os seus olhos",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} Esta é a versão curta.`,
      (heading) => `${heading}. Esta parte merece uma pausa.`,
      (title) => `É isto, ${title}. O endereço e o contacto estão no cartão final.`,
    ),
    friendly: lines(
      (title, description) => `Vamos a isto de forma simples. ${title}. ${trimSentence(description)}`,
      (heading) => `Vai gostar desta parte. ${heading}.`,
      (title) => `Fica tudo dito. ${title}. O endereço e o contacto estão no cartão final.`,
    ),
    storytelling: lines(
      (title, description) => `A história começa aqui. ${title}. ${trimSentence(description)}`,
      (heading) => `Depois a história vira. ${heading}.`,
      (title) => `E é aqui que a história pousa. ${title}. O endereço e o contacto estão no cartão final.`,
    ),
  },
  ar: {
    caption: (heading) => heading,
    endHeadline: "شاهده بنفسك",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} هذه هي النسخة القصيرة.`,
      (heading) => `${heading}. هذا جزء يستحق التوقف عنده.`,
      (title) => `هذا هو ${title}. الرابط ووسيلة التواصل في البطاقة الختامية.`,
    ),
    friendly: lines(
      (title, description) => `خلّينا نحكيها ببساطة. ${title}. ${trimSentence(description)}`,
      (heading) => `هذا الجزء راح يعجبك. ${heading}.`,
      (title) => `خلصنا. ${title}. الرابط ووسيلة التواصل في البطاقة الأخيرة.`,
    ),
    storytelling: lines(
      (title, description) => `تبدأ الحكاية من هنا. ${title}. ${trimSentence(description)}`,
      (heading) => `ثم تنعطف الحكاية. ${heading}.`,
      (title) => `وهنا تستقر الحكاية. ${title}. الرابط ووسيلة التواصل في البطاقة الأخيرة.`,
    ),
  },
  ru: {
    caption: (heading) => heading,
    endHeadline: "Посмотрите сами",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} Вот короткая версия.`,
      (heading) => `${heading}. На этом месте стоит остановиться.`,
      (title) => `Это ${title}. Ссылка и контакт — на финальной карточке.`,
    ),
    friendly: lines(
      (title, description) => `Сейчас по-простому. ${title}. ${trimSentence(description)}`,
      (heading) => `Вот эта часть вам понравится. ${heading}.`,
      (title) => `На этом всё, можно смотреть. ${title}. Ссылка и контакт — на финальной карточке.`,
    ),
    storytelling: lines(
      (title, description) => `История начинается здесь. ${title}. ${trimSentence(description)}`,
      (heading) => `И тут история поворачивает. ${heading}.`,
      (title) => `Так история и приходит к финалу. ${title}. Ссылка и контакт — на финальной карточке.`,
    ),
  },
  sv: {
    caption: (heading) => heading,
    endHeadline: "Se själv",
    professional: lines(
      (title, description) => `${title}. ${trimSentence(description)} Här är den korta versionen.`,
      (heading) => `${heading}. Den här delen är värd att stanna vid.`,
      (title) => `Det är ${title}. Länken och kontakten finns på slutkortet.`,
    ),
    friendly: lines(
      (title, description) => `Okej, här är den lediga versionen. ${title}. ${trimSentence(description)}`,
      (heading) => `Den här delen kommer du att gilla. ${heading}.`,
      (title) => `Det var hela saken. ${title}. Länken och kontakten finns på slutkortet.`,
    ),
    storytelling: lines(
      (title, description) => `Det börjar här. ${title}. ${trimSentence(description)}`,
      (heading) => `Sedan vänder berättelsen. ${heading}.`,
      (title) => `Och så landar berättelsen. ${title}. Länken och kontakten finns på slutkortet.`,
    ),
  },
};
