import { LOGO_ALT } from "@/lib/brand";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { cooperationCopy, cooperationLabelEn, leadSubject, topicCopy, topicLabelEn, type CooperationType } from "@/lib/support/lead";
import type { InquiryTopic } from "@/lib/support/inquiry";

const LOGO = "https://xoomotion.com/brand/xoomotion-logo-horizontal.png";
const LOGO_DARK = "https://xoomotion.com/brand/xoomotion-logo-horizontal-dark.png";

export type LeadMailFields = {
  id: string;
  createdAt: Date;
  name: string;
  email: string;
  company: string;
  phone: string;
  cooperation: CooperationType[];
  topic: InquiryTopic;
  reference: string;
  message: string;
  locale: Locale;
  page: string;
  origin: string;
};

export type RenderedLeadMail = {
  subject: string;
  text: string;
  html: string;
};

type MailCopy = {
  subject: string;
  heading: string;
  intro: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  topic: string;
  cooperation: string;
  needs: string;
  submitted: string;
  reference: string;
  why: string;
};

const copy: Record<Locale, MailCopy> = {
  en: {
    subject: "We received your XOOMOTION message",
    heading: "Thank you",
    intro: "We received your message and will reply within 1 business day.",
    name: "Name",
    company: "Company",
    email: "Email",
    phone: "Phone",
    topic: "Topic",
    cooperation: "Cooperation",
    needs: "Needs",
    submitted: "Submitted",
    reference: "Reference",
    why: "You received this email because you left a message on XOOMOTION.",
  },
  "zh-CN": {
    subject: "我们已收到你的 XOOMOTION 留言",
    heading: "谢谢",
    intro: "我们已收到你的留言，会在 1 个工作日内回复。",
    name: "姓名",
    company: "公司",
    email: "邮箱",
    phone: "电话",
    topic: "主题",
    cooperation: "合作类型",
    needs: "需求说明",
    submitted: "提交时间",
    reference: "编号",
    why: "你收到这封邮件，是因为你在 XOOMOTION 留下了留言。",
  },
  "zh-TW": {
    subject: "我們已收到你的 XOOMOTION 留言",
    heading: "謝謝",
    intro: "我們已收到你的留言，會在 1 個工作天內回覆。",
    name: "姓名",
    company: "公司",
    email: "信箱",
    phone: "電話",
    topic: "主題",
    cooperation: "合作類型",
    needs: "需求說明",
    submitted: "送出時間",
    reference: "編號",
    why: "你收到這封郵件，是因為你在 XOOMOTION 留下了留言。",
  },
  ja: {
    subject: "XOOMOTION へのメッセージを受け取りました",
    heading: "ありがとうございます",
    intro: "メッセージを受け取りました。1営業日以内に返信します。",
    name: "氏名",
    company: "会社",
    email: "メール",
    phone: "電話",
    topic: "件名",
    cooperation: "協力の種類",
    needs: "ご要望",
    submitted: "送信日時",
    reference: "番号",
    why: "XOOMOTION にメッセージを残したため、このメールが届いています。",
  },
  ko: {
    subject: "XOOMOTION 메시지를 받았습니다",
    heading: "감사합니다",
    intro: "메시지를 받았으며 1영업일 안에 답변합니다.",
    name: "이름",
    company: "회사",
    email: "이메일",
    phone: "전화",
    topic: "주제",
    cooperation: "협력 유형",
    needs: "요청 내용",
    submitted: "제출 시각",
    reference: "번호",
    why: "XOOMOTION에 메시지를 남겨 이 메일을 받았습니다.",
  },
  es: {
    subject: "Hemos recibido tu mensaje de XOOMOTION",
    heading: "Gracias",
    intro: "Hemos recibido tu mensaje y responderemos en 1 día laborable.",
    name: "Nombre",
    company: "Empresa",
    email: "Correo",
    phone: "Teléfono",
    topic: "Tema",
    cooperation: "Colaboración",
    needs: "Necesidades",
    submitted: "Enviado",
    reference: "Referencia",
    why: "Recibes este correo porque dejaste un mensaje en XOOMOTION.",
  },
  pt: {
    subject: "Recebemos a tua mensagem da XOOMOTION",
    heading: "Obrigado",
    intro: "Recebemos a tua mensagem e respondemos em 1 dia útil.",
    name: "Nome",
    company: "Empresa",
    email: "Email",
    phone: "Telefone",
    topic: "Assunto",
    cooperation: "Cooperação",
    needs: "Necessidades",
    submitted: "Enviado",
    reference: "Referência",
    why: "Recebes este email porque deixaste uma mensagem na XOOMOTION.",
  },
  th: {
    subject: "เราได้รับข้อความ XOOMOTION ของคุณแล้ว",
    heading: "ขอบคุณ",
    intro: "เราได้รับข้อความแล้ว และจะตอบภายใน 1 วันทำการ",
    name: "ชื่อ",
    company: "บริษัท",
    email: "อีเมล",
    phone: "โทรศัพท์",
    topic: "หัวข้อ",
    cooperation: "ความร่วมมือ",
    needs: "ความต้องการ",
    submitted: "ส่งเมื่อ",
    reference: "หมายเลข",
    why: "คุณได้รับอีเมลนี้เพราะฝากข้อความไว้บน XOOMOTION",
  },
  vi: {
    subject: "Chúng tôi đã nhận tin nhắn XOOMOTION của bạn",
    heading: "Cảm ơn",
    intro: "Chúng tôi đã nhận tin nhắn và sẽ trả lời trong 1 ngày làm việc.",
    name: "Tên",
    company: "Công ty",
    email: "Email",
    phone: "Điện thoại",
    topic: "Chủ đề",
    cooperation: "Hợp tác",
    needs: "Nhu cầu",
    submitted: "Đã gửi",
    reference: "Mã",
    why: "Bạn nhận email này vì đã để lại tin nhắn trên XOOMOTION.",
  },
  ar: {
    subject: "وصلنا رسالتك إلى XOOMOTION",
    heading: "شكرًا لك",
    intro: "وصلنا رسالتك وسنرد خلال يوم عمل واحد.",
    name: "الاسم",
    company: "الشركة",
    email: "البريد",
    phone: "الهاتف",
    topic: "الموضوع",
    cooperation: "التعاون",
    needs: "الاحتياجات",
    submitted: "وقت الإرسال",
    reference: "المرجع",
    why: "وصلتك هذه الرسالة لأنك تركت رسالة على XOOMOTION.",
  },
  ru: {
    subject: "Мы получили ваше сообщение XOOMOTION",
    heading: "Спасибо",
    intro: "Мы получили сообщение и ответим в течение 1 рабочего дня.",
    name: "Имя",
    company: "Компания",
    email: "Почта",
    phone: "Телефон",
    topic: "Тема",
    cooperation: "Сотрудничество",
    needs: "Задача",
    submitted: "Отправлено",
    reference: "Номер",
    why: "Вы получили это письмо, потому что оставили сообщение на XOOMOTION.",
  },
  sv: {
    subject: "Vi har tagit emot ditt XOOMOTION-meddelande",
    heading: "Tack",
    intro: "Vi har tagit emot meddelandet och svarar inom 1 arbetsdag.",
    name: "Namn",
    company: "Företag",
    email: "E-post",
    phone: "Telefon",
    topic: "Ämne",
    cooperation: "Samarbete",
    needs: "Behov",
    submitted: "Skickat",
    reference: "Referens",
    why: "Du får det här mejlet för att du lämnade ett meddelande på XOOMOTION.",
  },
};

