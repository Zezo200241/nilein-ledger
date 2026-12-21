# المهارة الأولى — نظام التصميم والألوان (`tokens.css`)

> المصدر الوحيد للون والقياس والمظهر في موقع «محاسبة النيلين – الدفعة 33».
> تُطبَّق على الصفحات العامة الإحدى عشرة، وعلى أي مكوّن جديد دون استثناء.

## القاعدة الحاكمة
- يُمنع كتابة أي لون خام (`#hex` / `rgb()` / `hsl()`) داخل قواعد CSS خارج `css/tokens.css`.
- يُمنع استخدام `!important` أو أنصاف أقطار خام أو أنماط ضمنية (`style=` / `<style>`).
- كل المكوّنات تقرأ المتغيّرات التالية؛ والوضع الداكن يعمل بتبديل `:root[data-theme="dark"]` فقط.
- ملف `css/tokens.css` يُحمَّل بعد `design-v2.css` في كل الصفحات ويعلن المتغيّرات التالية:

## الألوان (Light / Dark)
| المتغيّر | الاستخدام | الفاتح | الداكن |
|---|---|---|---|
| `--bg-canvas` | خلفية الصفحة العامة | `#F7F8F7` | `#0B1116` |
| `--bg-surface-1` | البطاقات والصفوف | `#FFFFFF` | `#111921` |
| `--bg-surface-2` | الحقول ورؤوس الجداول | `#EEF2F2` | `#17222C` |
| `--border-hairline` | الحدود والفواصل 1px | `#D9E2E5` | `rgba(255,255,255,0.09)` |
| `--text-primary` | العناوين والنصوص الأساسية | `#142026` | `#EDF2F5` |
| `--text-secondary` | الوصف والبيانات الثانوية | `#4B5C66` | `#9EB0BA` |
| `--brand-petrol` | الهيرو والتذييل الداكن | `#0E3440` | `#0E3440` |
| `--accent` | الأزرار النشطة والتفاعل | `#0E8A6D` | `#10B981` |

## المقاييس
```css
:root {
  --font-sans: 'IBM Plex Sans Arabic', 'Noto Sans Arabic', system-ui, sans-serif;
  --radius-badge: 6px;
  --radius-control: 8px;
  --radius-card: 12px;
  --border-w: 1px;
  --tap-min: 44px;
  --header-h: 60px;
  --bottom-nav-h: 64px;
}
```
- الخط الرئيسي: IBM Plex Sans Arabic بأوزان 400/500/600/700، محلي من `/fonts` مع `font-display: swap` وبديل النظام.
- الأيقونات: حزمة Lucide محلية / SVG Sprite محلي، بسماكة خط موحّدة `1.75px`، وتُستبدل الإيموجي في الواجهة.
- الأرقام: عناصر `.num, .countdown, time, .stat-value, .file-size, td.num` تستخدم `font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate;`.
- خلفية دفتر الحسابات `.ledger-bg`: تُستخدم حصراً في هيرو الصفحة الرئيسية؛ خطوط شبكية خفيفة 28px بشفافية 0.04 تعتمد على `--border-hairline` وعلى `background-image` فقط دون توهج نيون.
- الحركة: `transition: 180ms cubic-bezier(0.2, 0.8, 0.2, 1)` للتحويلات والشفافية فقط؛ `aspect-ratio: 4 / 5` للصور؛ احترام `prefers-reduced-motion: reduce` بتصفير المدد.
- الظلال: في الوضع الداكن يُمنع الظل الرمادي الثقيل؛ يُعتمد على تدرّج الأسطح الثلاثة وحدود 1px فقط.

## قواعد الاستخدام
1. الهيرو الرئيسي بخلفية `--brand-petrol` مع `.ledger-bg`، والنص `--text-primary` المعكوس على الداكن.
2. الجداول: رأس بخلفية `--bg-surface-2`، صفوف بحدود سفلية `--border-hairline`، وأرقام مجدولة.
3. الأزرار: `--radius-control` وارتفاع لمس لا يقل عن `--tap-min`؛ الحالة النشطة `--accent`.
4. الشارات: `--radius-badge` وخلفية مشتقة من `color-mix` مع `--accent` أو `--text-secondary`.
5. لا تُنشئ لوحة ألوان موازية في أي ملف CSS آخر؛ أضف المتغيّرات الجديدة هنا فقط.
