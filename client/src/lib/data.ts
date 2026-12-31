import { Episode } from "@shared/schema";
import { episode1 } from "@shared/episodes/episode1";
import { episode2 } from "@shared/episodes/episode2";
import { episode3 } from "@shared/episodes/episode3";
import { episode4 } from "@shared/episodes/episode4";
import { episode5 } from "@shared/episodes/episode5";
import { episode6 } from "@shared/episodes/episode6";
import { episode7 } from "@shared/episodes/episode7";
import { episode8 } from "@shared/episodes/episode8";
import { episode9 } from "@shared/episodes/episode9";
import { episode10 } from "@shared/episodes/episode10";
import { episode11 } from "@shared/episodes/episode11";
import { episode12 } from "@shared/episodes/episode12";
import { episode13 } from "@shared/episodes/episode13";
import { episode14 } from "@shared/episodes/episode14";
import { episode15 } from "@shared/episodes/episode15";
import { episode16 } from "@shared/episodes/episode16";
import { episode17 } from "@shared/episodes/episode17";
import { episode18 } from "@shared/episodes/episode18";
import { episode19 } from "@shared/episodes/episode19";
import { episode20 } from "@shared/episodes/episode20";
import { episode21 } from "@shared/episodes/episode21";
import { episode22 } from "@shared/episodes/episode22";
import { episode23 } from "@shared/episodes/episode23";
import { episode24 } from "@shared/episodes/episode24";
import { episode25 } from "@shared/episodes/episode25";
import { episode26 } from "@shared/episodes/episode26";
import { episode27 } from "@shared/episodes/episode27";
import { episode28 } from "@shared/episodes/episode28";
import { episode29 } from "@shared/episodes/episode29";
import { episode30 } from "@shared/episodes/episode30";
import { episode31 } from "@shared/episodes/episode31";
import { episode32 } from "@shared/episodes/episode32";
import { episode33 } from "@shared/episodes/episode33";
import { episode34 } from "@shared/episodes/episode34";

// 1. القائمة الأصلية (تحديثات الكود البرمجي الثابتة)
const staticEpisodes: Episode[] = [
  episode1, episode2, episode3, episode4, episode5, episode6, episode7, episode8, episode9, episode10,
  episode11, episode12, episode13, episode14, episode15, episode16, episode17, episode18, episode19, episode20,
  episode21, episode22, episode23, episode24, episode25, episode26, episode27, episode28, episode29, episode30,
  episode31, episode32, episode33, episode34,
];

// 2. دالة الدمج الذكي بناءً على خاصية التعديل
const getSmartMergedData = (): Episode[] => {
  // الحماية من العمل في بيئة السيرفر (Replit SSR)
  if (typeof window === 'undefined') return staticEpisodes;

  const saved = localStorage.getItem("my_quiz_data");
  if (!saved) return staticEpisodes;

  try {
    const localData: any[] = JSON.parse(saved);

    // نمر على الحلقات القادمة من "الكود المحدث"
    return staticEpisodes.map((sEp) => {
      // نبحث عن الحلقة في الذاكرة المحلية
      const lEp = localData.find((e) => e.id === sEp.id);

      // إذا الحلقة غير موجودة في الذاكرة (حلقة جديدة مثلاً)، نستخدم نسخة الكود فوراً
      if (!lEp) return sEp;

      return {
        ...sEp, // نأخذ بيانات الحلقة (العنوان، الرقم) من الكود الجديد
        questions: sEp.questions.map((sQ) => {
          // نبحث عن السؤال داخل الذاكرة المحلية
          const lQ = lEp.questions?.find((q: any) => q.id === sQ.id);

          /**
           * المنطق القاطع:
           * نستخدم نسخة المستخدم فقط إذا كانت تحتوي على علامة isEdited
           * أي سؤال آخر (حتى لو كان موجوداً في الذاكرة) يتم تجاهله واستخدام نسخة الكود
           * هذا يضمن أن تحديثات المبرمج تظهر فوراً للأسئلة التي لم يلمسها المستخدم
           */
          if (lQ && lQ.isEdited === true) {
            return lQ;
          }

          // إذا لم يجد ختم "isEdited"، يرجع السؤال الأصلي (المحدث برمجياً)
          return sQ;
        }),
      };
    });
  } catch (e) {
    console.error("Error merging data:", e);
    return staticEpisodes;
  }
};

// تصدير النتيجة النهائية
export const episodes: Episode[] = getSmartMergedData();