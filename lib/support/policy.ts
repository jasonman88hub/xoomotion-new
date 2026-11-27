import type { Locale } from "@/lib/locales";

export type PolicyKey = "narration" | "credits" | "regen" | "refunds" | "files" | "music" | "duration";

type Block = { title: string; body: string };

const en = {
  narration: {
    title: "Narration on the confirm step",
    body: "On the confirm step, the narration is shown as text. There is no field to rewrite the words. The $9.90 pack uses the Professional narration style. The $24.90 and $59.90 packs also include Friendly and Storytelling. You also choose the music, the voice, and whether on-screen captions are burned in. An SRT file is included either way.",
  },
  credits: {
    title: "Credits and drafts",
    body: "A new account starts with 0 credits. Creating an account does not add a credit. Drafting a script does not use a credit. A credit is used when you start the video. One credit makes one video. Before you have paid, you can draft 5 times in any 24 hours. After you have credits or a paid order, you can draft 30 times in any 24 hours. Buying credits and starting a video need a confirmed email address. You can draft before the email is confirmed.",
  },
  regen: {
    title: "One free re-generate",
    body: "The $24.90 and $59.90 packs include one free re-generate for a video, after it finishes or if it fails. You can use it once, and only if that video used a $24.90 or $59.90 credit. The script is not rewritten. The music, voice, and captions stay as you chose them. A finished $9.90 video does not get a free re-generate. Making a $9.90 video again spends one credit.",
  },
  refunds: {
    title: "Refunds",
    body: "Refund requests are handled case by case. Please leave a message at https://xoomotion.com/en/contact. A failed payment adds no credits. A failed render returns the credit.",
  },
  files: {
    title: "Uploads and website addresses",
    body: "A website must be a public URL. You can upload a PowerPoint (.pptx) of up to 50 slides and 50 MB, a PDF of up to 20 pages and 20 MB, or a Word file (.docx) of up to 20 pages and 20 MB. Older .ppt and .doc files are not accepted. A private or login-only page shows an error and uses no credit. If the source has too little text, the draft stops and no credit is used.",
  },
  music: {
    title: "Music and voices",
    body: "Music does not cost an extra credit. Narration only is allowed. $9.90 includes Arpent by Kevin MacLeod and Chronos by Alexander Nakarada. $24.90 adds City Sunshine by Kevin MacLeod and Advertime by Rafael Krux. $59.90 adds Inspiration by Rafael Krux and Tech Talk by Kevin MacLeod. These six beds are CC0 1.0 tracks from the FreePD collection. The project notes say no attribution is required. $9.90 voices are female or male, and the style is Professional. $24.90 and $59.90 add Friendly and Storytelling, and the voices young woman, young man, deep male, and mature female, with a short sample before rendering.",
  },
  duration: {
    title: "Video length",
    body: "A $9.90 or $24.90 video is 60 to 70 seconds, including the end card. A script over 70 seconds needs a $59.90 credit. A $59.90 video is 90 to 120 seconds, including the end card. A script over 120 seconds is too long to make. The pricing page uses the same 60–70 and 90–120 ranges.",
  },
} satisfies Record<PolicyKey, Block>;

const zhCN: Record<PolicyKey, Block> = {
  narration: {
    title: "确认步骤上的旁白",
    body: "在确认步骤，旁白以文本显示。没有可以改写词句的输入框。9.90 美元套餐的旁白风格是专业。24.90 美元和 59.90 美元套餐还可以选择亲和和讲故事。你还可以选择音乐、声音，以及是否把字幕烧进画面。无论是否烧录，都会附上 SRT 文件。",
  },
  credits: {
    title: "额度和草稿",
    body: "新账户一开始额度是 0。注册不会加上额度。起草脚本不使用额度。开始做视频时才使用一条额度。一条额度做一条视频。还没付款时，任意 24 小时内最多起草 5 次。已有额度或已有已付款订单后，任意 24 小时内最多 30 次。购买额度和开始做视频需要已确认的邮箱。确认之前仍可以起草。",
  },
  regen: {
    title: "一次免费重做",
    body: "$24.90 和 $59.90 的额度包含一次免费重做。视频完成后，或这次没做成时，可以用这一次。只能用一次，而且这次用的必须是 $24.90 或 $59.90 额度。脚本不会重写。音乐、声音和字幕保持你已经选好的内容。已完成的 $9.90 视频没有免费重做。再次做 $9.90 视频会再使用一条额度。",
  },
  refunds: {
    title: "退款",
    body: "退款请求按个案处理。请在 https://xoomotion.com/zh-CN/contact 留言。支付失败不会增加额度。渲染失败会退回该额度。",
  },
  files: {
    title: "上传和网址",
    body: "网站必须是公开网址。可以上传最多 50 页幻灯片、50 MB 的 PowerPoint（.pptx），最多 20 页、20 MB 的 PDF，或最多 20 页、20 MB 的 Word（.docx）。不接受旧版 .ppt 和 .doc。不公开或需要登录的页面会显示错误，并且不使用额度。如果来源里的文字太少，草稿会停止，并且不使用额度。",
  },
  music: {
    title: "音乐和声音",
    body: "音乐不另扣额度。可以只要旁白。$9.90 包含 Kevin MacLeod 的 Arpent 和 Alexander Nakarada 的 Chronos。$24.90 再加 Kevin MacLeod 的 City Sunshine 和 Rafael Krux 的 Advertime。$59.90 再加 Rafael Krux 的 Inspiration 和 Kevin MacLeod 的 Tech Talk。这六首是 FreePD 收藏中的 CC0 1.0 曲目。项目说明写明不需要署名。$9.90 的声音是女声或男声，风格只有 Professional。$24.90 和 $59.90 再加 Friendly 和 Storytelling，以及青年女声、青年男声、低沉男声和成熟女声，渲染前可以听短样本。",
  },
  duration: {
    title: "视频时长",
    body: "视频时长：$9.90 和 $24.90 的视频是 60 到 70 秒，含片尾。超过 70 秒需要 $59.90 额度。$59.90 的视频是 90 到 120 秒，含片尾。超过 120 秒就太长，做不了。价格页使用同样的 60–70 秒和 90–120 秒。",
  },
};

