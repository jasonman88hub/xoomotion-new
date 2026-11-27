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
    body: "A new account is stored with 0 credits. Creating an account does not add a credit. Drafting a script does not use a credit. A credit is used when a render starts. One credit renders one video. Before an account has paid, drafting is limited to 5 drafts in each rolling 24 hours. After the account has credits or a paid order, the limit is 30 drafts in each rolling 24 hours. Buying credits and starting a render require a confirmed email address. Drafting is allowed before that confirmation.",
  },
  regen: {
    title: "One free re-generate",
    body: "The $24.90 and $59.90 packs include one free re-generate for a job. The server allows it only when the video is finished or the render failed, the free re-generate has not been used, and the credit spent on that render was a $24.90 or $59.90 credit. The same job is queued again. The script is not rewritten. That button does not send a new music track, voice, or caption choice, so those stay as already saved. The free re-generate is then marked used. A finished $9.90 video does not get a free re-generate. Rendering a $9.90 video again spends one credit.",
  },
  refunds: {
    title: "Refunds",
    body: "Refund requests are handled case by case. Please leave a message at https://xoomotion.com/en/contact. A failed payment adds no credits. A failed render returns the credit.",
  },
  files: {
    title: "Uploads and website addresses",
    body: "A website source must be a public http or https URL. Addresses the server treats as blocked are refused. An upload must be a .pptx of at most 50 slides and 50 MB, a .pdf of at most 20 pages and 20 MB, or a .docx of at most 20 pages and 20 MB. The file is checked by its bytes and read as text. It is not executed. .ppt and .doc are refused. A URL that answers 401 or 403, or a challenge page, is opened again in a browser. No password is typed. If there is still not enough text for the video length, the draft stops and no credit is used.",
  },
  music: {
    title: "Music and voices",
    body: "Music does not cost an extra credit. Narration only is allowed. $9.90 includes Arpent by Kevin MacLeod and Chronos by Alexander Nakarada. $24.90 adds City Sunshine by Kevin MacLeod and Advertime by Rafael Krux. $59.90 adds Inspiration by Rafael Krux and Tech Talk by Kevin MacLeod. These six beds are CC0 1.0 tracks from the FreePD collection. The project notes say no attribution is required. $9.90 voices are female or male, and the style is Professional. $24.90 and $59.90 add Friendly and Storytelling, and the voices young woman, young man, deep male, and mature female, with a short sample before rendering.",
  },
  duration: {
    title: "Video length",
    body: "For a $9.90 or $24.90 credit, the renderer targets 60 to 70 seconds including the end card and rejects a script over 70 seconds. A script over 70 seconds needs a $59.90 credit. For a $59.90 credit, the renderer targets 90 to 120 seconds including the end card and rejects a script over 120 seconds. The pricing page uses the same 60–70 and 90–120 ranges.",
  },
} satisfies Record<PolicyKey, Block>;

const zhCN: Record<PolicyKey, Block> = {
  narration: {
    title: "确认步骤上的旁白",
    body: "在确认步骤，旁白以文本显示。没有可以改写词句的输入框。9.90 美元套餐的旁白风格是专业。24.90 美元和 59.90 美元套餐还可以选择亲和和讲故事。你还可以选择音乐、声音，以及是否把字幕烧进画面。无论是否烧录，都会附上 SRT 文件。",
  },
  credits: {
    title: "额度和草稿",
    body: "新账户保存时额度是 0。注册不会加上额度。起草脚本不使用额度。开始渲染时才使用一条额度。一条额度渲染一条视频。账户尚未付款时，每滚动 24 小时最多起草 5 次。账户已有额度或已有已付款订单后，每滚动 24 小时最多 30 次。购买额度和开始渲染需要已确认的邮箱。确认之前仍可以起草。",
  },
  regen: {
    title: "一次免费重做",
    body: "$24.90 和 $59.90 的额度包包含一次免费重做。服务器只在视频已完成或渲染失败、这次免费重做还没用过、并且这次渲染扣的是 $24.90 或 $59.90 额度时才允许。同一条任务会再次排队。脚本不会重写。这个按钮不会提交新的音乐、声音或字幕选择，所以它们保持已保存的值。免费重做随后被标记为已使用。已完成的 $9.90 视频没有免费重做。再次渲染 $9.90 视频会再使用一条额度。",
  },
  refunds: {
    title: "退款",
    body: "退款请求按个案处理。请在 https://xoomotion.com/zh-CN/contact 留言。支付失败不会增加额度。渲染失败会退回该额度。",
  },
  files: {
    title: "上传和网址",
    body: "网站来源必须是公开的 http 或 https 网址。服务器视为拦截的地址会被拒绝。上传必须是最多 50 页幻灯片、50 MB 的 .pptx，最多 20 页、20 MB 的 .pdf，或最多 20 页、20 MB 的 .docx。文件会按字节检查，并作为文本读取。它不会被执行。.ppt 和 .doc 会被拒绝。返回 401 或 403 的网址，或挑战页，会再用浏览器打开。不会输入密码。如果文本仍然不够视频长度，草稿会停止，并且不使用额度。",
  },
  music: {
    title: "音乐和声音",
    body: "音乐不另扣额度。可以只要旁白。$9.90 包含 Kevin MacLeod 的 Arpent 和 Alexander Nakarada 的 Chronos。$24.90 再加 Kevin MacLeod 的 City Sunshine 和 Rafael Krux 的 Advertime。$59.90 再加 Rafael Krux 的 Inspiration 和 Kevin MacLeod 的 Tech Talk。这六首是 FreePD 收藏中的 CC0 1.0 曲目。项目说明写明不需要署名。$9.90 的声音是女声或男声，风格只有 Professional。$24.90 和 $59.90 再加 Friendly 和 Storytelling，以及青年女声、青年男声、低沉男声和成熟女声，渲染前可以听短样本。",
  },
  duration: {
    title: "视频时长",
    body: "视频时长：使用 $9.90 或 $24.90 额度时，渲染器的目标是含片尾的 60 到 70 秒，超过 70 秒的脚本会被拒绝。超过 70 秒需要 $59.90 额度。使用 $59.90 额度时，目标是含片尾的 90 到 120 秒，超过 120 秒会被拒绝。价格页使用同样的 60–70 秒和 90–120 秒。",
  },
};

