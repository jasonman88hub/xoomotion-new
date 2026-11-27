/** Policies that are not published in the knowledge base because the product does not define them. */
export const KB_GAPS = [
  {
    id: "script-api",
    text: "The confirm screen shows narration as read-only text. POST /api/jobs/[id]/script and components/app/script-editor.tsx can still save narration, but no page mounts that editor. llms.txt still says the customer edits narration. That sentence is not seeded.",
  },
  {
    id: "commercial-video",
    text: "The terms page does not grant commercial-use rights for the finished video. Not seeded as a license.",
  },
  {
    id: "heygen-voice",
    text: "HeyGen is the voice provider in code. The terms page does not state a voice license or commercial-use right. Not seeded.",
  },
  {
    id: "credit-expiry",
    text: "Credits have no expiry date in the schema and no job clears them for age. Expiry is not defined. Not seeded as a promise.",
  },
  {
    id: "credit-transfer",
    text: "There is no transfer of credits between accounts. Not defined. Not seeded as a promise.",
  },
  {
    id: "payment-methods",
    text: "Checkout does not set payment_method_types. Enabled methods are not listed in this repo. Not seeded.",
  },
  {
    id: "retention",
    text: "Privacy says what an account stores. It does not state a retention period. Not seeded.",
  },
  {
    id: "account-deletion",
    text: "An admin can disable an account. There is no visitor account-deletion flow. Not seeded as a deletion policy.",
  },
  {
    id: "discount",
    text: "No coupon, discount, or promo code exists in code or on the pricing page. Not seeded as an offer.",
  },
  {
    id: "visitor-refund",
    text: "Visitors have no self-serve refund or paid-order cancel. The implemented refund paths are described. A promise to refund a visitor is not seeded.",
  },
  {
    id: "duration-copy",
    text: "FAQ and terms say 60s and 90s maximums. lib/duration.ts enforces 70s and 120s. Both wordings are seeded and labeled. They are not reconciled into one number.",
  },
  {
    id: "legacy-office",
    text: "Some marketing lines say PPT and Word. The uploader accepts .pptx, .pdf, and .docx only. The code limits are seeded. Legacy .ppt and .doc are not described as accepted.",
  },
  {
    id: "inquiry-mail",
    text: "TODO: visitor inquiries are stored and not emailed. sendEmail is used for magic links, purchases, and video status, not for hello@xoomotion.com inquiry alerts.",
  },
  {
    id: "public-email",
    text: "hello@xoomotion.com is CONTACT_EMAIL in lib/site.ts and the default Resend from address in lib/email.ts. Public dictionaries omit it. It is not seeded. Visitors use the message form.",
  },
  {
    id: "support-hours",
    text: "No support hours, phone number, live-agent SLA, or enterprise plan is defined. Not seeded.",
  },
] as const;