const owner = {
  heading: "New message",
  intro: "A visitor left a cooperation message on XOOMOTION.",
  locale: "Locale",
  page: "Page",
  open: "Open leads",
  why: "You received this email because this address receives XOOMOTION cooperation messages.",
};

export function leadMailCopy(locale: Locale) {
  return copy[locale];
}

export function renderLeadConfirmation(input: LeadMailFields): RenderedLeadMail {
  const labels = copy[input.locale];
  const rows = fieldRows(input, labels, localizedTypes(input), topicCopy(getDictionary(input.locale).support, input.topic));
  return layout({
    locale: input.locale,
    subject: labels.subject,
    heading: labels.heading,
    intro: labels.intro,
    rows,
    why: labels.why,
  });
}

export function renderLeadNotification(input: LeadMailFields): RenderedLeadMail {
  const labels = copy.en;
  const pageHref = input.page ? `${input.origin}${input.page}` : "";
  const adminHref = `${input.origin}/en/admin/leads/${input.id}`;
  const rows = [
    ...fieldRows(input, labels, input.cooperation.map((type) => cooperationLabelEn(type)), topicLabelEn(input.topic)),
    { label: owner.locale, value: input.locale },
    { label: owner.page, value: pageHref || "—" },
  ];
  return layout({
    locale: "en",
    subject: leadSubject(input.name, input.cooperation),
    heading: owner.heading,
    intro: owner.intro,
    rows,
    why: owner.why,
    action: { href: adminHref, label: owner.open },
  });
}