const zhTW: Record<PolicyKey, Block> = {
  narration: {
    title: "確認步驟上的旁白",
    body: "在確認步驟，旁白以文字顯示。沒有可以改寫詞句的輸入框。9.90 美元方案的旁白風格是專業。24.90 美元和 59.90 美元方案還可以選擇親和和講故事。你也可以選擇音樂、聲音，以及是否把字幕燒進畫面。無論是否燒錄，都會附上 SRT 檔。",
  },
  credits: {
    title: "額度與草稿",
    body: "新帳戶儲存時額度是 0。註冊不會加上額度。起草腳本不使用額度。開始渲染時才使用一條額度。一條額度渲染一條影片。帳戶尚未付款時，每滾動 24 小時最多起草 5 次。帳戶已有額度或已有已付款訂單後，每滾動 24 小時最多 30 次。購買額度和開始渲染需要已確認的電子郵件。確認之前仍可以起草。",
  },
  regen: {
    title: "一次免費重做",
    body: "$24.90 和 $59.90 的額度包包含一次免費重做。伺服器只在影片已完成或渲染失敗、這次免費重做還沒用過，而且這次渲染扣的是 $24.90 或 $59.90 額度時才允許。同一條任務會再次排隊。腳本不會重寫。這個按鈕不會送出新的音樂、聲音或字幕選擇，所以它們維持已儲存的值。免費重做隨後被標記為已使用。已完成的 $9.90 影片沒有免費重做。再次渲染 $9.90 影片會再使用一條額度。",
  },
  refunds: {
    title: "退款",
    body: "退款請求按個案處理。請在 https://xoomotion.com/zh-TW/contact 留言。付款失敗不會增加額度。渲染失敗會退回該額度。",
  },
  files: {
    title: "上傳和網址",
    body: "網站來源必須是公開的 http 或 https 網址。伺服器視為封鎖的位址會被拒絕。上傳必須是最多 50 張投影片、50 MB 的 .pptx，最多 20 頁、20 MB 的 .pdf，或最多 20 頁、20 MB 的 .docx。檔案會按位元組檢查，並作為文字讀取。它不會被執行。.ppt 和 .doc 會被拒絕。回傳 401 或 403 的網址，或挑戰頁，會再用瀏覽器開啟。不會輸入密碼。如果文字仍然不夠影片長度，草稿會停止，並且不使用額度。",
  },
  music: {
    title: "音樂和聲音",
    body: "音樂不另扣額度。可以只要旁白。$9.90 包含 Kevin MacLeod 的 Arpent 和 Alexander Nakarada 的 Chronos。$24.90 再加 Kevin MacLeod 的 City Sunshine 和 Rafael Krux 的 Advertime。$59.90 再加 Rafael Krux 的 Inspiration 和 Kevin MacLeod 的 Tech Talk。這六首是 FreePD 收藏中的 CC0 1.0 曲目。專案說明寫明不需要署名。$9.90 的聲音是女聲或男聲，風格只有 Professional。$24.90 和 $59.90 再加 Friendly 和 Storytelling，以及青年女聲、青年男聲、低沉男聲和成熟女聲，渲染前可以聽短樣本。",
  },
  duration: {
    title: "影片時長",
    body: "影片時長：使用 $9.90 或 $24.90 額度時，渲染器的目標是含片尾的 60 到 70 秒，超過 70 秒的腳本會被拒絕。超過 70 秒需要 $59.90 額度。使用 $59.90 額度時，目標是含片尾的 90 到 120 秒，超過 120 秒會被拒絕。價格頁使用同樣的 60–70 秒和 90–120 秒。",
  },
};

const ja: Record<PolicyKey, Block> = {
  narration: {
    title: "確認画面のナレーション",
    body: "確認画面ではナレーションが文章として表示されます。語句を書き換える入力欄はありません。9.90 米ドルのパックの語り口はプロフェッショナルです。24.90 米ドルと 59.90 米ドルのパックはフレンドリーとストーリーも選べます。音楽、声、画面上の字幕を焼き込むかも選べます。焼き込まなくても SRT ファイルは付きます。",
  },
  credits: {
    title: "クレジットと下書き",
    body: "新しいアカウントのクレジットは 0 です。登録してもクレジットは追加されません。台本の下書きはクレジットを使いません。レンダーを開始したときに 1 クレジットを使います。1 クレジットで 1 本の動画です。支払い前のアカウントは、転がる 24 時間ごとに下書き 5 件までです。クレジットがあるか、支払い済みの注文があると、24 時間ごとに 30 件までです。クレジットの購入とレンダーの開始には確認済みのメールが必要です。確認前でも下書きはできます。",
  },
  regen: {
    title: "無料の作り直し 1 回",
    body: "$24.90 と $59.90 のパックには、1 本につき無料の作り直しが 1 回あります。サーバーは、動画が完成しているかレンダーが失敗し、その無料作り直しが未使用で、そのレンダーに使ったクレジットが $24.90 または $59.90 のときだけ許可します。同じジョブが再度キューに入ります。台本は書き直されません。そのボタンは新しい音楽、声、字幕の選択を送らないので、保存済みの値が残ります。その後、無料作り直しは使用済みになります。完成した $9.90 の動画に無料作り直しはありません。再度レンダーすると 1 クレジットを使います。",
  },
  refunds: {
    title: "返金",
    body: "返金のご依頼はケースごとに対応します。https://xoomotion.com/ja/contact にメッセージを残してください。支払いが失敗してもクレジットは増えません。レンダーが失敗するとそのクレジットは戻ります。",
  },
  files: {
    title: "アップロードと URL",
    body: "ウェブサイトの素材は公開された http または https の URL である必要があります。サーバーがブロックしたアドレスは拒否されます。アップロードは、スライド 50 枚・50 MB までの .pptx、20 ページ・20 MB までの .pdf、または 20 ページ・20 MB までの .docx です。バイトを検査し、テキストとして読みます。実行はしません。.ppt と .doc は拒否されます。401 または 403 を返す URL やチャレンジページは、ブラウザでもう一度開きます。パスワードは入力しません。動画の長さに足りる文章がなければ、下書きは止まり、クレジットは使いません。",
  },
  music: {
    title: "音楽と声",
    body: "音楽に追加のクレジットはかかりません。ナレーションのみも選べます。$9.90 は Kevin MacLeod の Arpent と Alexander Nakarada の Chronos です。$24.90 は Kevin MacLeod の City Sunshine と Rafael Krux の Advertime を加えます。$59.90 は Rafael Krux の Inspiration と Kevin MacLeod の Tech Talk を加えます。この 6 曲は FreePD の CC0 1.0 です。プロジェクトの注記では帰属表示は不要とされています。$9.90 の声は女性または男性で、スタイルは Professional のみです。$24.90 と $59.90 は Friendly と Storytelling、および若い女性、若い男性、低い男性、成熟した女性の声を加え、レンダー前に短いサンプルを聞けます。",
  },
  duration: {
    title: "動画の長さ",
    body: "$9.90 または $24.90 のクレジットでは、レンダラーはエンドカードを含めて 60 から 70 秒を目標にし、70 秒を超える台本を拒否します。70 秒を超えるには $59.90 のクレジットが必要です。$59.90 では、エンドカードを含めて 90 から 120 秒を目標にし、120 秒を超える台本を拒否します。料金ページも同じ 60〜70 秒と 90〜120 秒です。",
  },
};

