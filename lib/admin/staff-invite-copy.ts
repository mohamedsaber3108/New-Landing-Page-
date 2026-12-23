// Copy for the staff invite form and the set-up page (O19-L14d), EN and AR.
import type { AdminLocale } from "./copy";

type Invite = {
  heading: string; intro: string; email: string; displayName: string; role: string; reason: string; reasonHint: string;
  submit: string; saving: string; linkHeading: string; linkLabel: string; linkWarning: string; copy: string; copied: string;
  copyFailed: string; hide: string; created: (name: string) => string; valid: (until: string) => string;
  duplicate: string; invalid: string; failed: string;
};
type Setup = {
  title: string; language: string; heading: string; intro: string; passphrase: string; hint: string; again: string; submit: string;
  busy: string; short: string; mismatch: string; invalid: string; tooMany: string; failed: string; done: string; signIn: string;
};

export const inviteCopy: Record<AdminLocale, Invite> = {
  en: {
    heading: "Invite a staff member",
    intro: "No e-mail is sent. You get a one-time setup link and pass it on yourself. It works once and ends in 72 hours.",
    email: "Email", displayName: "Display name", role: "Role", reason: "Reason",
    reasonHint: "Why this person needs access. Do not write e-mail addresses or phone numbers.",
    submit: "Create invite", saving: "Creating…",
    linkHeading: "Setup link",
    linkLabel: "One-time setup link",
    linkWarning: "This link is shown once. Copy it now and send it to the person privately. It cannot be shown again.",
    copy: "Copy link", copied: "Link copied.", copyFailed: "Could not copy. Select the link and copy it by hand.",
    hide: "I copied it, hide the link",
    created: (name) => `Invite created for ${name}.`,
    valid: (until) => `Valid until ${until}. Works once.`,
    duplicate: "A staff account with this email already exists.",
    invalid: "Enter a valid email, a name and a reason.",
    failed: "The invite could not be created. Try again.",
  },
  ar: {
    heading: "دعوة عضو فريق",
    intro: "لا يُرسل أي بريد. ستحصل على رابط إعداد لمرة واحدة وتسلّمه بنفسك. يعمل مرة واحدة وينتهي بعد 72 ساعة.",
    email: "البريد الإلكتروني", displayName: "الاسم الظاهر", role: "الدور", reason: "السبب",
    reasonHint: "لماذا يحتاج هذا الشخص إلى صلاحية. لا تكتب عناوين بريد أو أرقام هواتف.",
    submit: "إنشاء الدعوة", saving: "جارٍ الإنشاء…",
    linkHeading: "رابط الإعداد",
    linkLabel: "رابط الإعداد لمرة واحدة",
    linkWarning: "يظهر هذا الرابط مرة واحدة فقط. انسخه الآن وأرسله إلى الشخص بشكل خاص. لا يمكن عرضه مرة أخرى.",
    copy: "نسخ الرابط", copied: "تم نسخ الرابط.", copyFailed: "تعذّر النسخ. حدّد الرابط وانسخه يدويًا.",
    hide: "نسخته، أخفِ الرابط",
    created: (name) => `تم إنشاء دعوة لـ ${name}.`,
    valid: (until) => `صالح حتى ${until}. يعمل مرة واحدة.`,
    duplicate: "يوجد حساب فريق بهذا البريد الإلكتروني.",
    invalid: "أدخل بريدًا صحيحًا واسمًا وسببًا.",
    failed: "تعذّر إنشاء الدعوة. حاول مرة أخرى.",
  },
};

/** Readable local date and time in the page language. Falls back to the raw text if it is not a date. */
export function formatUntil(iso: string, locale: AdminLocale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(d);
}

type Reissue = {
  button: string; confirm: (name: string) => string; done: (name: string) => string;
  refused: string; failed: string; needReason: string;
};

// O19-L14e: "New set-up link" on a pending staff row.
export const reissueCopy: Record<AdminLocale, Reissue> = {
  en: {
    button: "New set-up link",
    confirm: (name) => `Make a new set-up link for ${name}? The old link stops working at once.`,
    done: (name) => `New set-up link made for ${name}. The old link no longer works.`,
    refused: "This account is already set up, disabled, or has changed. Reload the list.",
    failed: "The link could not be made. Try again.",
    needReason: "Write a reason first.",
  },
  ar: {
    button: "رابط إعداد جديد",
    confirm: (name) => `إنشاء رابط إعداد جديد لـ ${name}؟ سيتوقف الرابط القديم فورًا.`,
    done: (name) => `تم إنشاء رابط إعداد جديد لـ ${name}. الرابط القديم لم يعد يعمل.`,
    refused: "هذا الحساب مُعدّ بالفعل أو معطّل أو تغيّر. أعد تحميل القائمة.",
    failed: "تعذّر إنشاء الرابط. حاول مرة أخرى.",
    needReason: "اكتب السبب أولًا.",
  },
};