const zhTW: Record<PolicyKey, Block> = {
  narration: {
    title: "確認步驟上的旁白",
    body: "在確認步驟，旁白以文字顯示。沒有可以改寫詞句的輸入框。9.90 美元方案的旁白風格是專業。24.90 美元和 59.90 美元方案還可以選擇親和和講故事。你也可以選擇音樂、聲音，以及是否把字幕燒進畫面。無論是否燒錄，都會附上 SRT 檔。",
  },
  credits: {
    title: "額度與草稿",
    body: "新帳戶一開始額度是 0。註冊不會加上額度。起草腳本不使用額度。開始做影片時才使用一條額度。一條額度做一條影片。還沒付款時，任意 24 小時內最多起草 5 次。已有額度或已有已付款訂單後，任意 24 小時內最多 30 次。購買額度和開始做影片需要已確認的電子郵件。確認之前仍可以起草。",
  },
  regen: {
    title: "一次免費重做",
    body: "$24.90 和 $59.90 的額度包含一次免費重做。影片完成後，或這次沒做成時，可以用這一次。只能用一次，而且這次用的必須是 $24.90 或 $59.90 額度。腳本不會重寫。音樂、聲音和字幕保持你已經選好的內容。已完成的 $9.90 影片沒有免費重做。再次做 $9.90 影片會再使用一條額度。",
  },
  refunds: {
    title: "退款",
    body: "退款請求按個案處理。請在 https://xoomotion.com/zh-TW/contact 留言。付款失敗不會增加額度。渲染失敗會退回該額度。",
  },
  files: {
    title: "上傳和網址",
    body: "網站必須是公開網址。可以上傳最多 50 張投影片、50 MB 的 PowerPoint（.pptx），最多 20 頁、20 MB 的 PDF，或最多 20 頁、20 MB 的 Word（.docx）。不接受舊版 .ppt 和 .doc。不公開或需要登入的頁面會顯示錯誤，並且不使用額度。如果來源裡的文字太少，草稿會停止，並且不使用額度。",
  },
  music: {
    title: "音樂和聲音",
    body: "音樂不另扣額度。可以只要旁白。$9.90 包含 Kevin MacLeod 的 Arpent 和 Alexander Nakarada 的 Chronos。$24.90 再加 Kevin MacLeod 的 City Sunshine 和 Rafael Krux 的 Advertime。$59.90 再加 Rafael Krux 的 Inspiration 和 Kevin MacLeod 的 Tech Talk。這六首是 FreePD 收藏中的 CC0 1.0 曲目。專案說明寫明不需要署名。$9.90 的聲音是女聲或男聲，風格只有 Professional。$24.90 和 $59.90 再加 Friendly 和 Storytelling，以及青年女聲、青年男聲、低沉男聲和成熟女聲，渲染前可以聽短樣本。",
  },
  duration: {
    title: "影片時長",
    body: "影片時長：$9.90 和 $24.90 的影片是 60 到 70 秒，含片尾。超過 70 秒需要 $59.90 額度。$59.90 的影片是 90 到 120 秒，含片尾。超過 120 秒就太長，做不了。價格頁使用同樣的 60–70 秒和 90–120 秒。",
  },
};

const ja: Record<PolicyKey, Block> = {
  narration: {
    title: "確認画面のナレーション",
    body: "確認画面ではナレーションが文章として表示されます。語句を書き換える入力欄はありません。9.90 米ドルのパックの語り口はプロフェッショナルです。24.90 米ドルと 59.90 米ドルのパックはフレンドリーとストーリーも選べます。音楽、声、画面上の字幕を焼き込むかも選べます。焼き込まなくても SRT ファイルは付きます。",
  },
  credits: {
    title: "クレジットと下書き",
    body: "新しいアカウントのクレジットは 0 です。登録してもクレジットは追加されません。台本の下書きはクレジットを使いません。動画を始めるときに 1 クレジットを使います。1 クレジットで 1 本の動画です。支払い前は、どの 24 時間でも下書き 5 件までです。クレジットがあるか、支払い済みの注文があると、24 時間ごとに 30 件までです。クレジットの購入と動画の開始には確認済みのメールが必要です。確認前でも下書きはできます。",
  },
  regen: {
    title: "無料の作り直し 1 回",
    body: "$24.90 と $59.90 のパックには、1 本につき無料の作り直しが 1 回あります。動画が完成したあと、または失敗したときに使えます。使えるのは 1 回だけで、その動画に使ったクレジットが $24.90 または $59.90 のときだけです。台本は書き直されません。音楽、声、字幕は選んだままです。完成した $9.90 の動画に無料作り直しはありません。もう一度作ると 1 クレジットを使います。",
  },
  refunds: {
    title: "返金",
    body: "返金のご依頼はケースごとに対応します。https://xoomotion.com/ja/contact にメッセージを残してください。支払いが失敗してもクレジットは増えません。レンダーが失敗するとそのクレジットは戻ります。",
  },
  files: {
    title: "アップロードと URL",
    body: "ウェブサイトは公開された URL である必要があります。アップロードできるのは、50 枚・50 MB までの PowerPoint（.pptx）、20 ページ・20 MB までの PDF、20 ページ・20 MB までの Word（.docx）です。古い .ppt と .doc は使えません。非公開またはログインが必要なページはエラーになり、クレジットは使いません。文章が少なすぎる場合、下書きは止まり、クレジットは使いません。",
  },
  music: {
    title: "音楽と声",
    body: "音楽に追加のクレジットはかかりません。ナレーションのみも選べます。$9.90 は Kevin MacLeod の Arpent と Alexander Nakarada の Chronos です。$24.90 は Kevin MacLeod の City Sunshine と Rafael Krux の Advertime を加えます。$59.90 は Rafael Krux の Inspiration と Kevin MacLeod の Tech Talk を加えます。この 6 曲は FreePD の CC0 1.0 です。プロジェクトの注記では帰属表示は不要とされています。$9.90 の声は女性または男性で、スタイルは Professional のみです。$24.90 と $59.90 は Friendly と Storytelling、および若い女性、若い男性、低い男性、成熟した女性の声を加え、レンダー前に短いサンプルを聞けます。",
  },
  duration: {
    title: "動画の長さ",
    body: "$9.90 または $24.90 の動画は、エンドカードを含めて 60 から 70 秒です。70 秒を超える台本には $59.90 のクレジットが必要です。$59.90 の動画は、エンドカードを含めて 90 から 120 秒です。120 秒を超える台本は長すぎて作れません。料金ページも同じ 60〜70 秒と 90〜120 秒です。",
  },
};

