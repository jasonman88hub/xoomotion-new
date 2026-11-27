import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { packLanguageNote } from "@/lib/support/articles";
import { policyBlock } from "@/lib/support/policy";

export type VisitorTopic = "refund" | "launch" | "trial" | "editing" | "uploads" | "duration" | "languages" | "custom";

const REFUND =
  /refund|退款|退费|退費|返金|환불|reembolso|reembols|คืนเงิน|hoàn tiền|استرداد|возв|återbetal/i;
const LAUNCH =
  /launch date|when (?:will|do|does).{0,40}(?:launch|go live|open)|(?:cu[aá]ndo|quando).{0,40}lanz|quando.{0,40}lan[cç]|se lanza|é lançada|いつ.{0,16}(?:公開|ローンチ)|출시|fecha de lanzamiento|เมื่อไร|จะเปิด|khi nào.{0,24}(?:ra mắt|mở)|ra mắt khi nào|إطلاق|يُطلق|когда.{0,32}запуск|när.{0,24}(?:lans|öppn)|上线|上線|开放日期|開放日期/i;
const TRIAL =
  /free trial|试用|試用|無料トライアル|무료\s*체험|prueba gratis|teste grátis|ทดลองใช้ฟรี|dùng thử miễn phí|تجربة مجانية|пробн|gratis provperiod|gratisperiod/i;
const EDITING =
  /edit(?:ing)? the (?:script|narration)|rewrite the (?:script|narration)|修改(?:脚本|腳本|旁白)|更改(?:脚本|旁白)|編輯(?:腳本|旁白)|(?:台本|ナレーション).{0,12}編集|내레이션|대본이나|editar (?:el |o )?(?:guion|guião|roteiro)|แก้(?:ไข)?(?:สคริปต์|คำบรรยาย)|sửa (?:kịch bản|lời)|تعديل (?:النص|التعليق)|править (?:сценарий|озвуч)|redigera (?:manus|berätt)/i;
const UPLOADS =
  /upload|pptx|\.ppt\b|file size|上传|上傳|アップロード|업로드|subir|subida|envio de|อัปโหลด|tải lên|رفع|загруз|uppladd|ladda upp/i;
const DURATION =
  /how long|video length|时长|時長|多长|多長|動画の長さ|長さは|영상 길이|길이는|duración|duração|cuánto dura|hur lång|ความยาว|ยาวเท่าไร|dài bao lâu|độ dài|طول|مدة فيديو|дли(?:на|тельน)|längd|seconds long/i;
const LANGUAGES =
  /which languages|what languages|languages does|哪些语言|哪些語言|言語|언어|idiomas|ภาษาอะไร|ngôn ngữ|اللغات|язык|språk/i;
const CUSTOM =
  /longer than (?:2|two) minutes|more than (?:2|two) minutes|large number of videos|bulk (?:order|video)|custom quote|超过\s*2\s*分钟|超過\s*2\s*分鐘|大量(?:的)?(?:视频|影片)|定制|客製|2分を超|本数が多い|2분[을를]?\s*넘|más de 2 minutos|mais de 2 minutos|ยาวกว่า\s*2\s*นาที|มากกว่า\s*2\s*นาที|hơn\s*2\s*phút|أطول من دقيقت|длиннее 2 минут|längre än 2 minuter/i;

export function visitorTopics(message: string): VisitorTopic[] {
  const topics: VisitorTopic[] = [];
  if (REFUND.test(message)) topics.push("refund");
  if (LAUNCH.test(message)) topics.push("launch");
  if (TRIAL.test(message)) topics.push("trial");
  if (EDITING.test(message)) topics.push("editing");
  if (UPLOADS.test(message)) topics.push("uploads");
  if (DURATION.test(message)) topics.push("duration");
  if (LANGUAGES.test(message)) topics.push("languages");
  if (CUSTOM.test(message)) topics.push("custom");
  if (topics.includes("custom")) return ["custom"];
  if (topics.includes("refund")) return ["refund"];
  return topics;
}

/** Fixed answers for questions the model previously invented or missed. */
export function directVisitorAnswer(locale: Locale, message: string) {
  const topics = visitorTopics(message);
  if (topics.length === 0) return null;
  const copy = getDictionary(locale).support;
  const parts = topics.map((topic) => {
    switch (topic) {
      case "refund":
        return copy.refundAnswer;
      case "launch":
        return copy.launchAnswer;
      case "trial":
        return copy.trialAnswer;
      case "editing":
        return policyBlock(locale, "narration").body;
      case "uploads":
        return policyBlock(locale, "files").body;
      case "duration":
        return policyBlock(locale, "duration").body;
      case "languages":
        return packLanguageNote(locale);
      case "custom":
        return copy.customAnswer;
      default: {
        const neverTopic: never = topic;
        return neverTopic;
      }
    }
  });
  return { text: parts.join("\n\n"), topics };
}