export const setupCopy: Record<AdminLocale, Setup> = {
  en: {
    title: "USAM staff set-up", language: "العربية",
    heading: "Set your passphrase",
    intro: "Choose a passphrase for your staff account. Use at least 14 characters.",
    passphrase: "Passphrase", hint: "At least 14 characters.", again: "Repeat the passphrase", submit: "Save passphrase", busy: "Saving…",
    short: "Use at least 14 characters.", mismatch: "The two passphrases are not the same.",
    invalid: "This setup link is not valid or has ended. Ask a Super Admin for a new one.",
    tooMany: "Too many tries. Wait a few minutes and try again.", failed: "Could not save. Try again.",
    done: "Your passphrase is saved. Sign in next. Admin and Super Admin accounts then set up two-step sign-in.",
    signIn: "Go to sign-in",
  },
  ar: {
    title: "إعداد حساب فريق USAM", language: "English",
    heading: "اختر عبارة المرور",
    intro: "اختر عبارة مرور لحسابك. استخدم 14 حرفًا على الأقل.",
    passphrase: "عبارة المرور", hint: "14 حرفًا على الأقل.", again: "أعد كتابة عبارة المرور", submit: "حفظ عبارة المرور", busy: "جارٍ الحفظ…",
    short: "استخدم 14 حرفًا على الأقل.", mismatch: "عبارتا المرور غير متطابقتين.",
    invalid: "رابط الإعداد غير صالح أو انتهى. اطلب رابطًا جديدًا من المدير العام.",
    tooMany: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.", failed: "تعذّر الحفظ. حاول مرة أخرى.",
    done: "تم حفظ عبارة المرور. سجّل الدخول الآن. حسابات المدير والمدير العام ستُعدّ بعدها تسجيل الدخول بخطوتين.",
    signIn: "الانتقال إلى تسجيل الدخول",
  },
};

// P6.7: reset MFA or passphrase of a set-up account.
export const staffResetCopy = {
  en: {
    mfa: "Reset two-step sign-in", passphrase: "Reset passphrase",
    confirmMfa: (n: string) => `Reset two-step sign-in for ${n}? Their code app and backup codes stop working. They set it up again at the next sign-in.`,
    confirmPass: (n: string) => `Reset the passphrase of ${n}? The old passphrase stops working. You get a one-time link to give them.`,
    person: "Person", change: "Change", mfaChange: "Two-step sign-in is set up again", passChange: "A new passphrase is set with a link",
    doneMfa: (n: string) => `Two-step sign-in was reset for ${n}. They are signed out everywhere.`,
    donePass: (n: string) => `Passphrase reset for ${n}. Give them this link. It works once, for 72 hours.`,
    refused: "This account cannot be reset now (yours, pending, disabled or changed). Reload the list.",
    failed: "The reset did not work. Try again.", hide: "Hide the link", confirm: "Reset", saving: "Resetting…", cancel: "Cancel",
  },
  ar: {
    mfa: "إعادة ضبط التحقق بخطوتين", passphrase: "إعادة ضبط كلمة المرور",
    confirmMfa: (n: string) => `إعادة ضبط التحقق بخطوتين لـ ${n}؟ يتوقف تطبيق الرموز والرموز الاحتياطية. يعيد الإعداد عند الدخول التالي.`,
    confirmPass: (n: string) => `إعادة ضبط كلمة مرور ${n}؟ تتوقف كلمة المرور القديمة. ستحصل على رابط لمرة واحدة تعطيه له.`,
    person: "الشخص", change: "التغيير", mfaChange: "يُعاد إعداد التحقق بخطوتين", passChange: "تُضبط كلمة مرور جديدة عبر رابط",
    doneMfa: (n: string) => `تمت إعادة ضبط التحقق بخطوتين لـ ${n}. خرج من كل الأجهزة.`,
    donePass: (n: string) => `تمت إعادة ضبط كلمة مرور ${n}. أعطه هذا الرابط. يعمل مرة واحدة خلال 72 ساعة.`,
    refused: "لا يمكن إعادة ضبط هذا الحساب الآن (حسابك أو معلّق أو معطّل أو تغيّر). أعد تحميل القائمة.",
    failed: "لم تنجح إعادة الضبط. حاول مرة أخرى.", hide: "إخفاء الرابط", confirm: "إعادة ضبط", saving: "جارٍ إعادة الضبط…", cancel: "إلغاء",
  },
} as const;