const ko: Record<PolicyKey, Block> = {
  narration: {
    title: "확인 단계의 내레이션",
    body: "확인 단계에서 내레이션은 글로 보입니다. 문장을 고치는 입력칸은 없습니다. 9.90달러 팩의 내레이션 스타일은 프로페셔널입니다. 24.90달러와 59.90달러 팩은 친근함과 스토리도 고를 수 있습니다. 음악, 목소리, 화면 자막을 구울지도 고릅니다. 굽지 않아도 SRT 파일은 포함됩니다.",
  },
  credits: {
    title: "크레딧과 초안",
    body: "새 계정의 크레딧은 0입니다. 가입해도 크레딧이 더해지지 않습니다. 대본 초안은 크레딧을 쓰지 않습니다. 영상을 시작할 때 크레딧 1개가 쓰입니다. 크레딧 1개로 영상 1개입니다. 결제 전에는 아무 24시간 동안 초안 5개까지입니다. 크레딧이 있거나 결제된 주문이 있으면 24시간마다 30개까지입니다. 크레딧 구매와 영상 시작에는 확인된 이메일이 필요합니다. 확인 전에도 초안은 만들 수 있습니다.",
  },
  regen: {
    title: "무료 다시 만들기 한 번",
    body: "$24.90과 $59.90 팩에는 영상당 무료 다시 만들기가 한 번 있습니다. 영상이 끝난 뒤나 실패했을 때 쓸 수 있습니다. 한 번만 쓸 수 있고, 그때 쓴 크레딧이 $24.90 또는 $59.90일 때만입니다. 대본은 다시 쓰지 않습니다. 음악, 목소리, 자막은 이미 고른 그대로입니다. 끝난 $9.90 영상에는 무료 다시 만들기가 없습니다. 다시 만들면 크레딧 1개를 씁니다.",
  },
  refunds: {
    title: "환불",
    body: "환불 요청은 건별로 처리합니다. https://xoomotion.com/ko/contact 에 메시지를 남겨 주세요. 결제가 실패하면 크레딧은 늘지 않습니다. 렌더가 실패하면 그 크레딧이 돌아옵니다.",
  },
  files: {
    title: "업로드와 주소",
    body: "웹사이트는 공개 주소여야 합니다. PowerPoint(.pptx)는 슬라이드 50장·50 MB까지, PDF는 20페이지·20 MB까지, Word(.docx)는 20페이지·20 MB까지 올릴 수 있습니다. 예전 .ppt와 .doc은 받을 수 없습니다. 비공개이거나 로그인이 필요한 페이지는 오류가 나고 크레딧을 쓰지 않습니다. 글이 너무 적으면 초안이 멈추고 크레딧을 쓰지 않습니다.",
  },
  music: {
    title: "음악과 목소리",
    body: "음악은 크레딧을 더 쓰지 않습니다. 내레이션만 선택할 수 있습니다. $9.90에는 Kevin MacLeod의 Arpent와 Alexander Nakarada의 Chronos가 있습니다. $24.90은 Kevin MacLeod의 City Sunshine과 Rafael Krux의 Advertime을 더합니다. $59.90은 Rafael Krux의 Inspiration과 Kevin MacLeod의 Tech Talk를 더합니다. 이 여섯 곡은 FreePD의 CC0 1.0입니다. 프로젝트 메모는 출처 표기가 필요 없다고 적습니다. $9.90 목소리는 여성 또는 남성이고 스타일은 Professional뿐입니다. $24.90과 $59.90은 Friendly와 Storytelling, 그리고 젊은 여성, 젊은 남성, 낮은 남성, 성숙한 여성 목소리를 더하고, 렌더 전에 짧은 샘플을 들을 수 있습니다.",
  },
  duration: {
    title: "영상 길이",
    body: "$9.90 또는 $24.90 영상은 엔드 카드를 포함해 60초에서 70초입니다. 70초를 넘으면 $59.90 크레딧이 필요합니다. $59.90 영상은 엔드 카드를 포함해 90초에서 120초입니다. 120초를 넘는 대본은 너무 길어 만들 수 없습니다. 가격 페이지도 같은 60–70초와 90–120초입니다.",
  },
};