const ko: Record<PolicyKey, Block> = {
  narration: {
    title: "확인 단계의 내레이션",
    body: "확인 단계에서 내레이션은 글로 보입니다. 문장을 고치는 입력칸은 없습니다. 9.90달러 팩의 내레이션 스타일은 프로페셔널입니다. 24.90달러와 59.90달러 팩은 친근함과 스토리도 고를 수 있습니다. 음악, 목소리, 화면 자막을 구울지도 고릅니다. 굽지 않아도 SRT 파일은 포함됩니다.",
  },
  credits: {
    title: "크레딧과 초안",
    body: "새 계정의 크레딧은 0입니다. 가입해도 크레딧이 더해지지 않습니다. 대본 초안은 크레딧을 쓰지 않습니다. 렌더를 시작할 때 크레딧 1개가 쓰입니다. 크레딧 1개로 영상 1개입니다. 결제 전 계정은 굴러가는 24시간마다 초안 5개까지입니다. 크레딧이 있거나 결제된 주문이 있으면 24시간마다 30개까지입니다. 크레딧 구매와 렌더 시작에는 확인된 이메일이 필요합니다. 확인 전에도 초안은 만들 수 있습니다.",
  },
  regen: {
    title: "무료 다시 만들기 한 번",
    body: "$24.90과 $59.90 팩에는 작업당 무료 다시 만들기가 한 번 있습니다. 서버는 영상이 끝났거나 렌더가 실패했고, 그 무료 다시 만들기를 아직 쓰지 않았고, 그 렌더에 쓴 크레딧이 $24.90 또는 $59.90일 때만 허용합니다. 같은 작업이 다시 대기열에 들어갑니다. 대본은 다시 쓰지 않습니다. 그 버튼은 새 음악, 목소리, 자막 선택을 보내지 않으므로 저장된 값이 남습니다. 그다음 무료 다시 만들기는 사용됨으로 표시됩니다.  끝난 $9.90 영상에는 무료 다시 만들기가 없습니다. 다시 렌더하면 크레딧 1개를 씁니다.",
  },
  refunds: {
    title: "환불",
    body: "환불 요청은 건별로 처리합니다. https://xoomotion.com/ko/contact 에 메시지를 남겨 주세요. 결제가 실패하면 크레딧은 늘지 않습니다. 렌더가 실패하면 그 크레딧이 돌아옵니다.",
  },
  files: {
    title: "업로드와 주소",
    body: "웹사이트 소스는 공개된 http 또는 https 주소여야 합니다. 서버가 차단한 주소는 거절됩니다. 업로드는 슬라이드 50장·50 MB 이하의 .pptx, 20페이지·20 MB 이하의 .pdf, 또는 20페이지·20 MB 이하의 .docx여야 합니다. 바이트를 검사하고 텍스트로 읽습니다. 실행하지 않습니다. .ppt와 .doc은 거절됩니다. 401 또는 403을 반환하는 주소나 챌린지 페이지는 브라우저로 다시 엽니다. 비밀번호는 입력하지 않습니다. 영상 길이에 필요한 글이 여전히 없으면 초안은 멈추고 크레딧은 쓰지 않습니다.",
  },
  music: {
    title: "음악과 목소리",
    body: "음악은 크레딧을 더 쓰지 않습니다. 내레이션만 선택할 수 있습니다. $9.90에는 Kevin MacLeod의 Arpent와 Alexander Nakarada의 Chronos가 있습니다. $24.90은 Kevin MacLeod의 City Sunshine과 Rafael Krux의 Advertime을 더합니다. $59.90은 Rafael Krux의 Inspiration과 Kevin MacLeod의 Tech Talk를 더합니다. 이 여섯 곡은 FreePD의 CC0 1.0입니다. 프로젝트 메모는 출처 표기가 필요 없다고 적습니다. $9.90 목소리는 여성 또는 남성이고 스타일은 Professional뿐입니다. $24.90과 $59.90은 Friendly와 Storytelling, 그리고 젊은 여성, 젊은 남성, 낮은 남성, 성숙한 여성 목소리를 더하고, 렌더 전에 짧은 샘플을 들을 수 있습니다.",
  },
  duration: {
    title: "영상 길이",
    body: "$9.90 또는 $24.90 크레딧에서 렌더러는 엔드 카드를 포함해 60초에서 70초를 목표로 하고, 70초를 넘는 대본은 거절합니다. 70초를 넘으면 $59.90 크레딧이 필요합니다. $59.90은 엔드 카드를 포함해 90초에서 120초를 목표로 하고, 120초를 넘는 대본은 거절합니다. 가격 페이지도 같은 60–70초와 90–120초입니다.",
  },
};

