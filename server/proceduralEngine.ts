import type {
  CaseSecret,
  ClueSecret,
  GameDifficulty,
  SettingKey,
  SuspectSecret,
  TwistEvent,
} from '../src/shared/types';
import { repairCaseFairness } from './caseFairness';

interface VictimTemplate {
  name: string;
  title: string;
  bioHook: string;
}

interface SettingTemplate {
  key: SettingKey;
  locations: string[];
  descriptions: string[];
  victims: VictimTemplate[];
  weapons: Array<{ name: string; forensicTrace: string; causeOfDeath: string }>;
  motives: Array<{ name: string; recordEvidence: string }>;
  timeSlots: string[];
}

interface SuspectArchetype {
  name: string;
  title: string;
  age: number;
  relation: string;
  demeanor: string;
  avatarVariant: number;
  innocentSecret: string;
  guiltyAlibiClaim: string;
  innocentAlibiClaim: string;
  alibiHole: string;
}

const SETTINGS: Record<SettingKey, SettingTemplate> = {
  manor: {
    key: 'manor',
    locations: ['قصر الزمالك التاريخي', 'قصر المنيل المهجور', 'فيلا جاردن سيتي العتيقة'],
    descriptions: [
      'ليلة عاصفة انقطع فيها التيار الكهربائي لدقائق داخل قصر أثري يطل على النيل، بينما كانت الأبواب الخارجية موصدة من الداخل.',
      'أمسية مغلقة لفتح وصية عائلية داخل مكتبة القصر الفاخرة وسط مقتنيات نادرة ومراقبة أمنية معطّلة.',
    ],
    victims: [
      { name: 'سليمان باشا المنياوي', title: 'جامع تحف ومخطوطات نادرة', bioHook: 'كان يستعد لبيع مخطوطة تساوي ثروة' },
      { name: 'الدكتور فؤاد الشهابي', title: 'أستاذ آثار ومؤرخ', bioHook: 'هدّد بكشف تزييف في مجموعة القصر' },
      { name: 'ليلى هانم رأفت', title: 'مالكة دار المزادات', bioHook: 'غيّرت بنود وصيتها قبل الحفل بساعات' },
    ],
    weapons: [
      {
        name: 'سم الأكونيت في فنجان القهوة',
        forensicTrace: 'آثار قلويد نباتي نادر في رواسب الفنجان المكسور قرب المكتب.',
        causeOfDeath: 'تسمم حاد سريع المفعول',
      },
      {
        name: 'خنجر دمشقي أثري',
        forensicTrace: 'زاوية الطعنة تطابق نصلاً مزخرفاً مفقوداً من خزانة العرض الزجاجية.',
        causeOfDeath: 'طعنة نافذة في الصدر',
      },
      {
        name: 'تمثال برونزي ثقيل',
        forensicTrace: 'بقايا ألياف مخملية ودماء مجهرية على قاعدة تمثال مكسور.',
        causeOfDeath: 'ضربة قاتلة في مؤخرة الرأس',
      },
      {
        name: 'حبل ستائر حريري',
        forensicTrace: 'كدمات عنقية وخيوط حرير ذهبي عالقة بأظافر الضحية.',
        causeOfDeath: 'اختناق متعمد',
      },
    ],
    motives: [
      { name: 'إخفاء اختلاس مالي ضخم', recordEvidence: 'كشف حساب سري يثبت عجزاً بقيمة 4 ملايين جنيه وقعّت الضحية على تجميده.' },
      { name: 'الاستيلاء على الميراث والوصية', recordEvidence: 'مسودة وصية محروقة جزئياً في المدفأة تستبعد أحد الحضور تماماً.' },
      { name: 'إسكات فضيحة تزوير آثار', recordEvidence: 'تقرير فحص معملي يفضح استبدال قطع أصلية بأخرى مقلدة منذ عامين.' },
      { name: 'الانتقام لابتزاز قديم', recordEvidence: 'مظروف رسائل تهديد مخفي داخل درج سري يحمل توقيعاً مشفراً.' },
    ],
    timeSlots: ['11:20 مساءً', '12:05 بعد منتصف الليل', '10:45 مساءً'],
  },
  train: {
    key: 'train',
    locations: ['قطار الشرق السريع الليلي', 'قطار الصعيد الملكي الخاص', 'عربة الصالون في القطار العابر'],
    descriptions: [
      'رحلة ليلية فاخرة تقطع الصحراء وسط عاصفة رملية، وتوقّف القطار اضطرارياً عند محطة مهجورة لحظة اكتشاف الجريمة.',
      'عربة الدرجة الأولى المغلقة في قطار خاص يضم أربعة مسافرين فقط بين محطتين تفصلهما ساعات.',
    ],
    victims: [
      { name: 'مراد بيك العسال', title: 'صحفي استقصائي بارز', bioHook: 'كان يحمل حقيبة وثائق ستُنشر صباح الغد' },
      { name: 'نادر السيوفي', title: 'تاجر ألماس دولي', bioHook: 'أخفى جوهرة نادرة داخل مقصورته المغلقة' },
      { name: 'سهام كامل', title: 'مستشارة قانونية لشركة كبرى', bioHook: 'اكتشفت صفقة مشبوهة قبل صعودها القطار' },
    ],
    weapons: [
      {
        name: 'مخدر الكلوروفورم مع كتم الأنفاس',
        forensicTrace: 'منديل مبلل بمادة كيميائية متطايرة عُثر عليه أسفل مقعد الصالون.',
        causeOfDeath: 'اختناق كيميائي',
      },
      {
        name: 'سكين فضية من عربة الطعام',
        forensicTrace: 'نصل مفقود من طاقم المطبخ يحمل بصمات ممسوحة بعناية بقطعة قماش.',
        causeOfDeath: 'جرح غائر في الشريان السباتي',
      },
      {
        name: 'حقنة إنسولين بجرعة قاتلة',
        forensicTrace: 'أثر وخز دقيق خلف الأذن وغطاء إبرة مرمي في سلة الممر.',
        causeOfDeath: 'صدمة دوائية حادة',
      },
      {
        name: 'قضيب فولاذي لفرامل الطوارئ',
        forensicTrace: 'خدوش معدنية وزيت شحم صناعي متطابق مع قفازات ملطخة.',
        causeOfDeath: 'ارتجاج دماغي قاتل',
      },
    ],
    motives: [
      { name: 'منع نشر ملف فساد خطير', recordEvidence: 'مسودة مقال صحفي مفصّلة مختومة بعبارة "للنشر الفوري" في حقيبة الضحية.' },
      { name: 'سرقة ماسة نادرة لا تُقدّر بثمن', recordEvidence: 'إيصال خزنة القطار يكشف فتح الخزنة بالمفتاح الاحتياطي قبل التوقف بـ 10 دقائق.' },
      { name: 'تصفية حساب قديم من رحلة سابقة', recordEvidence: 'تذكرة قديمة وصورة ممزقة تثبت وجود الضحية في حادثة اختفاء سابقة.' },
      { name: 'الفرار من ديون وملاحقة قضائية', recordEvidence: 'برقية عاجلة تطالب الضحية بتسليم شيك الضمان عند الوصول.' },
    ],
    timeSlots: ['01:15 فجراً', '11:50 مساءً', '02:10 فجراً'],
  },
  yacht: {
    key: 'yacht',
    locations: ['يخت اللؤلؤة النيلي', 'اليخت الملكي في البحر الأحمر', 'مركب الباشا الذهبي'],
    descriptions: [
      'يخت فاخر راسٍ في عرض المياه الهادئة بعيداً عن الشاطئ؛ لا قوارب نجاة تحركت ولا أحد غادر المتن منذ الغروب.',
      'حفل عشاء خاص على متن يخت كلاسيكي تحوّل إلى مسرح جريمة حين انقطع اللاسلكي وغرقت القمرة الرئيسية في الظلام.',
    ],
    victims: [
      { name: 'شريف باشا البحراوي', title: 'مليونير ومالك أسطول شحن', bioHook: 'كان على وشك تسليم مفاتيح شركته لشخص غير متوقع' },
      { name: 'ياسمين الفقي', title: 'مصممة مجوهرات شهيرة', bioHook: 'اكتشفت سرقة تصاميمها قبيل الإبحار' },
      { name: 'اللواء متقاعد عادل ناصف', title: 'رئيس أمن سابق', bioHook: 'استدعى الجميع لكشف خائن قديم الليلة' },
    ],
    weapons: [
      {
        name: 'سم سمكة البخاخ في مشروب العشاء',
        forensicTrace: 'شلل عصبي حاد وبقايا سم بحري في الكأس الزرقاء المحطمة.',
        causeOfDeath: 'توقف تنفسي نتيجة سم بحري',
      },
      {
        name: 'رمح صيد معدني قصير',
        forensicTrace: 'تطابق قطر الجرح مع رأس رمح مفقود من مخزن الغوص السفلي.',
        causeOfDeath: 'إصابة نافذة في الظهر',
      },
      {
        name: 'بوصلة نحاسية ثقيلة',
        forensicTrace: 'زجاج البوصلة مهشم وبصمة جزئية من زيت المحركات على الحافة.',
        causeOfDeath: 'ضربة عنيفة على الصدغ',
      },
      {
        name: 'كابل كهربائي معرّى في الحوض',
        forensicTrace: 'حروق موضعية وآثار فصل متعمد لقاطع الحماية الرئيسي.',
        causeOfDeath: 'صعق كهربائي متعمد',
      },
    ],
    motives: [
      { name: 'الاستحواذ على صفقة الميناء الجديد', recordEvidence: 'عقد شراكة موقع بالأحرف الأولى يمنح المنافس الحصة الأكبر في حال وفاة الضحية.' },
      { name: 'التستر على تهريب عبر سفن الشحن', recordEvidence: 'سجل شحنات بحري مشفر يربط سفينة مفقودة بأحد ركاب اليخت.' },
      { name: 'الغدر بسبب خيانة عاطفية ومالية', recordEvidence: 'رسالة هاتفية محذوفة مسترجعة تتوعد الضحية بكشف الأسرار الليلة.' },
      { name: 'سرقة خزنة المجوهرات الخاصة', recordEvidence: 'مخطط تفصيلي لقمرة القيادة وموقع الخزنة مخبأ داخل حقيبة السفر.' },
    ],
    timeSlots: ['10:30 مساءً', '11:55 مساءً', '01:05 فجراً'],
  },
  museum: {
    key: 'museum',
    locations: ['متحف الآثار الملكي المغلق', 'قاعة المقتنيات النادرة بمتحف الجزيرة', 'جناح المومياوات الشرقي'],
    descriptions: [
      'متحف عريق أُغلقت أبوابه الحديدية بعد منتصف الليل لإقامة معاينة سرية لقطعة أثرية نادرة، قبل أن ينقطع التيار وتُسمع صرخة داخل القاعة الرئيسية.',
      'صالة عرض رخامية محاطة بتماثيل صامتة وكاميرات مراقبة أُعيد تشغيل شريطها في حلقة مفرغة لحظة وقوع الجريمة.',
    ],
    victims: [
      { name: 'الأستاذ رؤوف المنشاوي', title: 'كبير أمناء المتحف', bioHook: 'اكتشف اختفاء بردية ملكية قبل الإعلان العالمي بساعات' },
      { name: 'الدكتورة نادية السعدني', title: 'خبيرة ترميم الآثار', bioHook: 'رفضت التوقيع على شهادة أصالة لمجموعة مثيرة للجدل' },
      { name: 'جلال بيك توفيق', title: 'ممول البعثات الأثرية', bioHook: 'كان يحمل حقيبة تضم تقارير تهريب سرية' },
    ],
    weapons: [
      {
        name: 'لوح زجاجي مكسور من خزانة العرض',
        forensicTrace: 'شظايا زجاج مقسّى وبقايا قفازات قطنية بيضاء عالقة بقاعدة العرض.',
        causeOfDeath: 'نزيف حاد في العنق',
      },
      {
        name: 'مادة حفظ كيميائية سامة في زجاجة المياه',
        forensicTrace: 'مركب كيميائي خاص بمعمل الترميم تسبب في هبوط حاد بالدورة الدموية.',
        causeOfDeath: 'تسمم كيميائي معملي',
      },
      {
        name: 'صولجان برونزي أثري ثقيل',
        forensicTrace: 'انبعاج في الحافة البرونزية يطابق الإصابة وأثر طلاء معدني على شعر الضحية.',
        causeOfDeath: 'تهشم في الجمجمة',
      },
      {
        name: 'سلك تأمين فولاذي رفيع',
        forensicTrace: 'آثار شد قوية حول العنق وحزّ دقيق في السلك المقطوع من جهاز الإنذار.',
        causeOfDeath: 'اختناق سريع بسلك معدني',
      },
    ],
    motives: [
      { name: 'تبديل قطعة أصلية بأخرى مزيفة', recordEvidence: 'مذكرة معملية تؤكد أن التمثال المعروض مقلّد وأن النسخة الأصلية شُحنت للخارج.' },
      { name: 'سرقة بردية أثرية لا تُقدّر بثمن', recordEvidence: 'تقرير جمركي ممزق يشير إلى صفقة بيع سرية ستتم فجراً في الميناء.' },
      { name: 'منع فضيحة بيع مقتنيات الدولة', recordEvidence: 'تسجيل صوتي مقتطع يهدد فيه الضحية بتسليم المتورطين للنيابة صباحاً.' },
      { name: 'تصفية ثأر بعثة تنقيب قديمة', recordEvidence: 'صورة قديمة من موقع حفر مغلق وملاحظة تلوم الضحية على انهيار النفق.' },
    ],
    timeSlots: ['12:30 بعد منتصف الليل', '11:40 مساءً', '01:50 فجراً'],
  },
  hotel: {
    key: 'hotel',
    locations: ['فندق الواحة الصحراوي المعزول', 'فندق كتراكت القديم وقت العاصفة', 'نُزُل القصر الرملي المهجور'],
    descriptions: [
      'فندق أثري وسط الصحراء حاصرته عاصفة رملية عنيفة قطعت الطرق والاتصالات، بينما عُثر على جثة في الردهة المغلقة من الداخل.',
      'أمسية شتوية منعزلة في فندق تاريخي لا يقيم في جناحه الملكي سوى أربعة نزلاء يربطهم ماضٍ غامض.',
    ],
    victims: [
      { name: 'توفيق بيك السيوفي', title: 'قطب الفنادق والعقارات', bioHook: 'كان يستعد لبيع الفندق لطرف مجهول وتجريد الجميع من حصصهم' },
      { name: 'عايدة هانم رشدي', title: 'صاحبة أسرار المجتمع المخملي', bioHook: 'أرسلت دعوات غامضة للجميع تلوّح فيها بنشر مذكراتها' },
      { name: 'المحامي شوقي علام', title: 'مستشار الصفقات الكبرى', bioHook: 'أحضر معه الخزنة المحمولة التي تضم وثائق البراءة والإدانة' },
    ],
    weapons: [
      {
        name: 'إبرة مخدرة قوية في وسادة الأريكة',
        forensicTrace: 'أمبولة زجاجية محطمة تحت الأريكة تحتوي على مركب مهدئ بجرعة قاتلة.',
        causeOfDeath: 'توقف قلبي دوائي',
      },
      {
        name: 'شمعدان فضي ثقيل من الردهة',
        forensicTrace: 'بقايا شمع ذائب مع آثار دماء خفيفة تحت قاعدة الشمعدان الممسوحة.',
        causeOfDeath: 'ضربة قاسية خلف الأذن',
      },
      {
        name: 'سم نباتي في إبريق الشاي المغربي',
        forensicTrace: 'رواسب مرة في قاع الإبريق تختلف عن نكهة النعناع وتظهر بتركيز عالٍ في فنجان الضحية.',
        causeOfDeath: 'فشل تنفسي حاد بالسم',
      },
      {
        name: 'سكين فتح الرسائل النحاسي',
        forensicTrace: 'النصل المفقود من مكتب الاستقبال وُجد ملوثاً ومغروساً بين الرمال عند النافذة.',
        causeOfDeath: 'طعنة دقيقة في الصدر',
      },
    ],
    motives: [
      { name: 'الاستحواذ على صك ملكية الفندق', recordEvidence: 'عقد تنازل غير مؤرخ وُجد في الحقيبة مع قلم حبر مطابق لخط أحد النزلاء.' },
      { name: 'حرق مذكرات تفضح فضيحة كبرى', recordEvidence: 'رماد أوراق محترقة في المدفأة يحمل أرقام حسابات سرية خارج البلاد.' },
      { name: 'إخفاء جريمة اختفاء قديمة في الفندق', recordEvidence: 'سجل نزلاء من عام 1998 مقطوع الصفحة يربط الضحية بليلة العاصفة السابقة.' },
      { name: 'الهروب من إفلاس وشيك', recordEvidence: 'إنذار قضائي بالحجز على الممتلكات وصل بالبريد المسجل قبل العاصفة بساعة.' },
    ],
    timeSlots: ['10:55 مساءً', '12:40 بعد منتصف الليل', '02:05 فجراً'],
  },
  observatory: {
    key: 'observatory',
    locations: ['قبة المرصد الفلكي الجبلي', 'مرصد حلوان القديم أثناء الخسوف', 'برج الرصد الساحلي المعزول'],
    descriptions: [
      'مرصد فلكي حجري فوق قمة معزولة انقطعت عنه الكهرباء أثناء ذروة الخسوف القمري، ليُكتشف مصرع الضحية أسفل التلسكوب الرئيسي.',
      'ليلة رصد خاص لمجموعة صغيرة داخل قبة فولاذية دوّارة أُقفلت بوابتها من غرفة التحكم قبيل الحادث بدقائق.',
    ],
    victims: [
      { name: 'البروفيسور ممدوح زكي', title: 'عالم فلك وفيزياء تطبيقية', bioHook: 'اكتشف اختراقاً خطيراً في بيانات المشروع السري' },
      { name: 'المهندس رامي القاضي', title: 'مدير أبحاث الأقمار والتمويل', bioHook: 'هدّد بإلغاء تمويل الأبحاث وكشف تقارير مزورة' },
      { name: 'الدكتورة هالة الشريف', title: 'مؤرخة علوم ومستشارة وزارية', bioHook: 'جاءت للتحقيق في اختفاء ملفات حساسة من أرشيف المرصد' },
    ],
    weapons: [
      {
        name: 'ثقل موازنة حديدي من التلسكوب',
        forensicTrace: 'شحم تروس التلسكوب عالق بأطراف الجرح مع خدش حديث على عمود التثبيت.',
        causeOfDeath: 'إصابة قاتلة في الرأس',
      },
      {
        name: 'غاز أول أكسيد الكربون من غرفة المولد',
        forensicTrace: 'أنبوب مطاطي موصول خفية بفتحة التهوية المغلقة وشريط لاصق على الباب.',
        causeOfDeath: 'اختناق بغاز سام',
      },
      {
        name: 'مشرط مخبري حاد من غرفة العدسات',
        forensicTrace: 'جرح جراحي مستقيم وعبوة تعقيم فارغة قرب خزانة الخرائط.',
        causeOfDeath: 'نزيف شرياني حاد',
      },
      {
        name: 'تيار عالي الجهد من محول القبة',
        forensicTrace: 'سلك تأريض مفصول عمداً وقفاز عازل ملقى خلف لوحة المفاتيح.',
        causeOfDeath: 'صدمة كهربائية قاتلة',
      },
    ],
    motives: [
      { name: 'سرقة خوارزمية وأبحاث المشروع السري', recordEvidence: 'قرص تخزين مشفر مفقود وسجل نسخ للبيانات تم عند منتصف الليل.' },
      { name: 'التستر على تزوير نتائج التمويل', recordEvidence: 'كشف ميزانية يثبت تحويل مخصصات الأبحاث إلى شركة وهمية.' },
      { name: 'الانتقام لطرد ظالم من الأكاديمية', recordEvidence: 'رسالة فصل قديمة موقعة من الضحية مخبأة داخل غلاف أطلس النجوم.' },
      { name: 'منع الإبلاغ عن بيع معلومات لجهة منافسة', recordEvidence: 'شفرة إرسال لاسلكية غامضة سُجّلت من سطح المرصد قبل ساعة من الوفاة.' },
    ],
    timeSlots: ['11:10 مساءً', '12:25 بعد منتصف الليل', '01:35 فجراً'],
  },
};