const es: Record<PolicyKey, Block> = {
  narration: {
    title: "La narración en el paso de confirmación",
    body: "En el paso de confirmación, la narración se muestra como texto. No hay un campo para reescribir las palabras. El pack de 9,90 USD usa el estilo Profesional. Los packs de 24,90 y 59,90 USD también incluyen Cercana y Narrativa. También eliges la música, la voz y si los subtítulos se graban en pantalla. El archivo SRT se incluye de cualquier modo.",
  },
  credits: {
    title: "Créditos y borradores",
    body: "Una cuenta nueva empieza con 0 créditos. Crear una cuenta no añade un crédito. Redactar un guion no usa un crédito. Un crédito se usa cuando empiezas el vídeo. Un crédito hace un vídeo. Antes de pagar, puedes hacer 5 borradores en cualquier periodo de 24 horas. Cuando tienes créditos o un pedido pagado, el límite es de 30 borradores en 24 horas. Comprar créditos y empezar un vídeo exigen un correo confirmado. Puedes redactar antes de esa confirmación.",
  },
  regen: {
    title: "Una regeneración gratis",
    body: "Los paquetes de $24.90 y $59.90 incluyen una regeneración gratis por vídeo, cuando termina o si falla. Puedes usarla una vez, y solo si ese vídeo usó un crédito de $24.90 o $59.90. El guion no se reescribe. La música, la voz y los subtítulos se quedan como ya los elegiste. Un vídeo de $9.90 terminado no tiene regeneración gratis. Hacer de nuevo un vídeo de $9.90 gasta un crédito.",
  },
  refunds: {
    title: "Reembolsos",
    body: "Las solicitudes de reembolso se tratan caso por caso. Deja un mensaje en https://xoomotion.com/es/contact. Un pago fallido no añade créditos. Un render fallido devuelve el crédito.",
  },
  files: {
    title: "Subidas y direcciones web",
    body: "El sitio web debe ser una URL pública. Puedes subir un PowerPoint (.pptx) de hasta 50 diapositivas y 50 MB, un PDF de hasta 20 páginas y 20 MB, o un Word (.docx) de hasta 20 páginas y 20 MB. Los archivos .ppt y .doc antiguos no se aceptan. Una página privada o que pide inicio de sesión muestra un error y no usa un crédito. Si el origen tiene muy poco texto, el borrador se detiene y no se usa un crédito.",
  },
  music: {
    title: "Música y voces",
    body: "La música no cuesta un crédito extra. Se puede dejar solo la narración. $9.90 incluye Arpent de Kevin MacLeod y Chronos de Alexander Nakarada. $24.90 añade City Sunshine de Kevin MacLeod y Advertime de Rafael Krux. $59.90 añade Inspiration de Rafael Krux y Tech Talk de Kevin MacLeod. Estas seis piezas son pistas CC0 1.0 de la colección FreePD. Las notas del proyecto dicen que no hace falta atribución. Las voces de $9.90 son femenina o masculina, y el estilo es solo Professional. $24.90 y $59.90 añaden Friendly y Storytelling, y las voces joven mujer, joven hombre, hombre grave y mujer madura, con una muestra corta antes del render.",
  },
  duration: {
    title: "Duración del vídeo",
    body: "Un vídeo de $9.90 o $24.90 dura de 60 a 70 segundos, tarjeta final incluida. Un guion de más de 70 segundos necesita un crédito de $59.90. Un vídeo de $59.90 dura de 90 a 120 segundos, tarjeta final incluida. Un guion de más de 120 segundos es demasiado largo. La página de precios usa los mismos rangos de 60 a 70 y de 90 a 120 segundos.",
  },
};

const pt: Record<PolicyKey, Block> = {
  narration: {
    title: "A narração no passo de confirmação",
    body: "No passo de confirmação, a narração aparece como texto. Não há um campo para reescrever as palavras. O pacote de US$ 9,90 usa o estilo Profissional. Os pacotes de US$ 24,90 e US$ 59,90 também incluem Próxima e Narrativa. Também escolhes a música, a voz e se as legendas ficam gravadas no ecrã. O ficheiro SRT é incluído de qualquer forma.",
  },
  credits: {
    title: "Créditos e rascunhos",
    body: "Uma conta nova começa com 0 créditos. Criar uma conta não acrescenta um crédito. Redigir um guião não usa um crédito. Um crédito é usado quando começa o vídeo. Um crédito faz um vídeo. Antes de pagar, pode fazer 5 rascunhos em qualquer período de 24 horas. Depois de ter créditos ou uma encomenda paga, o limite é de 30 rascunhos em 24 horas. Comprar créditos e começar um vídeo exigem um email confirmado. Pode redigir antes dessa confirmação.",
  },
  regen: {
    title: "Uma recriação grátis",
    body: "Os pacotes de $24.90 e $59.90 incluem uma recriação grátis por vídeo, quando termina ou se falhar. Pode usá-la uma vez, e só se esse vídeo usou um crédito de $24.90 ou $59.90. O guião não é reescrito. A música, a voz e as legendas ficam como já escolheu. Um vídeo de $9.90 concluído não tem recriação grátis. Fazer de novo um vídeo de $9.90 gasta um crédito.",
  },
  refunds: {
    title: "Reembolsos",
    body: "Os pedidos de reembolso são tratados caso a caso. Deixe uma mensagem em https://xoomotion.com/pt/contact. Um pagamento falhado não adiciona créditos. Um render falhado devolve o crédito.",
  },
  files: {
    title: "Carregamentos e endereços",
    body: "O site tem de ser um URL público. Pode enviar um PowerPoint (.pptx) até 50 diapositivos e 50 MB, um PDF até 20 páginas e 20 MB, ou um Word (.docx) até 20 páginas e 20 MB. Ficheiros .ppt e .doc antigos não são aceites. Uma página privada ou que pede início de sessão mostra um erro e não usa um crédito. Se a origem tiver pouco texto, o rascunho pára e não é usado um crédito.",
  },
  music: {
    title: "Música e vozes",
    body: "A música não custa um crédito extra. Só narração é permitido. $9.90 inclui Arpent de Kevin MacLeod e Chronos de Alexander Nakarada. $24.90 acrescenta City Sunshine de Kevin MacLeod e Advertime de Rafael Krux. $59.90 acrescenta Inspiration de Rafael Krux e Tech Talk de Kevin MacLeod. Estas seis faixas são CC0 1.0 da coleção FreePD. As notas do projeto dizem que não é precisa atribuição. As vozes de $9.90 são feminina ou masculina, e o estilo é só Professional. $24.90 e $59.90 acrescentam Friendly e Storytelling, e as vozes jovem mulher, jovem homem, homem grave e mulher madura, com uma amostra curta antes do render.",
  },
  duration: {
    title: "Duração do vídeo",
    body: "Um vídeo de $9.90 ou $24.90 dura de 60 a 70 segundos, cartão final incluído. Um guião acima de 70 segundos precisa de um crédito de $59.90. Um vídeo de $59.90 dura de 90 a 120 segundos, cartão final incluído. Um guião acima de 120 segundos é longo demais. A página de preços usa os mesmos intervalos de 60 a 70 e de 90 a 120 segundos.",
  },
};