const es: Record<PolicyKey, Block> = {
  narration: {
    title: "La narración en el paso de confirmación",
    body: "En el paso de confirmación, la narración se muestra como texto. No hay un campo para reescribir las palabras. El pack de 9,90 USD usa el estilo Profesional. Los packs de 24,90 y 59,90 USD también incluyen Cercana y Narrativa. También eliges la música, la voz y si los subtítulos se graban en pantalla. El archivo SRT se incluye de cualquier modo.",
  },
  credits: {
    title: "Créditos y borradores",
    body: "Una cuenta nueva se guarda con 0 créditos. Crear una cuenta no añade un crédito. Redactar un guion no usa un crédito. Un crédito se usa cuando empieza un render. Un crédito renderiza un vídeo. Antes de que la cuenta haya pagado, el límite es de 5 borradores en cada periodo móvil de 24 horas. Cuando la cuenta tiene créditos o un pedido pagado, el límite es de 30 borradores en cada periodo de 24 horas. Comprar créditos y empezar un render exigen un correo confirmado. Se puede redactar antes de esa confirmación.",
  },
  regen: {
    title: "Una regeneración gratis",
    body: "Los paquetes de $24.90 y $59.90 incluyen una regeneración gratis por trabajo. El servidor la permite solo si el vídeo está terminado o el render falló, la regeneración gratis no se ha usado y el crédito gastado en ese render era de $24.90 o $59.90. El mismo trabajo vuelve a la cola. El guion no se reescribe. Ese botón no envía una música, una voz ni una opción de subtítulos nuevas, así que se quedan como ya estaban guardadas. Después la regeneración gratis queda marcada como usada. Un vídeo de $9.90 terminado no tiene regeneración gratis. Renderizar un vídeo de $9.90 otra vez gasta un crédito.",
  },
  refunds: {
    title: "Reembolsos",
    body: "Las solicitudes de reembolso se tratan caso por caso. Deja un mensaje en https://xoomotion.com/es/contact. Un pago fallido no añade créditos. Un render fallido devuelve el crédito.",
  },
  files: {
    title: "Subidas y direcciones web",
    body: "Una fuente web tiene que ser una URL http o https pública. Las direcciones que el servidor trata como bloqueadas se rechazan. Una subida tiene que ser un .pptx de como máximo 50 diapositivas y 50 MB, un .pdf de como máximo 20 páginas y 20 MB, o un .docx de como máximo 20 páginas y 20 MB. El archivo se comprueba por sus bytes y se lee como texto. No se ejecuta. .ppt y .doc se rechazan. Una URL que responde 401 o 403, o una página de desafío, se abre otra vez en un navegador. No se escribe ninguna contraseña. Si todavía no hay texto suficiente para la duración, el borrador se detiene y no se usa un crédito.",
  },
  music: {
    title: "Música y voces",
    body: "La música no cuesta un crédito extra. Se puede dejar solo la narración. $9.90 incluye Arpent de Kevin MacLeod y Chronos de Alexander Nakarada. $24.90 añade City Sunshine de Kevin MacLeod y Advertime de Rafael Krux. $59.90 añade Inspiration de Rafael Krux y Tech Talk de Kevin MacLeod. Estas seis piezas son pistas CC0 1.0 de la colección FreePD. Las notas del proyecto dicen que no hace falta atribución. Las voces de $9.90 son femenina o masculina, y el estilo es solo Professional. $24.90 y $59.90 añaden Friendly y Storytelling, y las voces joven mujer, joven hombre, hombre grave y mujer madura, con una muestra corta antes del render.",
  },
  duration: {
    title: "Duración del vídeo",
    body: "Con un crédito de $9.90 o $24.90, el renderizador apunta a 60 a 70 segundos, tarjeta final incluida, y rechaza un guion de más de 70 segundos. Un guion de más de 70 segundos necesita un crédito de $59.90. Con un crédito de $59.90, apunta a 90 a 120 segundos, tarjeta final incluida, y rechaza un guion de más de 120 segundos. La página de precios usa los mismos rangos de 60 a 70 y de 90 a 120 segundos.",
  },
};

const pt: Record<PolicyKey, Block> = {
  narration: {
    title: "A narração no passo de confirmação",
    body: "No passo de confirmação, a narração aparece como texto. Não há um campo para reescrever as palavras. O pacote de US$ 9,90 usa o estilo Profissional. Os pacotes de US$ 24,90 e US$ 59,90 também incluem Próxima e Narrativa. Também escolhes a música, a voz e se as legendas ficam gravadas no ecrã. O ficheiro SRT é incluído de qualquer forma.",
  },
  credits: {
    title: "Créditos e rascunhos",
    body: "Uma conta nova fica guardada com 0 créditos. Criar uma conta não acrescenta um crédito. Redigir um guião não usa um crédito. Um crédito é usado quando um render começa. Um crédito renderiza um vídeo. Antes de a conta ter pago, o limite é de 5 rascunhos em cada período móvel de 24 horas. Depois de a conta ter créditos ou uma encomenda paga, o limite é de 30 rascunhos em cada período de 24 horas. Comprar créditos e começar um render exigem um email confirmado. O rascunho é permitido antes dessa confirmação.",
  },
  regen: {
    title: "Uma recriação grátis",
    body: "Os pacotes de $24.90 e $59.90 incluem uma recriação grátis por trabalho. O servidor só a permite quando o vídeo está concluído ou o render falhou, a recriação grátis ainda não foi usada e o crédito gasto nesse render era de $24.90 ou $59.90. O mesmo trabalho volta à fila. O guião não é reescrito. Esse botão não envia uma nova música, voz ou escolha de legendas, por isso ficam como já estavam guardadas. A recriação grátis fica então marcada como usada. Um vídeo de $9.90 concluído não tem recriação grátis. Renderizar um vídeo de $9.90 outra vez gasta um crédito.",
  },
  refunds: {
    title: "Reembolsos",
    body: "Os pedidos de reembolso são tratados caso a caso. Deixe uma mensagem em https://xoomotion.com/pt/contact. Um pagamento falhado não adiciona créditos. Um render falhado devolve o crédito.",
  },
  files: {
    title: "Carregamentos e endereços",
    body: "Uma fonte de site tem de ser um URL http ou https público. Endereços que o servidor trata como bloqueados são recusados. Um carregamento tem de ser um .pptx com no máximo 50 diapositivos e 50 MB, um .pdf com no máximo 20 páginas e 20 MB, ou um .docx com no máximo 20 páginas e 20 MB. O ficheiro é verificado pelos bytes e lido como texto. Não é executado. .ppt e .doc são recusados. Um URL que responde 401 ou 403, ou uma página de desafio, é aberto outra vez num navegador. Nenhuma palavra-passe é escrita. Se ainda não houver texto suficiente para a duração, o rascunho pára e não é usado um crédito.",
  },
  music: {
    title: "Música e vozes",
    body: "A música não custa um crédito extra. Só narração é permitido. $9.90 inclui Arpent de Kevin MacLeod e Chronos de Alexander Nakarada. $24.90 acrescenta City Sunshine de Kevin MacLeod e Advertime de Rafael Krux. $59.90 acrescenta Inspiration de Rafael Krux e Tech Talk de Kevin MacLeod. Estas seis faixas são CC0 1.0 da coleção FreePD. As notas do projeto dizem que não é precisa atribuição. As vozes de $9.90 são feminina ou masculina, e o estilo é só Professional. $24.90 e $59.90 acrescentam Friendly e Storytelling, e as vozes jovem mulher, jovem homem, homem grave e mulher madura, com uma amostra curta antes do render.",
  },
  duration: {
    title: "Duração do vídeo",
    body: "Com um crédito de $9.90 ou $24.90, o renderizador aponta para 60 a 70 segundos, cartão final incluído, e rejeita um guião acima de 70 segundos. Um guião acima de 70 segundos precisa de um crédito de $59.90. Com um crédito de $59.90, aponta para 90 a 120 segundos, cartão final incluído, e rejeita um guião acima de 120 segundos. A página de preços usa os mesmos intervalos de 60 a 70 e de 90 a 120 segundos.",
  },
};

