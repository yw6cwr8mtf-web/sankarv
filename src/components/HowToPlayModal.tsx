import { X } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const SECTIONS: Array<{ title: string; body: string }> = [
  {
    title: '١) أنشئ غرفة أو انضم إليها',
    body: 'شارك رمز الغرفة أو رابط الدعوة مع أصدقائك. يمكنك اللعب منفردًا أيضًا: فعّل «المحققين الآليين» وسيكملون فريقك حتى أربعة محققين.',
  },
  {
    title: '٢) شاهد موجز القضية',
    body: 'مسرح الجريمة أمامك بصرياً: بطاقة الضحية وبطاقات المشتبه بهم الأربعة (اضغط بطاقة لقراءة إفادتها). لكل محقق دور بقدرة خاصة: المحقق الرئيسي يمدد الوقت مرة، وخبير الأدلة يفحص أدلة الطب الشرعي مجانًا مرة كل جولة، والمحلل يفحص السجلات مجانًا ويتلقى تلميحات تناقض، والمستجوب يحصل على سؤال جاهز مجاني كل جولة.',
  },
  {
    title: '٣) حقق في 6 جولات',
    body: 'مسرح الجريمة يبقى أمامك كلوحة تفاعلية: الأدلة علامات «؟» نابضة على الصورة، اضغطها لفحصها فتُثبَّت كدبابيس بتعليق قصير (النص الكامل خلف زر «التفاصيل»). في كل جولة تظهر 3 أدلة جديدة ولديك نقاط تحقيق محدودة. من يكتشف دليلًا يحتفظ بتفاصيله حتى يشاركه. اضغط صورة أي مشتبه به لاستجوابه، وشارك ما تجده مع الفريق. مشاركة دليلك الأول كل جولة تعيد لك نقطة تحقيق، وتمنحك نقاطًا في لوحة الشرف.',
  },
  {
    title: '٤) راقب لوحة الأدلة',
    body: 'تربط لوحة الأدلة كل دليل مشترك بالمشتبه بهم الذين يذكرهم، لترى أين تتناقض الإفادات. ضع علامات اشتباهك الخاصة، وناقش الفريق في المحادثة.',
  },
  {
    title: '٥) اتهم قبل انتهاء الوقت',
    body: 'بعد الجولة السادسة يتهم كل محقق: من القاتل؟ ما الأداة؟ ما الدافع؟ الاتهام نهائي ولا يتغير. يفوز الفريق إذا أصاب نصف المحققين على الأقل في تحديد القاتل.',
  },
  {
    title: '٦) النقاط والجوائز',
    body: 'تكسب نقاطًا عن اكتشاف الأدلة ومشاركتها والاستجوابات المنتجة والاتهام الصحيح وسرعة الحسم. تُجمع نقاطك عبر القضايا المتتالية في الغرفة نفسها، وتُمنح ألقاب مثل «عين الصقر» و«روح الفريق» و«المحقق الأسرع».',
  },
];

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="كيفية اللعب"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-400/30 bg-stone-950 p-6 text-stone-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-black text-amber-300">كيفية اللعب — ملف الجريمة</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/20 p-2 text-stone-200 hover:bg-white/10"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4">
          {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-xl bg-white/5 p-4">
              <h3 className="mb-1 font-bold text-amber-200">{section.title}</h3>
              <p className="leading-relaxed text-stone-200">{section.body}</p>
            </section>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-amber-500 px-4 py-3 font-black text-stone-950 hover:bg-amber-400"
        >
          فهمت، لنبدأ التحقيق
        </button>
      </div>
    </div>
  );
}
