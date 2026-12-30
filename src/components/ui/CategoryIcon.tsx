import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  PiggyBank,
  Plane,
  Shield,
  ShoppingBag,
  Smartphone,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

const ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  Utensils,
  Plane,
  Home,
  BookOpen,
  Film,
  Zap,
  Briefcase,
  Laptop,
  Tag,
  ShoppingBag,
  HeartPulse,
  Car,
  Coffee,
  Smartphone,
  Gift,
  Wallet,
  PiggyBank,
  TrendingUp,
  GraduationCap,
  Shield,
};

export function CategoryIcon({
  name,
  className = "h-4 w-4",
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} style={style} />;
}