const th: Record<PolicyKey, Block> = {
  narration: {
    title: "คำบรรยายในขั้นยืนยัน",
    body: "ในขั้นยืนยัน คำบรรยายแสดงเป็นข้อความ ไม่มีช่องให้แก้คำ แพ็ก 9.90 ดอลลาร์ใช้สไตล์มืออาชีพ แพ็ก 24.90 และ 59.90 ดอลลาร์เลือกเป็นกันเองและเล่าเรื่องได้ด้วย คุณยังเลือกเพลง เสียง และจะเผาคำบรรยายบนภาพหรือไม่ ไฟล์ SRT รวมอยู่ไม่ว่าจะเผาหรือไม่",
  },
  credits: {
    title: "เครดิตและฉบับร่าง",
    body: "บัญชีใหม่ถูกบันทึกด้วยเครดิต 0 การสร้างบัญชีไม่ได้เพิ่มเครดิต การร่างสคริปต์ไม่ใช้เครดิต เครดิตถูกใช้เมื่อเริ่มเรนเดอร์ หนึ่งเครดิตเรนเดอร์หนึ่งวิดีโอ ก่อนบัญชีชำระเงิน การร่างจำกัดที่ 5 ฉบับในทุก 24 ชั่วโมงที่เลื่อนไป หลังบัญชีมีเครดิตหรือมีคำสั่งซื้อที่ชำระแล้ว จำกัดที่ 30 ฉบับในทุก 24 ชั่วโมง การซื้อเครดิตและการเริ่มเรนเดอร์ต้องใช้อีเมลที่ยืนยันแล้ว ร่างได้ก่อนการยืนยันนั้น",
  },
  regen: {
    title: "สร้างใหม่ฟรีหนึ่งครั้ง",
    body: "แพ็ก $24.90 และ $59.90 รวมการสร้างใหม่ฟรีหนึ่งครั้งต่องาน เซิร์ฟเวอร์อนุญาตเฉพาะเมื่องานเสร็จหรือเรนเดอร์ล้มเหลว การสร้างใหม่ฟรียังไม่ถูกใช้ และเครดิตที่ใช้ในเรนเดอร์นั้นเป็นเครดิต $24.90 หรือ $59.90 งานเดิมเข้าคิวอีกครั้ง สคริปต์ไม่ถูกเขียนใหม่ ปุ่มนั้นไม่ส่งเพลง เสียง หรือตัวเลือกคำบรรยายใหม่ ดังนั้นค่าที่บันทึกไว้จึงคงอยู่ จากนั้นการสร้างใหม่ฟรีถูกทำเครื่องหมายว่าใช้แล้ว วิดีโอ $9.90 ที่เสร็จแล้วไม่มีการสร้างใหม่ฟรี การเรนเดอร์ $9.90 อีกครั้งใช้หนึ่งเครดิต",
  },
  refunds: {
    title: "การคืนเงิน",
    body: "คำขอคืนเงินพิจารณาเป็นรายกรณี โปรดฝากข้อความที่ https://xoomotion.com/th/contact การชำระที่ล้มเหลวไม่เพิ่มเครดิต การเรนเดอร์ที่ล้มเหลวคืนเครดิตนั้น",
  },
  files: {
    title: "การอัปโหลดและที่อยู่เว็บ",
    body: "แหล่งเว็บไซต์ต้องเป็น URL http หรือ https สาธารณะ ที่อยู่ที่เซิร์ฟเวอร์ถือว่าถูกบล็อกจะถูกปฏิเสธ การอัปโหลดต้องเป็น .pptx ไม่เกิน 50 สไลด์และ 50 MB, .pdf ไม่เกิน 20 หน้าและ 20 MB หรือ .docx ไม่เกิน 20 หน้าและ 20 MB ไฟล์ถูกตรวจจากไบต์และอ่านเป็นข้อความ ไม่ถูกเรียกใช้งาน .ppt และ .doc ถูกปฏิเสธ URL ที่ตอบ 401 หรือ 403 หรือหน้าท้าทาย จะถูกเปิดอีกครั้งในเบราว์เซอร์ ไม่มีการพิมพ์รหัสผ่าน ถ้าข้อความยังไม่พอสำหรับความยาววิดีโอ ฉบับร่างจะหยุดและไม่ใช้เครดิต",
  },
  music: {
    title: "เพลงและเสียง",
    body: "เพลงไม่ใช้เครดิตเพิ่ม เลือกเฉพาะคำบรรยายได้ $9.90 มี Arpent ของ Kevin MacLeod และ Chronos ของ Alexander Nakarada $24.90 เพิ่ม City Sunshine ของ Kevin MacLeod และ Advertime ของ Rafael Krux $59.90 เพิ่ม Inspiration ของ Rafael Krux และ Tech Talk ของ Kevin MacLeod หกเพลงนี้เป็นแทร็ก CC0 1.0 จากชุด FreePD บันทึกของโปรเจกต์บอกว่าไม่ต้องระบุที่มา เสียงของ $9.90 เป็นหญิงหรือชาย และสไตล์คือ Professional เท่านั้น $24.90 และ $59.90 เพิ่ม Friendly และ Storytelling และเสียงหญิงสาว ชายหนุ่ม ชายเสียงต่ำ และหญิงผู้ใหญ่ พร้อมตัวอย่างสั้นก่อนเรนเดอร์",
  },
  duration: {
    title: "ความยาววิดีโอ",
    body: "สำหรับเครดิต $9.90 หรือ $24.90 ตัวเรนเดอร์เล็ง 60 ถึง 70 วินาทีรวมการ์ดท้าย และปฏิเสธสคริปต์ที่เกิน 70 วินาที สคริปต์ที่เกิน 70 วินาทีต้องใช้เครดิต $59.90 สำหรับเครดิต $59.90 เล็ง 90 ถึง 120 วินาทีรวมการ์ดท้าย และปฏิเสธสคริปต์ที่เกิน 120 วินาที หน้าราคาใช้ช่วงเดียวกัน คือ 60–70 วินาทีและ 90–120 วินาที",
  },
};