function localizedTypes(input: LeadMailFields) {
  const dictionary = getDictionary(input.locale).support;
  return input.cooperation.map((type) => cooperationCopy(dictionary, type));
}

function fieldRows(input: LeadMailFields, labels: MailCopy, types: string[], topic: string) {
  return [
    { label: labels.name, value: input.name },
    { label: labels.company, value: input.company || "—" },
    { label: labels.email, value: input.email },
    { label: labels.phone, value: input.phone || "—" },
    { label: labels.topic, value: topic },
    { label: labels.cooperation, value: types.join("; ") },
    { label: labels.needs, value: input.message },
    { label: labels.submitted, value: submittedStamp(input.createdAt) },
    { label: labels.reference, value: input.reference },
  ];
}

export function submittedStamp(date: Date) {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function layout(input: {
  locale: Locale;
  subject: string;
  heading: string;
  intro: string;
  rows: { label: string; value: string }[];
  why: string;
  action?: { href: string; label: string };
}) {
  const dir = input.locale === "ar" ? "rtl" : "ltr";
  const table = input.rows
    .map(
      (row) => `<tr>
        <td valign="top" width="148" style="padding:8px 12px 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#64748b;">${esc(row.label)}</td>
        <td valign="top" style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#0f172a;white-space:pre-wrap;">${esc(row.value)}</td>
      </tr>`,
    )
    .join("");
  const action = input.action
    ? `<tr><td colspan="4" align="center" style="padding:8px 32px 28px;"><a href="${esc(input.action.href)}" style="display:inline-block;padding:12px 22px;background:#13288A;border-radius:12px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.2;color:#ffffff;text-decoration:none;">${esc(input.action.label)}</a></td></tr>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="${esc(input.locale)}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(input.subject)}</title>
<style>
  .logo-dark { display: none !important; }
  @media (prefers-color-scheme: dark) {
    .logo-light { display: none !important; }
    .logo-dark { display: block !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#eef2f7;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(input.intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7;">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
      <tr>
        <td bgcolor="#E8501A" width="25%" height="4" style="background:#E8501A;font-size:0;line-height:0;">&nbsp;</td>
        <td bgcolor="#F39800" width="25%" height="4" style="background:#F39800;font-size:0;line-height:0;">&nbsp;</td>
        <td bgcolor="#009A3E" width="25%" height="4" style="background:#009A3E;font-size:0;line-height:0;">&nbsp;</td>
        <td bgcolor="#00A0E9" width="25%" height="4" style="background:#00A0E9;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr><td colspan="4" align="center" style="padding:28px 32px 8px;background:#ffffff;">
        <img class="logo-light" src="${LOGO}" width="220" height="56" alt="${esc(LOGO_ALT)}" style="display:block;width:220px;max-width:100%;height:auto;border:0;">
        <img class="logo-dark" src="${LOGO_DARK}" width="220" height="56" alt="${esc(LOGO_ALT)}" style="display:none;width:220px;max-width:100%;height:auto;border:0;">
      </td></tr>
      <tr><td colspan="4" style="padding:12px 32px 0;font-family:Arial,Helvetica,sans-serif;">
        <h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#13288A;">${esc(input.heading)}</h1>
        <p style="margin:12px 0 0;font-size:16px;line-height:1.5;color:#334155;">${esc(input.intro)}</p>
      </td></tr>
      <tr><td colspan="4" style="padding:16px 32px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e2e8f0;">${table}</table>
      </td></tr>
      ${action}
      <tr><td colspan="4" bgcolor="#f8fafc" style="padding:16px 32px 20px;background:#f8fafc;border-top:1px solid #e2e8f0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#64748b;">
        XOOMOTION 数字魔动<br>${esc(input.why)}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
  const text = [
    "XOOMOTION",
    input.heading,
    input.intro,
    "",
    ...input.rows.map((row) => `${row.label}: ${row.value}`),
    input.action ? `${input.action.label}: ${input.action.href}` : "",
    "",
    input.why,
  ]
    .filter((line) => line !== "")
    .join("\n");
  return { subject: input.subject, text, html };
}

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