const th: Record<PolicyKey, Block> = {
  narration: {
    title: "คำบรรยายในขั้นยืนยัน",
    body: "ในขั้นยืนยัน คำบรรยายแสดงเป็นข้อความ ไม่มีช่องให้แก้คำ แพ็ก 9.90 ดอลลาร์ใช้สไตล์มืออาชีพ แพ็ก 24.90 และ 59.90 ดอลลาร์เลือกเป็นกันเองและเล่าเรื่องได้ด้วย คุณยังเลือกเพลง เสียง และจะเผาคำบรรยายบนภาพหรือไม่ ไฟล์ SRT รวมอยู่ไม่ว่าจะเผาหรือไม่",
  },
  credits: {
    title: "เครดิตและฉบับร่าง",
    body: "บัญชีใหม่เริ่มด้วยเครดิต 0 การสร้างบัญชีไม่ได้เพิ่มเครดิต การร่างสคริปต์ไม่ใช้เครดิต เครดิตถูกใช้เมื่อเริ่มทำวิดีโอ หนึ่งเครดิตทำหนึ่งวิดีโอ ก่อนชำระเงิน ร่างได้ 5 ครั้งในทุก 24 ชั่วโมง หลังมีเครดิตหรือมีคำสั่งซื้อที่ชำระแล้ว ร่างได้ 30 ครั้งในทุก 24 ชั่วโมง การซื้อเครดิตและการเริ่มทำวิดีโอต้องใช้อีเมลที่ยืนยันแล้ว ร่างได้ก่อนการยืนยันนั้น",
  },
  regen: {
    title: "สร้างใหม่ฟรีหนึ่งครั้ง",
    body: "แพ็ก $24.90 และ $59.90 รวมการสร้างใหม่ฟรีหนึ่งครั้งต่อวิดีโอ หลังทำเสร็จหรือถ้าทำไม่สำเร็จ ใช้ได้ครั้งเดียว และต้องเป็นเครดิต $24.90 หรือ $59.90 สคริปต์ไม่ถูกเขียนใหม่ เพลง เสียง และคำบรรยายคงเป็นค่าที่คุณเลือกไว้แล้ว วิดีโอ $9.90 ที่เสร็จแล้วไม่มีการสร้างใหม่ฟรี การทำวิดีโอ $9.90 อีกครั้งใช้หนึ่งเครดิต",
  },
  refunds: {
    title: "การคืนเงิน",
    body: "คำขอคืนเงินพิจารณาเป็นรายกรณี โปรดฝากข้อความที่ https://xoomotion.com/th/contact การชำระที่ล้มเหลวไม่เพิ่มเครดิต การเรนเดอร์ที่ล้มเหลวคืนเครดิตนั้น",
  },
  files: {
    title: "การอัปโหลดและที่อยู่เว็บ",
    body: "เว็บไซต์ต้องเป็นที่อยู่สาธารณะ อัปโหลดได้คือ PowerPoint (.pptx) ไม่เกิน 50 สไลด์และ 50 MB, PDF ไม่เกิน 20 หน้าและ 20 MB หรือ Word (.docx) ไม่เกิน 20 หน้าและ 20 MB ไม่รับไฟล์ .ppt และ .doc รุ่นเก่า หน้าเว็บส่วนตัวหรือที่ต้องเข้าสู่ระบบจะขึ้นข้อผิดพลาด และไม่ใช้เครดิต ถ้าข้อความน้อยเกินไป ฉบับร่างจะหยุดและไม่ใช้เครดิต",
  },
  music: {
    title: "เพลงและเสียง",
    body: "เพลงไม่ใช้เครดิตเพิ่ม เลือกเฉพาะคำบรรยายได้ $9.90 มี Arpent ของ Kevin MacLeod และ Chronos ของ Alexander Nakarada $24.90 เพิ่ม City Sunshine ของ Kevin MacLeod และ Advertime ของ Rafael Krux $59.90 เพิ่ม Inspiration ของ Rafael Krux และ Tech Talk ของ Kevin MacLeod หกเพลงนี้เป็นแทร็ก CC0 1.0 จากชุด FreePD บันทึกของโปรเจกต์บอกว่าไม่ต้องระบุที่มา เสียงของ $9.90 เป็นหญิงหรือชาย และสไตล์คือ Professional เท่านั้น $24.90 และ $59.90 เพิ่ม Friendly และ Storytelling และเสียงหญิงสาว ชายหนุ่ม ชายเสียงต่ำ และหญิงผู้ใหญ่ พร้อมตัวอย่างสั้นก่อนเรนเดอร์",
  },
  duration: {
    title: "ความยาววิดีโอ",
    body: "วิดีโอ $9.90 หรือ $24.90 ยาว 60 ถึง 70 วินาที รวมการ์ดท้าย สคริปต์ที่เกิน 70 วินาทีต้องใช้เครดิต $59.90 วิดีโอ $59.90 ยาว 90 ถึง 120 วินาที รวมการ์ดท้าย สคริปต์ที่เกิน 120 วินาทียาวเกินไป หน้าราคาใช้ช่วงเดียวกัน คือ 60–70 วินาทีและ 90–120 วินาที",
  },
};