const vi: Record<PolicyKey, Block> = {
  narration: {
    title: "Lời thuyết minh ở bước xác nhận",
    body: "Ở bước xác nhận, lời thuyết minh hiện thành chữ. Không có ô để viết lại câu chữ. Gói 9,90 đô la dùng phong cách Chuyên nghiệp. Gói 24,90 và 59,90 đô la còn có Thân mật và Kể chuyện. Bạn cũng chọn nhạc, giọng, và có đốt phụ đề lên hình hay không. Tệp SRT vẫn được kèm theo dù có đốt hay không.",
  },
  credits: {
    title: "Tín dụng và bản nháp",
    body: "Tài khoản mới được lưu với 0 tín dụng. Tạo tài khoản không cộng thêm tín dụng. Soạn kịch bản không dùng tín dụng. Một tín dụng được dùng khi bắt đầu kết xuất. Một tín dụng kết xuất một video. Trước khi tài khoản đã thanh toán, giới hạn là 5 bản nháp trong mỗi 24 giờ cuốn chiếu. Sau khi tài khoản có tín dụng hoặc một đơn đã thanh toán, giới hạn là 30 bản nháp trong mỗi 24 giờ. Mua tín dụng và bắt đầu kết xuất cần email đã xác nhận. Vẫn soạn nháp được trước khi xác nhận.",
  },
  regen: {
    title: "Một lần tạo lại miễn phí",
    body: "Gói $24.90 và $59.90 gồm một lần tạo lại miễn phí cho một công việc. Máy chủ chỉ cho phép khi video đã xong hoặc lần kết xuất thất bại, lần tạo lại miễn phí chưa được dùng, và tín dụng đã dùng cho lần kết xuất đó là tín dụng $24.90 hoặc $59.90. Cùng một công việc được xếp hàng lại. Kịch bản không được viết lại. Nút đó không gửi lựa chọn nhạc, giọng hoặc phụ đề mới, nên các giá trị đã lưu được giữ. Lần tạo lại miễn phí sau đó được đánh dấu đã dùng. Video $9.90 đã xong không có lần tạo lại miễn phí. Kết xuất lại video $9.90 sẽ dùng một tín dụng.",
  },
  refunds: {
    title: "Hoàn tiền",
    body: "Yêu cầu hoàn tiền được xử lý theo từng trường hợp. Hãy để lại lời nhắn tại https://xoomotion.com/vi/contact. Thanh toán thất bại không cộng tín dụng. Kết xuất thất bại trả lại tín dụng đó.",
  },
  files: {
    title: "Tải lên và địa chỉ web",
    body: "Nguồn website phải là URL http hoặc https công khai. Địa chỉ mà máy chủ coi là bị chặn sẽ bị từ chối. Tệp tải lên phải là .pptx tối đa 50 trang chiếu và 50 MB, .pdf tối đa 20 trang và 20 MB, hoặc .docx tối đa 20 trang và 20 MB. Tệp được kiểm tra theo byte và đọc như chữ. Nó không được chạy. .ppt và .doc bị từ chối. URL trả về 401 hoặc 403, hoặc trang thử thách, được mở lại trong trình duyệt. Không nhập mật khẩu. Nếu chữ vẫn không đủ cho độ dài video, bản nháp dừng và không dùng tín dụng.",
  },
  music: {
    title: "Nhạc và giọng",
    body: "Nhạc không tốn thêm tín dụng. Có thể chỉ dùng lời thuyết minh. $9.90 gồm Arpent của Kevin MacLeod và Chronos của Alexander Nakarada. $24.90 thêm City Sunshine của Kevin MacLeod và Advertime của Rafael Krux. $59.90 thêm Inspiration của Rafael Krux và Tech Talk của Kevin MacLeod. Sáu bản này là nhạc CC0 1.0 từ bộ FreePD. Ghi chú dự án nói không cần ghi công. Giọng của $9.90 là nữ hoặc nam, và phong cách chỉ là Professional. $24.90 và $59.90 thêm Friendly và Storytelling, cùng giọng nữ trẻ, nam trẻ, nam trầm và nữ trưởng thành, có mẫu ngắn trước khi kết xuất.",
  },
  duration: {
    title: "Độ dài video",
    body: "Với tín dụng $9.90 hoặc $24.90, bộ kết xuất nhắm 60 đến 70 giây kể cả thẻ cuối và từ chối kịch bản quá 70 giây. Kịch bản quá 70 giây cần tín dụng $59.90. Với tín dụng $59.90, bộ kết xuất nhắm 90 đến 120 giây kể cả thẻ cuối và từ chối kịch bản quá 120 giây. Trang giá dùng cùng các khoảng 60–70 giây và 90–120 giây.",
  },
};