const SUSPECT_POOL: SuspectArchetype[] = [
  {
    name: 'فريد الدسوقي',
    title: 'الشريك التجاري',
    age: 49,
    relation: 'شريك أعمال منذ 12 عاماً',
    demeanor: 'هادئ ومتحفظ بشكل مريب',
    avatarVariant: 0,
    innocentSecret: 'كان يتفاوض سراً مع منافس لبيع حصته دون علم الضحية.',
    guiltyAlibiClaim: 'كنت في الشرفة أدخن وحدي طوال تلك الساعة.',
    innocentAlibiClaim: 'كنت أراجع العقود في غرفتي وأرسلت بريداً إلكترونياً في تمام الوقت.',
    alibiHole: 'رماد سيجارته لم يُعثر عليه في الشرفة، بل وُجد حذاء موحل في الممر الخلفي يطابق مقاسه.',
  },
  {
    name: 'ليلى المنصوري',
    title: 'السكرتيرة الخاصة',
    age: 33,
    relation: 'مديرة أعمال الضحية ومخزن أسراره',
    demeanor: 'متوترة وتراقب ردود أفعال الجميع',
    avatarVariant: 1,
    innocentSecret: 'أخفت نسخة من ملف ضريبي لتحمي شقيقها من الملاحقة.',
    guiltyAlibiClaim: 'كنت أرتب الملفات في الطابق العلوي ولم أسمع أي ضجيج.',
    innocentAlibiClaim: 'كنت أتحدث هاتفياً مع المحامي من الغرفة المجاورة.',
    alibiHole: 'سجل المكالمات يثبت أن هاتفها كان مغلقاً لمدة 25 دقيقة وقت وقوع الجريمة.',
  },
  {
    name: 'الدكتور طارق زهران',
    title: 'الطبيب الشخصي',
    age: 44,
    relation: 'الطبيب المرافق منذ سنوات',
    demeanor: 'دقيق ومنطقي يتحدث بنبرة باردة',
    avatarVariant: 2,
    innocentSecret: 'كان يصرف للضحية مسكنات غير مرخصة مقابل أتعاب باهظة.',
    guiltyAlibiClaim: 'كنت في مقصورتي أقرأ مجلة طبية منذ العاشرة مساءً.',
    innocentAlibiClaim: 'كنت أفحص حقيبتي الطبية في الممر أمام غرفة الطعام.',
    alibiHole: 'مفاتيح خزنة الأدوية الخاصة به فُقدت ثم أُعيدت وعليها آثار دماء أو مادة غريبة.',
  },
  {
    name: 'نورين عبد العزيز',
    title: 'وريثة وخبيرة فنون',
    age: 29,
    relation: 'قريبة الضحية من الدرجة الثانية',
    demeanor: 'واثقة وساخرة رغم هول الموقف',
    avatarVariant: 3,
    innocentSecret: 'تغرق في ديون مقامرة سرية وتخشى الفضيحة أمام العائلة.',
    guiltyAlibiClaim: 'كنت ألتقط صوراً للمكان في الجانب البعيد.',
    innocentAlibiClaim: 'كنت أستمع للموسيقى بسماعات الرأس في الصالون الغربي.',
    alibiHole: 'كاميرا المراقبة المعطلة جزئياً التقطت طرف وشاحها الأحمر قرب مسرح الجريمة.',
  },
  {
    name: 'اللواء كمال حشمت',
    title: 'مستشار أمني',
    age: 57,
    relation: 'حارس الثقة القديم للضحية',
    demeanor: 'صارم وقليل الكلام',
    avatarVariant: 4,
    innocentSecret: 'تلقى رشوة لغض الطرف عن ثغرة أمنية في الشهر الماضي.',
    guiltyAlibiClaim: 'كنت أقوم بجولة تفقدية حول المداخل الخارجية.',
    innocentAlibiClaim: 'كنت عند غرفة المولدات أحاول إصلاح الإضاءة.',
    alibiHole: 'ساعة يده تحطمت وتوقفت عند دقيقة الوفاة نفسها أثناء شجار قصير.',
  },
  {
    name: 'سلمى الشاذلي',
    title: 'صحفية ومؤلفة',
    age: 36,
    relation: 'تكتب سيرة الضحية الذاتية',
    demeanor: 'فضولية وتطرح أسئلة أكثر مما تجيب',
    avatarVariant: 1,
    innocentSecret: 'كانت تسجل حوارات الضحية خفية لنشر كتاب مثير للجدل.',
    guiltyAlibiClaim: 'كنت أدون ملاحظاتي في الرواق المظلم.',
    innocentAlibiClaim: 'كنت في المكتبة أبحث عن أرشيف الصحف القديمة.',
    alibiHole: 'مسجل الصوت الخاص بها يحتوي على 12 ثانية محذوفة في اللحظة الحاسمة.',
  },
  {
    name: 'هشام البلتاجي',
    title: 'مهندس صيانة ومعدات',
    age: 41,
    relation: 'مشرف الصيانة والأنظمة',
    demeanor: 'عملي لكنه يتهرب من النظر في العيون',
    avatarVariant: 0,
    innocentSecret: 'استبدل قطعاً أصلية بأخرى رخيصة وربح الفارق المالي.',
    guiltyAlibiClaim: 'كنت في غرفة التحكم أفحص لوحة الكهرباء.',
    innocentAlibiClaim: 'كنت أصلح قفل النافذة في الممر الشرقي.',
    alibiHole: 'هو الوحيد الذي يملك شفرة تعطيل الإنذار، وقد استخدمت قبل الجريمة بـ 3 دقائق.',
  },
  {
    name: 'ماجدولين رزق',
    title: 'عازفة ومغنية أوبرا',
    age: 38,
    relation: 'ضيفة شرف وصديقة قديمة',
    demeanor: 'درامية وسريعة الانفعال',
    avatarVariant: 3,
    innocentSecret: 'كانت على علاقة سرية بأحد الخصوم اللدودين للضحية.',
    guiltyAlibiClaim: 'كنت أتدرب على المقطوعة الموسيقية في غرفتي.',
    innocentAlibiClaim: 'كنت أحتسي الشاي في الشرفة المطلة على الساحة.',
    alibiHole: 'أحد الحضور أكد أن الغرفة كانت صامتة تماماً خلال وقت الجريمة.',
  },
];