const vi: Record<PolicyKey, Block> = {
  narration: {
    title: "Lời thuyết minh ở bước xác nhận",
    body: "Ở bước xác nhận, lời thuyết minh hiện thành chữ. Không có ô để viết lại câu chữ. Gói 9,90 đô la dùng phong cách Chuyên nghiệp. Gói 24,90 và 59,90 đô la còn có Thân mật và Kể chuyện. Bạn cũng chọn nhạc, giọng, và có đốt phụ đề lên hình hay không. Tệp SRT vẫn được kèm theo dù có đốt hay không.",
  },
  credits: {
    title: "Tín dụng và bản nháp",
    body: "Tài khoản mới bắt đầu với 0 tín dụng. Tạo tài khoản không cộng thêm tín dụng. Soạn kịch bản không dùng tín dụng. Một tín dụng được dùng khi bạn bắt đầu video. Một tín dụng làm một video. Trước khi thanh toán, bạn soạn được 5 bản nháp trong bất kỳ 24 giờ nào. Sau khi có tín dụng hoặc một đơn đã thanh toán, giới hạn là 30 bản nháp trong 24 giờ. Mua tín dụng và bắt đầu video cần email đã xác nhận. Vẫn soạn nháp được trước khi xác nhận.",
  },
  regen: {
    title: "Một lần tạo lại miễn phí",
    body: "Gói $24.90 và $59.90 gồm một lần tạo lại miễn phí cho một video, sau khi xong hoặc nếu lần đó thất bại. Bạn dùng được một lần, và chỉ khi video đó đã dùng tín dụng $24.90 hoặc $59.90. Kịch bản không được viết lại. Nhạc, giọng và phụ đề giữ nguyên lựa chọn của bạn. Video $9.90 đã xong không có lần tạo lại miễn phí. Làm lại video $9.90 sẽ dùng một tín dụng.",
  },
  refunds: {
    title: "Hoàn tiền",
    body: "Yêu cầu hoàn tiền được xử lý theo từng trường hợp. Hãy để lại lời nhắn tại https://xoomotion.com/vi/contact. Thanh toán thất bại không cộng tín dụng. Kết xuất thất bại trả lại tín dụng đó.",
  },
  files: {
    title: "Tải lên và địa chỉ web",
    body: "Website phải là địa chỉ công khai. Bạn có thể tải lên PowerPoint (.pptx) tối đa 50 trang chiếu và 50 MB, PDF tối đa 20 trang và 20 MB, hoặc Word (.docx) tối đa 20 trang và 20 MB. Không nhận file .ppt và .doc cũ. Trang riêng hoặc trang phải đăng nhập sẽ báo lỗi và không dùng tín dụng. Nếu nguồn có quá ít chữ, bản nháp dừng và không dùng tín dụng.",
  },
  music: {
    title: "Nhạc và giọng",
    body: "Nhạc không tốn thêm tín dụng. Có thể chỉ dùng lời thuyết minh. $9.90 gồm Arpent của Kevin MacLeod và Chronos của Alexander Nakarada. $24.90 thêm City Sunshine của Kevin MacLeod và Advertime của Rafael Krux. $59.90 thêm Inspiration của Rafael Krux và Tech Talk của Kevin MacLeod. Sáu bản này là nhạc CC0 1.0 từ bộ FreePD. Ghi chú dự án nói không cần ghi công. Giọng của $9.90 là nữ hoặc nam, và phong cách chỉ là Professional. $24.90 và $59.90 thêm Friendly và Storytelling, cùng giọng nữ trẻ, nam trẻ, nam trầm và nữ trưởng thành, có mẫu ngắn trước khi kết xuất.",
  },
  duration: {
    title: "Độ dài video",
    body: "Video $9.90 hoặc $24.90 dài 60 đến 70 giây, kể cả thẻ cuối. Kịch bản quá 70 giây cần tín dụng $59.90. Video $59.90 dài 90 đến 120 giây, kể cả thẻ cuối. Kịch bản quá 120 giây là quá dài. Trang giá dùng cùng các khoảng 60–70 giây và 90–120 giây.",
  },
};