const ar: Record<PolicyKey, Block> = {
  narration: {
    title: "التعليق الصوتي في خطوة التأكيد",
    body: "في خطوة التأكيد يظهر التعليق الصوتي كنص. لا يوجد حقل لإعادة كتابة الكلمات. باقة 9.90 دولارًا تستخدم الأسلوب المهني. باقتا 24.90 و59.90 دولارًا تشملان أيضًا الودود والقصصي. تختار أيضًا الموسيقى والصوت وما إذا كانت الترجمات تُحرق على الصورة. ملف SRT مرفق في الحالتين.",
  },
  credits: {
    title: "الأرصدة والمسودات",
    body: "يُحفظ الحساب الجديد برصيد 0. إنشاء الحساب لا يضيف رصيدًا. صياغة النص لا تستخدم رصيدًا. يُستخدم رصيد عند بدء التصيير. رصيد واحد يصيّر فيديو واحدًا. قبل أن يدفع الحساب، الحد هو 5 مسودات في كل 24 ساعة متحركة. بعد أن يملك الحساب أرصدة أو طلبًا مدفوعًا، الحد هو 30 مسودة في كل 24 ساعة. شراء الأرصدة وبدء التصيير يتطلبان بريدًا مؤكدًا. المسودة مسموحة قبل ذلك التأكيد.",
  },
  regen: {
    title: "إعادة توليد مجانية واحدة",
    body: "باقتا 24.90 و59.90 دولارًا تشملان إعادة توليد مجانية واحدة لكل مهمة. يسمح الخادم بها فقط عندما يكون الفيديو منتهيًا أو فشل التصيير، ولم تُستخدم الإعادة المجانية، وكان الرصيد المصروف على ذلك التصيير من باقة 24.90 أو 59.90 دولارًا. تُعاد المهمة نفسها إلى قائمة الانتظار. لا يُعاد كتابة النص. ذلك الزر لا يرسل موسيقى أو صوتًا أو خيار ترجمة جديدًا، فتبقى القيم المحفوظة. ثم تُعلَّم الإعادة المجانية كمستخدمة. فيديو 9.90 دولارًا المنتهي لا يحصل على إعادة مجانية. تصيير فيديو 9.90 دولارًا مرة أخرى يصرف رصيدًا واحدًا.",
  },
  refunds: {
    title: "الاسترداد",
    body: "طلبات الاسترداد تُعالَج كل حالة على حدة. اترك رسالة على https://xoomotion.com/ar/contact. الدفع الفاشل لا يضيف رصيدًا. التصيير الفاشل يعيد ذلك الرصيد.",
  },
  files: {
    title: "الرفع وعناوين المواقع",
    body: "مصدر الموقع يجب أن يكون عنوان http أو https عامًا. العناوين التي يعدّها الخادم محظورة تُرفض. الملف المرفوع يجب أن يكون pptx. بحد 50 شريحة و50 ميغابايت، أو pdf. بحد 20 صفحة و20 ميغابايت، أو docx. بحد 20 صفحة و20 ميغابايت. يُفحص الملف من بايتاته ويُقرأ كنص. لا يُنفَّذ. ppt. و doc. مرفوضان. العنوان الذي يجيب 401 أو 403، أو صفحة تحدٍ، يُفتح مرة أخرى في متصفح. لا تُكتب كلمة مرور. إذا بقي النص غير كافٍ لطول الفيديو تتوقف المسودة ولا يُستخدم رصيد.",
  },
  music: {
    title: "الموسيقى والأصوات",
    body: "الموسيقى لا تكلف رصيدًا إضافيًا. التعليق فقط مسموح. باقة 9.90 دولارًا تشمل Arpent لـ Kevin MacLeod وChronos لـ Alexander Nakarada. باقة 24.90 دولارًا تضيف City Sunshine لـ Kevin MacLeod وAdvertime لـ Rafael Krux. باقة 59.90 دولارًا تضيف Inspiration لـ Rafael Krux وTech Talk لـ Kevin MacLeod. هذه المقطوعات الست هي مسارات CC0 1.0 من مجموعة FreePD. ملاحظات المشروع تقول إن الإسناد غير مطلوب. أصوات 9.90 دولارًا أنثوية أو ذكرية، والأسلوب Professional فقط. باقتا 24.90 و59.90 دولارًا تضيفان Friendly وStorytelling، وأصوات الشابة والشاب والذكر العميق والأنثى الناضجة، مع عينة قصيرة قبل التصيير.",
  },
  duration: {
    title: "طول الفيديو",
    body: "مع رصيد 9.90 أو 24.90 دولارًا يستهدف المصيّر 60 إلى 70 ثانية بما في ذلك بطاقة النهاية ويرفض نصًا أطول من 70 ثانية. النص الأطول من 70 ثانية يحتاج رصيد 59.90 دولارًا. مع رصيد 59.90 دولارًا يستهدف 90 إلى 120 ثانية بما في ذلك بطاقة النهاية ويرفض نصًا أطول من 120 ثانية. صفحة الأسعار تستخدم نفس المدى: 60–70 ثانية و90–120 ثانية.",
  },
};

