import {
  Bike,
  BookOpen,
  Coffee,
  Lamp,
  Package,
  Shirt,
  Smartphone,
  Ticket,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  Smartphone,
  BookOpen,
  Lamp,
  Bike,
  Shirt,
  Ticket,
  Coffee,
  Package,
};

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = icons[name] ?? Package;
  return <Icon className={className} strokeWidth={1.8} aria-hidden />;
}