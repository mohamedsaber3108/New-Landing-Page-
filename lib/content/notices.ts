// P6.2 / P6.4: what the public site shows at the top of the page and on the Contact page.
// Pure: gets the switches and the published text, returns plain data. No names, no times of people.
import { cairoLocalToMs } from "./cairo-time";
import { CONTACT_OFF_DEFAULT, MAINTENANCE_DEFAULT, isSitePath, isUsamHttps, type Lang, type Values } from "./registry";

export type Notice = { text: string; linkLabel: string; linkUrl: string };
export type SiteNotices = {
  announcement: Record<Lang, Notice> | null;
  maintenance: Record<Lang, string> | null;
  contactForm: { open: boolean; message: Record<Lang, string> };
};

type Published = Record<string, Partial<Record<Lang, Values>>>;

export function buildNotices(flags: Record<string, boolean>, published: Published, now: number = Date.now()): SiteNotices {
  let announcement: SiteNotices["announcement"] = null;
  const a = published.announcement;
  if (flags.announcement_banner !== false && a?.en && a.ar && a.en.text && a.ar.text) {
    const start = a.en.startsAt ? cairoLocalToMs(a.en.startsAt) : null;
    const end = a.en.endsAt ? cairoLocalToMs(a.en.endsAt) : null;
    const active = (start === null || now >= start) && (end === null || now < end);
    const link = (v: Values) => {
      const url = v.linkUrl ?? "";
      return url && v.linkLabel && (isUsamHttps(url) || isSitePath(url)) ? { linkLabel: v.linkLabel, linkUrl: url } : { linkLabel: "", linkUrl: "" };
    };
    if (active) announcement = { en: { text: a.en.text, ...link(a.en) }, ar: { text: a.ar.text, ...link(a.ar) } };
  }
  const pick = (key: string, fallback: Record<Lang, string>): Record<Lang, string> => ({
    en: published[key]?.en?.message || fallback.en,
    ar: published[key]?.ar?.message || fallback.ar,
  });
  return {
    announcement,
    maintenance: flags.maintenance === true ? pick("maintenance", MAINTENANCE_DEFAULT) : null,
    contactForm: { open: flags.contact_form !== false, message: pick("contact_off", CONTACT_OFF_DEFAULT) },
  };
}
