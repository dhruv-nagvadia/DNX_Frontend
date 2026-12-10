import {
  Stethoscope,
  Scissors,
  Dumbbell,
  GraduationCap,
  Wrench,
  Car,
  Briefcase,
  Camera,
  Store,
  UtensilsCrossed,
  Landmark,
  Boxes,
  Building2,
  ShoppingBasket,
  Pill,
  Shirt,
  Smartphone,
  Sofa,
  BookOpen,
  Sparkles,
  Cake,
  PawPrint,
  CarFront,
  Baby,
  BrickWall,
  Factory,
  Flower2,
  Hammer,
  KeyRound,
  Laptop,
  Plane,
  ShoppingBag,
  SprayCan,
  Tractor,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  healthcare: Stethoscope,
  beauty: Scissors,
  fitness: Dumbbell,
  education: GraduationCap,
  home: Wrench,
  automotive: Car,
  professional: Briefcase,
  events: Camera,
  retail: Store,
  food: UtensilsCrossed,
  government: Landmark,
  other: Boxes,
  grocery: ShoppingBasket,
  'pharmacy-store': Pill,
  fashion: Shirt,
  electronics: Smartphone,
  furniture: Sofa,
  'books-gifts': BookOpen,
  cosmetics: Sparkles,
  bakery: Cake,
  'pet-garden': PawPrint,
  'auto-parts': CarFront,
  construction: Hammer,
  'it-digital': Laptop,
  travel: Plane,
  rentals: KeyRound,
  cleaning: SprayCan,
  spiritual: Flower2,
  'religious-store': Flower2,
  childcare: Baby,
  'baby-kids': Baby,
  'agri-services': Tractor,
  'agri-store': Tractor,
  'sports-store': Trophy,
  'building-materials': BrickWall,
  industrial: Factory,
  'local-market': ShoppingBag,
  repair: Wrench,
  'pet-services': PawPrint,
  'beauty-store': Sparkles,
};

export interface CategoryIconProps {
  slug: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
  color?: string;
}

/** Renders the professional (Lucide) icon for a category slug. */
export function CategoryIcon({ slug, size = 22, strokeWidth = 2, className, color }: CategoryIconProps) {
  const Icon = ICONS[slug] ?? Building2;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} color={color} />;
}