const ar: Record<PolicyKey, Block> = {
  narration: {
    title: "التعليق الصوتي في خطوة التأكيد",
    body: "في خطوة التأكيد يظهر التعليق الصوتي كنص. لا يوجد حقل لإعادة كتابة الكلمات. باقة 9.90 دولارًا تستخدم الأسلوب المهني. باقتا 24.90 و59.90 دولارًا تشملان أيضًا الودود والقصصي. تختار أيضًا الموسيقى والصوت وما إذا كانت الترجمات تُحرق على الصورة. ملف SRT مرفق في الحالتين.",
  },
  credits: {
    title: "الأرصدة والمسودات",
    body: "يبدأ الحساب الجديد برصيد 0. إنشاء الحساب لا يضيف رصيدًا. صياغة النص لا تستخدم رصيدًا. يُستخدم رصيد عندما تبدأ الفيديو. رصيد واحد يصنع فيديو واحدًا. قبل الدفع، يمكنك عمل 5 مسودات في أي 24 ساعة. بعد أن تملك أرصدة أو طلبًا مدفوعًا، الحد هو 30 مسودة في 24 ساعة. شراء الأرصدة وبدء الفيديو يتطلبان بريدًا مؤكدًا. المسودة مسموحة قبل ذلك التأكيد.",
  },
  regen: {
    title: "إعادة توليد مجانية واحدة",
    body: "باقتا 24.90 و59.90 دولارًا تشملان إعادة توليد مجانية واحدة لكل فيديو، بعد انتهائه أو إذا فشل. يمكن استخدامها مرة واحدة، وفقط إذا كان الرصيد المستخدم من باقة 24.90 أو 59.90 دولارًا. لا يُعاد كتابة النص. تبقى الموسيقى والصوت والترجمات كما اخترتها. فيديو 9.90 دولارًا المنتهي لا يحصل على إعادة مجانية. صنع فيديو 9.90 دولارًا مرة أخرى يصرف رصيدًا واحدًا.",
  },
  refunds: {
    title: "الاسترداد",
    body: "طلبات الاسترداد تُعالَج كل حالة على حدة. اترك رسالة على https://xoomotion.com/ar/contact. الدفع الفاشل لا يضيف رصيدًا. التصيير الفاشل يعيد ذلك الرصيد.",
  },
  files: {
    title: "الرفع وعناوين المواقع",
    body: "يجب أن يكون الموقع عنوانًا عامًا. يمكن رفع PowerPoint (.pptx) حتى 50 شريحة و50 ميغابايت، أو PDF حتى 20 صفحة و20 ميغابايت، أو Word (.docx) حتى 20 صفحة و20 ميغابايت. لا تُقبل ملفات .ppt و.doc القديمة. الصفحة الخاصة أو التي تطلب تسجيل الدخول تعرض خطأ ولا تستخدم رصيدًا. إذا كان النص قليلًا جدًا تتوقف المسودة ولا يُستخدم رصيد.",
  },
  music: {
    title: "الموسيقى والأصوات",
    body: "الموسيقى لا تكلف رصيدًا إضافيًا. التعليق فقط مسموح. باقة 9.90 دولارًا تشمل Arpent لـ Kevin MacLeod وChronos لـ Alexander Nakarada. باقة 24.90 دولارًا تضيف City Sunshine لـ Kevin MacLeod وAdvertime لـ Rafael Krux. باقة 59.90 دولارًا تضيف Inspiration لـ Rafael Krux وTech Talk لـ Kevin MacLeod. هذه المقطوعات الست هي مسارات CC0 1.0 من مجموعة FreePD. ملاحظات المشروع تقول إن الإسناد غير مطلوب. أصوات 9.90 دولارًا أنثوية أو ذكرية، والأسلوب Professional فقط. باقتا 24.90 و59.90 دولارًا تضيفان Friendly وStorytelling، وأصوات الشابة والشاب والذكر العميق والأنثى الناضجة، مع عينة قصيرة قبل التصيير.",
  },
  duration: {
    title: "طول الفيديو",
    body: "فيديو 9.90 أو 24.90 دولارًا مدته 60 إلى 70 ثانية بما في ذلك بطاقة النهاية. النص الأطول من 70 ثانية يحتاج رصيد 59.90 دولارًا. فيديو 59.90 دولارًا مدته 90 إلى 120 ثانية بما في ذلك بطاقة النهاية. النص الأطول من 120 ثانية أطول من اللازم. صفحة الأسعار تستخدم نفس المدى: 60–70 ثانية و90–120 ثانية.",
  },
};

