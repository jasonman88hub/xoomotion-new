/**
 * WeChat Official Account draft box. Default off.
 * The sandbox client uploads media and calls draft/add. It has no publish method.
 * Credential values are never returned or logged.
 */

export type WechatDraftClient = {
  uploadMedia(input: { r2Key: string }): Promise<{ mediaId: string }>;
  addDraft(input: { title: string; body: string; mediaId: string }): Promise<{ mediaId: string }>;
};

export function wechatDraftsEnabled(env: Record<string, string | undefined>) {
  return env.WECHAT_OA_DRAFTS === "true";
}

export function wechatCredentialPresence(env: Record<string, string | undefined>) {
  return {
    appId: Boolean(env.WECHAT_OA_APPID?.trim()),
    secret: Boolean(env.WECHAT_OA_SECRET?.trim()),
  };
}

export function createSandboxWechatDraftClient(): WechatDraftClient & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async uploadMedia(input) {
      calls.push(`media/upload:${input.r2Key}`);
      return { mediaId: "sandbox-wechat-media" };
    },
    async addDraft(input) {
      calls.push(`draft/add:${input.title}`);
      return { mediaId: "sandbox-wechat-draft" };
    },
  };
}

export async function pushWechatDraft(
  client: WechatDraftClient,
  input: { title: string; body: string; r2Key: string },
) {
  const media = await client.uploadMedia({ r2Key: input.r2Key });
  const draft = await client.addDraft({ title: input.title, body: input.body, mediaId: media.mediaId });
  return draft.mediaId;
}
