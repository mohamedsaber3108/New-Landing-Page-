import { Baby, Blocks, BookOpen, Bot, BriefcaseBusiness, Building2, Compass, CreditCard, Languages, LifeBuoy, Rocket, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import type { DocsIcon } from "@/lib/docs/types";

const ICONS: Record<DocsIcon, LucideIcon> = {
  rocket: Rocket,
  book: BookOpen,
  briefcase: BriefcaseBusiness,
  blocks: Blocks,
  baby: Baby,
  languages: Languages,
  bot: Bot,
  card: CreditCard,
  shield: ShieldCheck,
  building: Building2,
  "life-buoy": LifeBuoy,
  compass: Compass,
  users: Users,
};

export function DocsIconView({ name, size = 16 }: { name: DocsIcon; size?: number }) {
  const Icon = ICONS[name];
  return <Icon size={size} aria-hidden="true" />;
}