const ru: Record<PolicyKey, Block> = {
  narration: {
    title: "Текст озвучки на шаге подтверждения",
    body: "На шаге подтверждения озвучка показана текстом. Поля, чтобы переписать слова, нет. Пакет за 9,90 USD использует стиль «Деловая». Пакеты за 24,90 и 59,90 USD также включают «Дружелюбная» и «История». Также выбираются музыка, голос и то, вшивать ли субтитры в кадр. Файл SRT прилагается в любом случае.",
  },
  credits: {
    title: "Кредиты и черновики",
    body: "Новый аккаунт начинается с 0 кредитов. Создание аккаунта не добавляет кредит. Черновик сценария кредит не тратит. Кредит списывается, когда вы начинаете видео. Один кредит делает одно видео. До оплаты можно сделать 5 черновиков за любые 24 часа. Когда есть кредиты или оплаченный заказ, лимит — 30 черновиков за 24 часа. Покупка кредитов и старт видео требуют подтверждённой почты. Черновик можно сделать до подтверждения.",
  },
  regen: {
    title: "Одна бесплатная пересборка",
    body: "Пакеты за $24.90 и $59.90 включают одну бесплатную пересборку на видео, после того как оно готово или если оно не получилось. Её можно использовать один раз, и только если это видео потратило кредит за $24.90 или $59.90. Сценарий не переписывается. Музыка, голос и субтитры остаются такими, как вы выбрали. Готовое видео за $9.90 бесплатной пересборки не получает. Сделать видео за $9.90 ещё раз тратит один кредит.",
  },
  refunds: {
    title: "Возвраты",
    body: "Запросы на возврат рассматриваются в каждом случае отдельно. Оставьте сообщение на https://xoomotion.com/ru/contact. Неудачный платёж не добавляет кредиты. Неудачный рендер возвращает кредит.",
  },
  files: {
    title: "Загрузки и адреса сайтов",
    body: "Сайт должен быть публичным адресом. Можно загрузить PowerPoint (.pptx) до 50 слайдов и 50 МБ, PDF до 20 страниц и 20 МБ или Word (.docx) до 20 страниц и 20 МБ. Старые файлы .ppt и .doc не принимаются. Закрытая страница или страница со входом показывает ошибку и не тратит кредит. Если текста слишком мало, черновик останавливается и кредит не тратится.",
  },
  music: {
    title: "Музыка и голоса",
    body: "Музыка не стоит дополнительного кредита. Можно оставить только озвучку. За $9.90 входят Arpent Кевина Маклауда и Chronos Александра Накарады. За $24.90 добавляются City Sunshine Кевина Маклауда и Advertime Рафаэля Крукса. За $59.90 добавляются Inspiration Рафаэля Крукса и Tech Talk Кевина Маклауда. Эти шесть дорожек — CC0 1.0 из коллекции FreePD. В заметках проекта указано, что указание авторства не требуется. Голоса за $9.90 — женский или мужской, стиль только Professional. За $24.90 и $59.90 добавляются Friendly и Storytelling и голоса молодой женщины, молодого мужчины, низкого мужского и зрелого женского, с коротким образцом до рендера.",
  },
  duration: {
    title: "Длина видео",
    body: "Видео за $9.90 или $24.90 длится 60–70 секунд вместе с конечной карточкой. Сценарий длиннее 70 секунд требует кредит $59.90. Видео за $59.90 длится 90–120 секунд вместе с конечной карточкой. Сценарий длиннее 120 секунд слишком длинный. Страница цен использует те же диапазоны: 60–70 и 90–120 секунд.",
  },
};

const sv: Record<PolicyKey, Block> = {
  narration: {
    title: "Berättarrösten i bekräftelsesteget",
    body: "I bekräftelsesteget visas berättarrösten som text. Det finns inget fält för att skriva om orden. Paketet för 9,90 USD använder stilen Sakligt. Paketen för 24,90 och 59,90 USD har också Vänligt och Berättelse. Du väljer också musik, röst och om undertexter bränns in i bilden. En SRT-fil ingår oavsett.",
  },
  credits: {
    title: "Krediter och utkast",
    body: "Ett nytt konto börjar med 0 krediter. Att skapa ett konto lägger inte till en kredit. Att skriva ett manusutkast använder ingen kredit. En kredit används när du startar videon. En kredit gör en video. Innan du har betalat kan du göra 5 utkast under valfria 24 timmar. När kontot har krediter eller en betald beställning är gränsen 30 utkast under 24 timmar. Att köpa krediter och starta en video kräver en bekräftad e-postadress. Du kan skriva utkast innan adressen är bekräftad.",
  },
  regen: {
    title: "En gratis omgenerering",
    body: "Paketen för $24.90 och $59.90 innehåller en gratis omgenerering per video, efter att den är klar eller om den misslyckas. Du kan använda den en gång, och bara om den videon använde en kredit för $24.90 eller $59.90. Manuset skrivs inte om. Musik, röst och undertexter stannar som du redan valt. En färdig $9.90-video får ingen gratis omgenerering. Att göra en $9.90-video igen spenderar en kredit.",
  },
  refunds: {
    title: "Återbetalningar",
    body: "Återbetalningar hanteras från fall till fall. Lämna ett meddelande på https://xoomotion.com/sv/contact. En misslyckad betalning lägger inte till krediter. En misslyckad rendering lämnar tillbaka krediten.",
  },
  files: {
    title: "Uppladdningar och webbadresser",
    body: "Webbplatsen måste vara en offentlig adress. Du kan ladda upp en PowerPoint (.pptx) med högst 50 bilder och 50 MB, en PDF med högst 20 sidor och 20 MB, eller en Word-fil (.docx) med högst 20 sidor och 20 MB. Äldre .ppt- och .doc-filer tas inte emot. En privat sida eller en sida som kräver inloggning visar ett fel och använder ingen kredit. Om källan har för lite text stoppas utkastet och ingen kredit används.",
  },
  music: {
    title: "Musik och röster",
    body: "Musik kostar ingen extra kredit. Enbart berättarröst är tillåtet. $9.90 innehåller Arpent av Kevin MacLeod och Chronos av Alexander Nakarada. $24.90 lägger till City Sunshine av Kevin MacLeod och Advertime av Rafael Krux. $59.90 lägger till Inspiration av Rafael Krux och Tech Talk av Kevin MacLeod. De sex spåren är CC0 1.0 från FreePD-samlingen. Projektanteckningarna säger att ingen attribution krävs. Rösterna för $9.90 är kvinnlig eller manlig, och stilen är bara Professional. $24.90 och $59.90 lägger till Friendly och Storytelling samt rösterna ung kvinna, ung man, djup man och mogen kvinna, med ett kort prov före rendering.",
  },
  duration: {
    title: "Videons längd",
    body: "En video för $9.90 eller $24.90 är 60 till 70 sekunder inklusive slutkortet. Ett manus över 70 sekunder behöver en kredit på $59.90. En video för $59.90 är 90 till 120 sekunder inklusive slutkortet. Ett manus över 120 sekunder är för långt. Prissidan använder samma intervall, 60–70 och 90–120 sekunder.",
  },
};

const blocks: Record<Locale, Record<PolicyKey, Block>> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  ko,
  th,
  vi,
  es,
  pt,
  ar,
  ru,
  sv,
};

export function policyBlock(locale: Locale, key: PolicyKey): Block {
  return blocks[locale][key];
}
