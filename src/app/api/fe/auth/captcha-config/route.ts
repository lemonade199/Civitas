import { feJson, feOptions } from "@/lib/server/fe-adapter";
import {
  getRecaptchaSiteKey,
  isRecaptchaConfigured,
} from "@/lib/server/recaptcha";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export function GET(request: Request) {
  const siteKey = getRecaptchaSiteKey();
  const enabled = isRecaptchaConfigured() && Boolean(siteKey);
  return feJson(
    {
      enabled,
      siteKey: enabled ? siteKey : "",
    },
    200,
    request,
  );
}