const ru: Record<PolicyKey, Block> = {
  narration: {
    title: "Текст озвучки на шаге подтверждения",
    body: "На шаге подтверждения озвучка показана текстом. Поля, чтобы переписать слова, нет. Пакет за 9,90 USD использует стиль «Деловая». Пакеты за 24,90 и 59,90 USD также включают «Дружелюбная» и «История». Также выбираются музыка, голос и то, вшивать ли субтитры в кадр. Файл SRT прилагается в любом случае.",
  },
  credits: {
    title: "Кредиты и черновики",
    body: "Новый аккаунт сохраняется с 0 кредитов. Создание аккаунта не добавляет кредит. Черновик сценария кредит не тратит. Кредит списывается, когда начинается рендер. Один кредит делает одно видео. До оплаты аккаунта лимит — 5 черновиков за каждые скользящие 24 часа. Когда у аккаунта есть кредиты или оплаченный заказ, лимит — 30 черновиков за каждые 24 часа. Покупка кредитов и старт рендера требуют подтверждённой почты. Черновик можно сделать до подтверждения.",
  },
  regen: {
    title: "Одна бесплатная пересборка",
    body: "Пакеты за $24.90 и $59.90 включают одну бесплатную пересборку на задачу. Сервер разрешает её, только если видео готово или рендер не удался, бесплатная пересборка ещё не использована и кредит за тот рендер был кредитом за $24.90 или $59.90. Та же задача снова ставится в очередь. Сценарий не переписывается. Эта кнопка не отправляет новый трек, голос или выбор субтитров, поэтому остаются уже сохранённые значения. Затем бесплатная пересборка помечается использованной. Готовое видео за $9.90 бесплатной пересборки не получает. Повторный рендер видео за $9.90 тратит один кредит.",
  },
  refunds: {
    title: "Возвраты",
    body: "Запросы на возврат рассматриваются в каждом случае отдельно. Оставьте сообщение на https://xoomotion.com/ru/contact. Неудачный платёж не добавляет кредиты. Неудачный рендер возвращает кредит.",
  },
  files: {
    title: "Загрузки и адреса сайтов",
    body: "Источник-сайт должен быть публичным адресом http или https. Адреса, которые сервер считает заблокированными, отклоняются. Загрузка должна быть .pptx не более 50 слайдов и 50 МБ, .pdf не более 20 страниц и 20 МБ или .docx не более 20 страниц и 20 МБ. Файл проверяется по байтам и читается как текст. Он не выполняется. .ppt и .doc отклоняются. Адрес с ответом 401 или 403 либо страница проверки открывается ещё раз в браузере. Пароль не вводится. Если текста всё ещё мало для длины видео, черновик останавливается и кредит не тратится.",
  },
  music: {
    title: "Музыка и голоса",
    body: "Музыка не стоит дополнительного кредита. Можно оставить только озвучку. За $9.90 входят Arpent Кевина Маклауда и Chronos Александра Накарады. За $24.90 добавляются City Sunshine Кевина Маклауда и Advertime Рафаэля Крукса. За $59.90 добавляются Inspiration Рафаэля Крукса и Tech Talk Кевина Маклауда. Эти шесть дорожек — CC0 1.0 из коллекции FreePD. В заметках проекта указано, что указание авторства не требуется. Голоса за $9.90 — женский или мужской, стиль только Professional. За $24.90 и $59.90 добавляются Friendly и Storytelling и голоса молодой женщины, молодого мужчины, низкого мужского и зрелого женского, с коротким образцом до рендера.",
  },
  duration: {
    title: "Длина видео",
    body: "Для кредита $9.90 или $24.90 рендерер целится в 60–70 секунд вместе с конечной карточкой и отклоняет сценарий длиннее 70 секунд. Сценарий длиннее 70 секунд требует кредит $59.90. Для кредита $59.90 цель — 90–120 секунд вместе с конечной карточкой, сценарий длиннее 120 секунд отклоняется. Страница цен использует те же диапазоны: 60–70 и 90–120 секунд.",
  },
};

const sv: Record<PolicyKey, Block> = {
  narration: {
    title: "Berättarrösten i bekräftelsesteget",
    body: "I bekräftelsesteget visas berättarrösten som text. Det finns inget fält för att skriva om orden. Paketet för 9,90 USD använder stilen Sakligt. Paketen för 24,90 och 59,90 USD har också Vänligt och Berättelse. Du väljer också musik, röst och om undertexter bränns in i bilden. En SRT-fil ingår oavsett.",
  },
  credits: {
    title: "Krediter och utkast",
    body: "Ett nytt konto sparas med 0 krediter. Att skapa ett konto lägger inte till en kredit. Att skriva ett manus använder ingen kredit. En kredit används när en rendering startar. En kredit renderar en video. Innan kontot har betalat är gränsen 5 utkast under varje rullande 24 timmar. När kontot har krediter eller en betald order är gränsen 30 utkast under varje 24 timmar. Att köpa krediter och starta en rendering kräver en bekräftad e-post. Utkast är tillåtet före den bekräftelsen.",
  },
  regen: {
    title: "En gratis omgenerering",
    body: "Paketen för $24.90 och $59.90 innehåller en gratis omgenerering per jobb. Servern tillåter den bara när videon är klar eller renderingen misslyckades, den gratis omgenereringen inte har använts och krediten som spenderades på den renderingen var en $24.90- eller $59.90-kredit. Samma jobb köas igen. Manuset skrivs inte om. Knappen skickar inte nytt musikspår, ny röst eller nytt textval, så de värden som redan sparats står kvar. Sedan markeras den gratis omgenereringen som använd. En färdig $9.90-video får ingen gratis omgenerering. Att rendera en $9.90-video igen spenderar en kredit.",
  },
  refunds: {
    title: "Återbetalningar",
    body: "Återbetalningar hanteras från fall till fall. Lämna ett meddelande på https://xoomotion.com/sv/contact. En misslyckad betalning lägger inte till krediter. En misslyckad rendering lämnar tillbaka krediten.",
  },
  files: {
    title: "Uppladdningar och webbadresser",
    body: "En webbkälla måste vara en offentlig http- eller https-adress. Adresser som servern behandlar som blockerade avvisas. En uppladdning måste vara en .pptx med högst 50 bilder och 50 MB, en .pdf med högst 20 sidor och 20 MB, eller en .docx med högst 20 sidor och 20 MB. Filen kontrolleras på sina byte och läses som text. Den körs inte. .ppt och .doc avvisas. En adress som svarar 401 eller 403, eller en utmaningssida, öppnas igen i en webbläsare. Inget lösenord skrivs. Om det fortfarande finns för lite text för videons längd stoppas utkastet och ingen kredit används.",
  },
  music: {
    title: "Musik och röster",
    body: "Musik kostar ingen extra kredit. Enbart berättarröst är tillåtet. $9.90 innehåller Arpent av Kevin MacLeod och Chronos av Alexander Nakarada. $24.90 lägger till City Sunshine av Kevin MacLeod och Advertime av Rafael Krux. $59.90 lägger till Inspiration av Rafael Krux och Tech Talk av Kevin MacLeod. De sex spåren är CC0 1.0 från FreePD-samlingen. Projektanteckningarna säger att ingen attribution krävs. Rösterna för $9.90 är kvinnlig eller manlig, och stilen är bara Professional. $24.90 och $59.90 lägger till Friendly och Storytelling samt rösterna ung kvinna, ung man, djup man och mogen kvinna, med ett kort prov före rendering.",
  },
  duration: {
    title: "Videons längd",
    body: "För en kredit på $9.90 eller $24.90 siktar renderaren på 60 till 70 sekunder inklusive slutkortet och avvisar ett manus över 70 sekunder. Ett manus över 70 sekunder behöver en kredit på $59.90. För en kredit på $59.90 siktar renderaren på 90 till 120 sekunder inklusive slutkortet och avvisar ett manus över 120 sekunder. Prissidan använder samma intervall, 60–70 och 90–120 sekunder.",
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