function pickRandom<T>(arr: T[], randomFn: () => number): T {
  return arr[Math.floor(randomFn() * arr.length)];
}

function shuffle<T>(arr: T[], randomFn: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateProceduralCase(
  settingKey: SettingKey,
  previousSignatures: Set<string> = new Set(),
  randomFn: () => number = Math.random,
  difficulty: GameDifficulty = 'classic'
): CaseSecret {
  const tpl = SETTINGS[settingKey];

  let location = pickRandom(tpl.locations, randomFn);
  let victim = pickRandom(tpl.victims, randomFn);
  let shuffledSuspects = shuffle(SUSPECT_POOL, randomFn).slice(0, 4);
  let culpritIdx = Math.floor(randomFn() * 4);
  let weaponPool = shuffle(tpl.weapons, randomFn);
  let motivePool = shuffle(tpl.motives, randomFn);

  // Avoid repeating recent victim + culprit + location combos
  for (let attempt = 0; attempt < 8; attempt++) {
    const sig = `${location}|${victim.name}|${shuffledSuspects[culpritIdx].name}`;
    if (!previousSignatures.has(sig)) break;
    location = pickRandom(tpl.locations, randomFn);
    victim = pickRandom(tpl.victims, randomFn);
    shuffledSuspects = shuffle(SUSPECT_POOL, randomFn).slice(0, 4);
    culpritIdx = Math.floor(randomFn() * 4);
    weaponPool = shuffle(tpl.weapons, randomFn);
    motivePool = shuffle(tpl.motives, randomFn);
  }

  const trueWeaponObj = weaponPool[0];
  const trueMotiveObj = motivePool[0];
  const timeOfDeath = pickRandom(tpl.timeSlots, randomFn);
  const settingDesc = pickRandom(tpl.descriptions, randomFn);
  const caseNumber = `CASE-${Math.floor(1000 + randomFn() * 9000)}`;

  const suspects: SuspectSecret[] = shuffledSuspects.map((arch, idx) => {
    const isCulprit = idx === culpritIdx;
    const alibi = isCulprit ? arch.guiltyAlibiClaim : arch.innocentAlibiClaim;
    const secret = isCulprit
      ? `هو الجاني الحقيقي؛ خطط للجريمة بدافع (${trueMotiveObj.name}) مستخدماً (${trueWeaponObj.name}).`
      : arch.innocentSecret;

    return {
      id: `suspect-${idx + 1}`,
      name: arch.name,
      title: arch.title,
      age: arch.age,
      relationToVictim: arch.relation,
      alibi,
      demeanor: arch.demeanor,
      avatarVariant: arch.avatarVariant,
      suggestedQuestions: [
        `أين كنت تحديداً عند الساعة ${timeOfDeath}؟`,
        `ما طبيعة خلافك الأخير مع ${victim.name}؟`,
        `هل لاحظت شيئاً مريباً قرب مسرح الجريمة؟`,
      ],
      secret,
      motive: isCulprit ? trueMotiveObj.name : motivePool[(idx + 1) % motivePool.length].name,
      isCulprit,
      presetAnswers: isCulprit
        ? [
            `أقسم أنني لم أقترب من المكان! ${arch.guiltyAlibiClaim} لا أعرف كيف توصلتم لغير ذلك.`,
            `علاقتنا كانت مهنية تماماً، نعم حدث نقاش حاد قبل يومين لكنه انتهى في حينه.`,
            `ربما كان أحدهم يحاول إبعاد الشبهات عنه وزرع أدلة ضدي!`,
          ]
        : [
            `كما ذكرت للمحققين: ${arch.innocentAlibiClaim} لم أغادر موقعي لحظة واحدة.`,
            `سأعترف بشيء واحد كي لا أُتهم بالقتل: ${arch.innocentSecret} لكن يدي لم تتلطخ بالدم.`,
            `انتبهوا جيداً إلى ${shuffledSuspects[culpritIdx].name}، فقد بدا متوتراً للغاية قبل انقطاع النور!`,
          ],
    };
  });

  const culprit = suspects[culpritIdx];
  const innocent1 = suspects[(culpritIdx + 1) % 4];
  const innocent2 = suspects[(culpritIdx + 2) % 4];
  const innocent3 = suspects[(culpritIdx + 3) % 4];
  const redHerringWeapon = weaponPool[1];
  const redHerringMotive = motivePool[1];

  const culpritArch = shuffledSuspects[culpritIdx];

  // Title/twist variants keep repeated procedural cases from feeling identical.
  const v = (options: string[]) => pickRandom(options, randomFn);
  const titles = {
    forensic1: v(['تقرير الفحص الشرعي الأولي', 'المعاينة الجنائية الأولى', 'نتائج التشريح المبدئية']),
    note: v(['ملاحظة مكتوبة بخط متعجل', 'ورقة مطوية في جيب الضحية', 'رسالة قصيرة بخط الضحية']),
    clock: v(['تحقيق في ساعة المكان وكاميرا الممر', 'مراجعة توقيت الكاميرات', 'خلل في سجل التوقيت']),
    vault: v(['ملف دافع مزدوج في الخزنة', 'وثيقتان متناقضتان في الخزنة', 'أوراق الخزنة الجانبية']),
    blackmail: v(['قائمة الابتزاز السرية للضحية', 'ملف الضغوط السرية', 'سجل الابتزاز الخفي']),
    decoy: v(['آثار تمويه على أداة الجريمة', 'بصمات مضللة على الأداة', 'تمويه مخبري مكشوف']),
    planted: v(['كشف دليل مزروع لتوريط بريء', 'دليل ملفق ضد بريء', 'تلاعب بالأدلة بعد الوفاة']),
    motiveOrigin: v(['أصل الدافع الحقيقي قبل الحادث', 'جذور الدافع الخفي', 'مراسلات تكشف الدافع']),
    fingerprints: v(['تضارب البصمات في الغرفة المغلقة', 'بصمتان في الغرفة المغلقة', 'أثرا يدين متناقضان']),
    movement: v(['خريطة حركة المشتبه بهم أثناء الظلام', 'إعادة تمثيل مسارات الليلة', 'من كان أين وقت الظلام؟']),
    weaponTrace: v(['أثر مادي يضيق الخناق على الأداة', 'بقايا الأداة الحقيقية', 'خيط مادي نحو الأداة']),
    burnt: v(['وثيقة محترقة جزئياً في اللحظات الأخيرة', 'ورقة نصف محترقة', 'سطور نجت من النار']),
    secondPrint: v(['لغز البصمة الثانية غير المكتملة', 'أثر يد ثانية مجهولة', 'البصمة الناقصة الأخيرة']),
    missing: v(['الدقائق الخمس المفقودة من التسجيل', 'فجوة في شريط المراقبة', 'الدقائق المحذوفة من السجل']),
  };

  const clues: ClueSecret[] = [
    // Round 1 Clues (3) - Opening crime + deceptive lead
    {
      id: 'clue-1',
      title: titles.forensic1,
      category: 'forensic',
      locationHint: 'طاولة الطب الشرعي',
      roundAvailable: 1,
      detail: `أشار الفحص المبدئي إلى وقوع الوفاة قرابة ${timeOfDeath}، مع آثار متضاربة توحي باستخدام (${redHerringWeapon.name}) أو (${trueWeaponObj.name}).`,
    },
    {
      id: 'clue-2',
      title: titles.note,
      category: 'scene',
      locationHint: 'جيب معطف الضحية',
      roundAvailable: 1,
      detail: `ورقة مطوية كتب عليها ${victim.name}: "موعدنا الحاسم الليلة، أحدكم يخدع الجميع ولن أصمت بعد الآن".`,
    },
    {
      id: 'clue-3',
      title: `خيط أولي مريب ضد ${innocent1.name}`,
      category: 'records',
      locationHint: 'سجل الدخول والخروج',
      roundAvailable: 1,
      detail: `تُظهر الملاحظات الأولية وجود ${innocent1.name} قرب القاعة قبل انقطاع النور، كما شُوهد يخفي وثيقة متوتراً.`,
    },
    // Round 2 Clues (3) - Alibi manipulation & competing motive
    {
      id: 'clue-4',
      title: titles.clock,
      category: 'scene',
      locationHint: 'لوحة التحكم الزمنية',
      roundAvailable: 2,
      detail: `اتضح وجود تلاعب بمقدار 15 دقيقة في التوقيت؛ ما يضرب مصداقية حجة غياب ${innocent2.name} وكذلك يثير الريبة حول صاحب الأثر المجهول الذي تحرك أثناء الظلام.`,
    },
    {
      id: 'clue-5',
      title: titles.vault,
      category: 'records',
      locationHint: 'الخزنة الجانبية',
      roundAvailable: 2,
      detail: `عُثر على وثيقتين: إحداهما تشير إلى (${redHerringMotive.name}) وتخص ${innocent2.name}، والأخرى تمهّد لدافع (${trueMotiveObj.name}).`,
    },
    {
      id: 'clue-6',
      title: `انكشاف السر الجانبي لـ ${innocent1.name}`,
      category: 'forensic',
      locationHint: 'غرفة الضيوف',
      roundAvailable: 2,
      detail: `اعترفت السجلات بأن سر ${innocent1.name} الحقيقي هو: ${innocent1.secret}، ما يفسر توتره دون أن يحسم براءته الكاملة بعد.`,
    },
    // Round 3 Clues (3) - Blackmail & misleading weapon reversal
    {
      id: 'clue-7',
      title: titles.blackmail,
      category: 'records',
      locationHint: 'بطانة الحقيبة السرية',
      roundAvailable: 3,
      detail: `تثبت الملفات السرية تورط الضحية (${victim.name}) في ابتزاز ${innocent2.name} و${innocent3.name} و${culprit.name} معاً، ما يعني أن أكثر من شخص كان لديه دافع قاتل الليلة!`,
    },
    {
      id: 'clue-8',
      title: titles.decoy,
      category: 'forensic',
      locationHint: 'مختبر السموم والأنسجة',
      roundAvailable: 3,
      detail: `اكتشف المختبر أن الآثار المرتبطة بـ (${redHerringWeapon.name}) كانت مجرد تمويه سطحي، بينما السبب الفعلي يطابق (${trueWeaponObj.causeOfDeath}): ${trueWeaponObj.forensicTrace}`,
    },
    {
      id: 'clue-9',
      title: `شهادة مفاجئة ضد ${innocent3.name}`,
      category: 'scene',
      locationHint: 'الرواق الخلفي',
      roundAvailable: 3,
      detail: `أكد شاهد عيان سماع همس متوتر لصوت يشبه صوت ${innocent3.name} قرب الغرفة المغلقة قبل الصرخة بدقائق.`,
    },
    // Round 4 Clues (3) - Planted evidence & betrayal twist
    {
      id: 'clue-10',
      title: titles.planted,
      category: 'forensic',
      locationHint: 'فحص البصمات المجهرية',
      roundAvailable: 4,
      detail: `أثبت الفحص المجهري أن الدليل المنسوب إلى ${innocent2.name} زُرع بعد الوفاة بعشر دقائق ليكون كبش فداء؛ الحقيقي يخفي (${innocent2.secret}). وسجل الدخول يثبت أن ${innocent2.name} كان بعيدًا عن مسرح الجريمة وقت الزرع، بما يستبعد تورطه في القتل.`,
    },
    {
      id: 'clue-11',
      title: 'ثغرة قاتلة في رواية أحد المشتبهين',
      category: 'scene',
      locationHint: 'محيط مسرح الجريمة',
      roundAvailable: 4,
      detail: `بمراجعة خطوات المشتبه بهم بعد كشف تلاعب الساعة تبيّن تناقض خطير حول ${culprit.name}: ${culpritArch.alibiHole}`,
    },
    {
      id: 'clue-12',
      title: titles.motiveOrigin,
      category: 'records',
      locationHint: 'المراسلات المؤرشفة',
      roundAvailable: 4,
      detail: `${trueMotiveObj.recordEvidence} وقد عُثر على مسودة رد غاضب تطابق أسلوب صاحب الأثر الذي تكرر في السجلات رغم إنكاره التام، ويشير السجل بوضوح إلى دافع «${trueMotiveObj.name}».`,
    },
    // Round 5 Clues (3) - Shocking reversal & conflicting fingerprints
    {
      id: 'clue-13',
      title: titles.fingerprints,
      category: 'forensic',
      locationHint: 'مقبض الباب الداخلي',
      roundAvailable: 5,
      detail: `المفاجأة الصادمة: رُفعت بصمتان من داخل الغرفة—إحداهما تخص ${innocent3.name} الذي دخل لسرقة أمر شخصي، والأخرى ممسوحة جزئياً تترك الشك مفتوحاً بينه وبين صاحب البصمة الممسوحة!`,
    },
    {
      id: 'clue-14',
      title: titles.movement,
      category: 'scene',
      locationHint: 'مخطط الممرات',
      roundAvailable: 5,
      detail: `إعادة تمثيل المسار تثبت أن ${innocent3.name} وصل بعد فوات الأوان بسبب (${innocent3.secret})، بينما أتيحت الفرصة كاملة لـ ${culprit.name}. وأكدت الكاميرا أن ${innocent3.name} دخل بعد الوفاة، بما يستبعد تورطه في القتل.`,
    },
    {
      id: 'clue-15',
      title: titles.weaponTrace,
      category: 'forensic',
      locationHint: 'حقيبة الأدوات / المخزن',
      roundAvailable: 5,
      detail: `عُثر على بقايا تتطابق بدقة مع (${trueWeaponObj.name}) مخبأة قرب طريق خروج استخدمه صاحب البصمة الممسوحة، لكنها نظّفت بمحلول كيميائي أتلف نصف البصمة.`,
    },
    // Round 6 Clues (3) - Final lingering doubt & incomplete truth
    {
      id: 'clue-16',
      title: titles.burnt,
      category: 'records',
      locationHint: 'سلة الرماد / الموقد',
      roundAvailable: 6,
      detail: `احترق السطر الأخير الذي يحمل التوقيع قبل وصولكم، لكن السطور المتبقية ترجّح دافع (${trueMotiveObj.name}) وتربطه بخلاف حاد مع الضحية. كما أثبت سجل الدخول أن ${innocent1.name} كان بعيدًا عن مسرح الجريمة وقت الوفاة، بما يستبعد تورطه.`,
    },
    {
      id: 'clue-17',
      title: titles.secondPrint,
      category: 'forensic',
      locationHint: 'التقرير المعملي الختامي',
      roundAvailable: 6,
      detail: `التحليل النهائي يثبت استخدام (${trueWeaponObj.name})، لكنه يسجل أثراً ليد ثانية مجهولة لم تُطابق أحداً بالكامل—فهل نفّذ ${culprit.name} الجريمة وحده أم تواطأ معه شريك من الظل؟`,
    },
    {
      id: 'clue-18',
      title: titles.missing,
      category: 'scene',
      locationHint: 'شريط المراقبة / السجل الليلي',
      roundAvailable: 6,
      detail: `انقطعت الدقائق الخمس الحاسمة تماماً؛ المعطيات ترجّح كذب ${culprit.name} في (${culprit.alibi})، لكن غياب الشاهد المباشر يبقي هامش شك مقلقاً حتى لحظة الحكم.`,
    },
  ];

  // Difficulty flavour: relaxed adds explicit deduction aids, hard strengthens red herrings.
  if (difficulty === 'relaxed') {
    clues[10].detail += ' ملحوظة تحقيق: قارنوا هذا التناقض بحجج غياب المشتبه بهم الأربعة وستضيق الدائرة كثيرًا.';
    clues[13].detail += ' ملحوظة تحقيق: من أتيحت له الفرصة الكاملة أثناء الظلام هو محور الشك الآن.';
    clues[16].detail += ' ملحوظة تحقيق: الأداة والدافع والفرصة اجتمعت الآن حول شخص واحد.';
  } else if (difficulty === 'hard') {
    clues[2].detail += ` كما وُجدت بصمة حديثة لـ ${innocent1.name} على مقبض باب القاعة، ما يجعله المشتبه الأول ظاهريًا.`;
    clues[10].detail = clues[10].detail.replace(culprit.name, 'أحد المشتبه بهم');
  }

  const twists: TwistEvent[] = [
    {
      round: 1,
      title: v(['صدمة البداية: مسرح جريمة معدّل', 'بداية مضللة: مسرح جريمة مرتب بعناية', 'أول خيط: غرفة مغلقة من الداخل']),
      description: `تكتشفون فور المعاينة في ${location} أن باب القاعة أُغلق من الداخل بطريقة مصطنعة وأن التوقيت الظاهري للوفاة قد لا يكون حقيقياً!`,
    },
    {
      round: 2,
      title: v(['انقلاب خطير: تزييف الساعات وحجج الغياب', 'خمس عشرة دقيقة مسروقة', 'الساعة تكذب: حجج الغياب تنهار']),
      description: `أبلغ خبير الأدلة عن تقديم ساعة المكان بمقدار 15 دقيقة كاملة، ما ينسف حجج الغياب البريئة ويشعل الشك في أكثر من مشتبه به في وقت واحد.`,
    },
    {
      round: 3,
      title: 'زلزال في القصة: الضحية وراء الابتزاز والأداة تمويه!',
      description: `انكشف ملف يثبت تورط الضحية (${victim.name}) في ابتزاز ثلاثة من الحضور الليلة، كما اتضح أن آثار الجريمة الظاهرية وُضعت لإخفاء أداة القتل الحقيقية!`,
    },
    {
      round: 4,
      title: v(['تويست عنيف: مؤامرة تلفيق ودليل مزروع', 'كبش فداء: دليل زُرع بعد الوفاة', 'القاتل يلاعب التحقيق']),
      description: `تأكّد المختبر من زرع دليل مادي عمداً بعد الوفاة لتوريط ${innocent2.name} ككبش فداء—ما يعني أن الجاني الحقيقي يتلاعب بالتحقيق عن قرب!`,
    },
    {
      round: 5,
      title: 'انقلاب جذري: بصمتان متضاربتان في الغرفة المغلقة',
      description: `ظهرت بصمات لشخصين مختلفين عند باب الغرفة المغلقة وثبت وجود ${innocent3.name} سراً قرب المكان، ما يقلب المشتبه الرئيسي رأساً على عقب!`,
    },
    {
      round: 6,
      title: v(['الشك القاتل: احتراق الخيط الحاسم وغياب اليقين الكامل', 'الدقائق المفقودة: شك أخير قبل الحكم', 'خيط محترق وشريك محتمل']),
      description: `في اللحظة الأخيرة ضاعت الدقائق الخمس الحاسمة من السجل واحترقت وثيقة التوقيع؛ الأدلة المتراكمة تحسم هوية القاتل وأداته ودافعه، لكن احتمال وجود شريك خفي يبقى لغزًا جانبيًا لا يغيّر الحكم.`,
    },
  ];

  const fullSolution = `تشير القرائن المرجّحة إلى أن ${culprit.name} (${culprit.title}) هو من نفّذ الجريمة في ${location} عند الساعة ${timeOfDeath} مستخدماً (${trueWeaponObj.name}) بدافع (${trueMotiveObj.name})، محاولاً التمويه بادعاء (${culprit.alibi}) وزرع أدلة لتضليل الفريق.`;

  const unresolvedDoubt = `رغم ترجيح إدانة ${culprit.name} بأغلبية الأدلة، لم تُكشف الحقيقة الكاملة بنسبة 100%: الدقائق الخمس المفقودة والجزء المحترق من الوثيقة وبصمة اليد الثانية غير المكتملة تُبقي تساؤلاً مفتوحاً حول ما إذا كان ${culprit.name} قد تصرف بمفرده أم تلقى مساعدة صامتة من شريك داخل ${location}.`;

  return repairCaseFairness({
    caseNumber,
    title: `جريمة في ${location}`,
    settingKey,
    settingDescription: `${settingDesc} (${location}).`,
    victimName: victim.name,
    victimTitle: victim.title,
    timeOfDeath,
    causeOfDeath: trueWeaponObj.causeOfDeath,
    openingSummary: `عُثر على ${victim.name} (${victim.title}) جثة هامدة في ${location}. ${victim.bioHook}، والآن المشتبه بهم الأربعة محاصرون وسط شبكة من الخداع والتضليل.`,
    suspects,
    clues,
    candidateWeapons: weaponPool.map((w) => w.name),
    candidateMotives: motivePool.map((m) => m.name),
    twists,
    culpritId: culprit.id,
    trueWeapon: trueWeaponObj.name,
    trueMotive: trueMotiveObj.name,
    fullSolution,
    unresolvedDoubt,
  });
}

export function answerProceduralInterrogation(
  suspect: SuspectSecret,
  question: string,
  presetIndex?: number
): string {
  if (
    typeof presetIndex === 'number' &&
    presetIndex >= 0 &&
    presetIndex < suspect.presetAnswers.length
  ) {
    return suspect.presetAnswers[presetIndex];
  }

  const q = question.trim();
  if (q.includes('أين') || q.includes('فين') || q.includes('وقت') || q.includes('ساعة')) {
    return suspect.isCulprit
      ? `قلت لكم بوضوح: ${suspect.alibi}. لماذا تعيدون نفس السؤال وكأنكم تبحثون عن شماعة؟`
      : `كنت في مكاني المحدد: ${suspect.alibi}. يمكنك التحقق من بقية الأدلة.`;
  }
  if (q.includes('سبب') || q.includes('خلاف') || q.includes('دافع') || q.includes('مال') || q.includes('فلوس')) {
    return suspect.isCulprit
      ? `لا يوجد أي دافع يدفعني لارتكاب جريمة! أعتقد أنكم تلاحقون خيوطاً وهمية.`
      : `لأكون صريحاً معك، لدي سر صغير أخفيته خوفاً من الفضيحة (${suspect.secret})، لكنه لا يبرر القتل أبداً.`;
  }
  if (q.includes('أداة') || q.includes('سم') || q.includes('سلاح') || q.includes('قتل')) {
    return suspect.isCulprit
      ? `لم ألمس أي أداة جريمة! من يتهمني عليه أن يقدم دليلاً مادياً قاطعاً.`
      : `لم أرَ الأداة بنفسي، لكن تصرفات أحد الموجودين هنا كانت مريبة قبل انقطاع الإضاءة.`;
  }

  return suspect.isCulprit
    ? `تلك مجرد تكهنات لا أساس لها. ${suspect.alibi} ولن أضيف كلمة أخرى دون محامٍ.`
    : `صدقني يا حضرة المحقق، أنا بريء تماماً من دمه، كل ما يشغلني كان (${suspect.secret}).`;
}
