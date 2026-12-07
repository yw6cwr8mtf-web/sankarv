import {
  Anchor,
  BookOpen,
  Briefcase,
  Cable,
  Camera,
  ChefHat,
  ClipboardList,
  Coins,
  Crosshair,
  EyeOff,
  FileText,
  Fingerprint,
  Flame,
  FlaskConical,
  Gem,
  Hammer,
  Landmark,
  MapPin,
  Music,
  Newspaper,
  Palette,
  PenLine,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  Slice,
  Stethoscope,
  Syringe,
  Target,
  Telescope,
  TrendingUp,
  User,
  Wine,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ClueCategory } from '../shared/types';

export const CATEGORY_ICONS: Record<ClueCategory, LucideIcon> = {
  scene: MapPin,
  forensic: Fingerprint,
  records: FileText,
};

export const CATEGORY_LABELS_SHORT: Record<ClueCategory, string> = {
  scene: 'المسرح',
  forensic: 'جنائي',
  records: 'سجلات',
};

function pickByKeywords(text: string, rules: [string[], LucideIcon][], fallback: LucideIcon): LucideIcon {
  for (const [keywords, icon] of rules) {
    if (keywords.some((k) => text.includes(k))) return icon;
  }
  return fallback;
}

export function professionIcon(title: string): LucideIcon {
  return pickByKeywords(
    title,
    [
      [['طبيب', 'طبيبة', 'ممرض', 'ممرضة', 'غوص'], Stethoscope],
      [['محامي', 'محامية', 'قانون', 'قضائي', 'عدل'], Scale],
      [['مهندس', 'مهندسة', 'صيانة', 'مولدات', 'اتصالات', 'محركات'], Wrench],
      [['صحفي', 'صحفية', 'إعلام'], Newspaper],
      [['تاجر', 'تاجرة', 'ألماس', 'مجوهرات', 'لؤلؤ', 'ذهب', 'عملات'], Gem],
      [['عالم', 'عالمة', 'فلك', 'باحث', 'باحثة', 'مصريات', 'أقمار'], Telescope],
      [['قبطان', 'بحري', 'بحرية', 'ملاحية', 'موانئ', 'أسطول', 'سفن'], Anchor],
      [['طاهي', 'طاهية', 'شيف', 'مطبخ'], ChefHat],
      [['عازف', 'عازفة', 'مغني', 'مغنية', 'أوبرا', 'بيانو', 'عود'], Music],
      [['مصور', 'مصورة', 'توثيق'], Camera],
      [['كاتب', 'كاتبة', 'مؤلف', 'مؤلفة', 'روايات', 'مذكرات', 'سيرة'], PenLine],
      [['مستثمر', 'مستثمرة', 'ممول', 'ممولة', 'مصرفي', 'أسهم', 'أعمال'], TrendingUp],
      [['ضابط', 'ضابطة', 'أمن', 'مفتش', 'مفتشة', 'جمارك'], Shield],
      [['فنان', 'فنانة', 'نحات', 'نحاتة', 'مصمم', 'مصممة', 'ديكور'], Palette],
      [['مؤرخ', 'مؤرخة', 'أرشيف', 'مكتبة', 'مخطوطات', 'برديات', 'متحف', 'آثار', 'ترميم', 'معروضات'], Landmark],
      [['محاسب', 'محاسبة', 'سكرتير', 'سكرتيرة', 'أمين', 'أمينة', 'مدير', 'مديرة', 'منظم', 'منظمة', 'وكيل', 'وكيلة', 'مستشار', 'مستشارة'], ClipboardList],
      [['مليونير', 'ملياردير', 'قطب', 'مالك', 'مالكة', 'صاحب', 'صاحبة', 'وريث', 'وريثة'], Briefcase],
      [['كيميائي', 'مختبر', 'عدسات', 'بصريات'], FlaskConical],
    ],
    User,
  );
}

export function weaponIcon(weapon: string): LucideIcon {
  return pickByKeywords(
    weapon,
    [
      [['حقن', 'إبرة', 'دواء'], Syringe],
      [['سم', 'سيانيد', 'زرنيخ', 'مبيد', 'غاز'], FlaskConical],
      [['سكين', 'خنجر', 'مشرط', 'سيف', 'منشار', 'زجاج', 'نصل'], Slice],
      [['خنق', 'حبل', 'سلك', 'حزام', 'سلسلة', 'وسادة', 'منشفة'], Cable],
      [['ضربة', 'ثقل', 'مفتاح', 'مصباح', 'تمثال', 'لوح', 'قضيب', 'مجداف', 'خطاف', 'شمعدان'], Hammer],
      [['كأس', 'زجاجة', 'شمبين', 'قهوة', 'شاي', 'عصير', 'كوكتيل'], Wine],
      [['حريق', 'مشتعل', 'نار'], Flame],
    ],
    Crosshair,
  );
}

export function motiveIcon(motive: string): LucideIcon {
  return pickByKeywords(
    motive,
    [
      [['ميراث', 'وصية', 'ثروة', 'مال', 'أسهم', 'عقار', 'صفقة', 'استيلاء'], Coins],
      [['انتقام', 'ثأر', 'تصفية'], Flame],
      [['إخفاء', 'تستر', 'سر', 'حماية'], EyeOff],
      [['ابتزاز', 'إسكات', 'فضيحة'], ShieldAlert],
      [['سرقة', 'ماسة', 'بردية', 'مخطوطة'], Gem],
      [['هروب', 'ديون', 'إفلاس'], Target],
      [['منع', 'كشف', 'نشر'], FileText],
      [['إقصاء', 'منافس'], Crosshair],
      [['تزوير'], PenLine],
      [['أبحاث', 'علمي', 'تمويل'], BookOpen],
    ],
    Target,
  );
}

export function categoryIcon(category: ClueCategory): LucideIcon {
  return CATEGORY_ICONS[category];
}
