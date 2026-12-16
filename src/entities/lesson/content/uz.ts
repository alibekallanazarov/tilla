import type { LessonId } from '../model/meta'
import type { LessonContent } from '../model/types'

// Уроки адаптированы под Узбекистан. Источники норм указаны в комментарии к русской версии.
export const lessonsUz: Record<LessonId, LessonContent> = {
  budget: {
    keyTakeaway:
      'Kamida bir oy hisob yuriting. Odatiy hayotingizga zarar yetkazmay nimada tejash mumkinligi koʻrinadi.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Jamgʻarmaga 20% ajratiladi: moliyaviy zaxira, maqsadlar va omonatlar.',
        options: ['5%', '20%', '30%', '50%'],
        question: '50/30/20 qoidasi daromadning qancha qismini jamgʻarishni tavsiya qiladi?',
      },
      {
        correctIndex: 2,
        explanation:
          'Oldindan maʼlum boʻlgan katta xarajatni maqsadga aylantirish va uni har oy toʻldirib borish qulayroq.',
        options: ['Rejalashtirish shart emas', 'Nasiyaga olish', 'Alohida maqsad ochib, oldindan yigʻish'],
        question: 'Yarim yildan keyin toʻy. Bu xarajatni qanday rejalashtirish kerak?',
      },
      {
        correctIndex: 0,
        explanation: 'Jamgʻarma qolgan puldan emas, birinchi boʻlib ajratiladi.',
        options: [
          'Daromad tushishi bilan jamgʻarmani ajratish',
          'Avvalo oʻzingizga sarflash',
          'Hisoblarni toʻlamaslik',
        ],
        question: '«Avval oʻzingizga toʻlang» nimani anglatadi?',
      },
    ],
    sections: [
      {
        heading: 'Byudjet nima uchun kerak',
        text:
          'Byudjet pul qayerga ketayotganini koʻrsatadi. Hisob yuritilmasa, taksi, yengil tamaddi va obunalarga ' +
          'ketadigan mayda xarajatlar ish haqining sezilarli qismini bilintirmay olib qoʻyadi.',
      },
      {
        heading: '50/30/20 qoidasi',
        text:
          'Boshlash uchun shu qoida qulay. Daromadning yarmi zarur narsalarga ketadi: uy-joy, oziq-ovqat, kommunal ' +
          'toʻlovlar va kredit toʻlovlari. Yana 30% i istaklarga qoladi: kafe, kiyim, koʻngilochar. Qolgan 20% i ' +
          'jamgʻariladi. Ulushlarni oʻzingizga moslab oʻzgartirish mumkin.',
      },
      {
        heading: 'Toʻy va katta tadbirlar',
        text:
          'Toʻylar, bayramlar va sovgʻalar koʻp oilalarda eng katta xarajatlar qatoriga kiradi. Ular uchun oldindan ' +
          'alohida maqsad ochib pul yigʻsangiz, oxirgi daqiqada kredit yoki nasiya olishga toʻgʻri kelmaydi.',
      },
      {
        heading: 'Avval oʻzingizga toʻlang',
        text:
          'Jamgʻarmani oy oxirida qolgan puldan emas, ish haqi tushishi bilanoq ajrating. Bank ilovasida omonatga ' +
          'avtomatik oʻtkazmani sozlash eng oson.',
      },
    ],
    title: 'Byudjet va 50/30/20 qoidasi',
  },
  compound: {
    keyTakeaway: 'Muntazam toʻldirish va vaqt eng daromadli investitsiyani izlashdan koʻra koʻproq natija beradi.',
    quiz: [
      {
        correctIndex: 2,
        explanation: 'Bu kapitallashuv deyiladi: foizlarga ham foiz hisoblanadi.',
        options: ['Stavkasi yuqori', 'Yilda bir marta hisoblanadi', 'Foiz ilgari olingan foizlarga ham hisoblanadi'],
        question: 'Murakkab foiz oddiy foizdan nimasi bilan farq qiladi?',
      },
      {
        correctIndex: 1,
        explanation: '72 qoidasi boʻyicha: 72 / 18 = 4 yil.',
        options: ['2 yil', '4 yil', '18 yil'],
        question: 'Yillik 18% da pul taxminan necha yilda ikki baravar koʻpayadi?',
      },
      {
        correctIndex: 0,
        explanation: 'Muddat qancha uzoq boʻlsa, foizga foiz shuncha kuchli ishlaydi.',
        options: ['Omonat muddati', 'Omonat toʻldiriladigan kun', 'Karta ochilgan bank'],
        question: 'Murakkab foizda yakuniy natijaga eng koʻp nima taʼsir qiladi?',
      },
    ],
    sections: [
      {
        heading: 'Foizga foiz',
        text:
          'Murakkab foizda (kapitallashuvda) daromad kiritilgan summaga ham, ilgari olingan foizlarga ham ' +
          'hisoblanadi. Shu sababli vaqt oʻtgan sari pul tezroq oʻsadi.',
      },
      {
        heading: 'Vaqt summadan muhimroq',
        text:
          'Oz-ozdan boʻlsa ham erta boshlagan odam koʻpincha kech boshlab, koʻproq ajratgan odamdan oʻzib ketadi. ' +
          'Oyiga 500 000 soʻm ham 10 yilda sezilarli summaga aylanadi.',
      },
      {
        heading: '72 qoidasi',
        text:
          'Pul necha yilda ikki baravar koʻpayishini chamalash uchun 72 ni yillik stavkaga boʻling. Yillik 18% da ' +
          'taxminan 4 yil chiqadi. Inflyatsiyani ham hisobga oling: real oʻsish kamroq boʻladi.',
      },
    ],
    title: 'Murakkab foiz',
  },
  credit: {
    keyTakeaway:
      'Kredit daromadni koʻpaytirmaydi. Uni aniq maqsad uchun va toʻlovdan keyin ortiqcha pul qoladigan qilib oling.',
    quiz: [
      {
        correctIndex: 1,
        explanation:
          'Markaziy bank meʼyori: daromadning 50% idan oshmasin. Toʻlovlarni 30% gacha ushlagan xotirjamroq.',
        options: ['30%', '50%', '80%'],
        question: 'Markaziy bank meʼyoriga koʻra kredit toʻlovlari daromadning qancha qismidan oshmasligi kerak?',
      },
      {
        correctIndex: 0,
        explanation: 'U kredit tarixiga tushadi va qarz yukini oshiradi.',
        options: ['Ha, bu ham majburiyat', 'Ortiqcha toʻlovsiz boʻlsa, yoʻq'],
        question: 'Doʻkondagi nasiya qarz hisoblanadimi?',
      },
      {
        correctIndex: 2,
        explanation:
          'Kredit olishga taqiq bepul. Uni bekor qilmaguningizcha banklar va mikromoliya tashkilotlari ' +
          'nomingizga kredit bermaydi.',
        options: ['Hech qanday', 'Telefon raqamini almashtirish', 'my.gov.uz orqali kredit olishga taqiq qoʻyish'],
        question: 'Firibgarlar nomingizga kredit olishidan qanday himoyalanish mumkin?',
      },
    ],
    sections: [
      {
        heading: 'Qarz yuki meʼyori',
        text:
          'Markaziy bank qarz yukini cheklaydi. Odamning barcha kreditlari boʻyicha toʻlovlari, odatda, ' +
          'daromadining 50% idan oshmasligi kerak. 2026-yil 1-martdan isteʼmol krediti yoki mikroqarz summasi ham ' +
          'cheklangan: u oʻrtacha oylik daromadning 8 baravaridan, daromad tasdiqlanmagan boʻlsa 5 baravaridan ' +
          'oshmasligi kerak. Xotirjam boʻlish uchun yukni bundan ham past, 30% gacha ushlagan maʼqul.',
      },
      {
        heading: 'Nasiya ham qarz',
        text:
          'Ortiqcha toʻlovsiz nasiya ham majburiyat boʻlib qoladi. U kredit tarixiga tushadi va qarz yukida hisobga ' +
          'olinadi. Mikroqarzlar odatda bank kreditlaridan ancha qimmat. Faqat oylik toʻlovni emas, barcha ' +
          'komissiyalar bilan jami toʻlanadigan summani solishtiring.',
      },
      {
        heading: 'Annuitet yoki differensial',
        text:
          'Annuitetda toʻlov butun muddat davomida bir xil, lekin boshida uning katta qismi foizlarga ketadi. ' +
          'Differensial (kamayuvchi) toʻlov boshida yuqoriroq, keyin kamayadi, jami ortiqcha toʻlov ham kamroq ' +
          'chiqadi. Muddatidan oldin toʻlash dastlabki oylarda eng foydali.',
      },
      {
        heading: 'Kredit olishga taqiq',
        text:
          'Davlat xizmatlari portali my.gov.uz yoki MyGov ilovasida kredit olishga bepul taqiq qoʻyish mumkin. U ' +
          'sizning nomingizga kredit rasmiylashtirmoqchi boʻlgan firibgarlardan himoya qiladi.',
      },
    ],
    title: 'Kredit va nasiya tuzoqlari',
  },
  emergency: {
    keyTakeaway: 'Avval moliyaviy zaxirani yigʻing, keyin investitsiya qiling.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Bu yangi ish topish yoki kutilmagan xarajatlarni xotirjam qoplash uchun yetadi.',
        options: ['1 oylik maosh', '3–6 oylik xarajat', '2–3 yillik xarajat'],
        question: 'Moliyaviy zaxira odatda qancha boʻlishi tavsiya etiladi?',
      },
      {
        correctIndex: 2,
        explanation: 'Kafolat har bir bankda bitta omonatchi uchun 200 mln soʻmgacha amal qiladi.',
        options: ['50 mln soʻmgacha', '100 mln soʻmgacha', '200 mln soʻmgacha', 'Cheklovsiz istalgan summani'],
        question: '2025-yilgi qonunga koʻra davlat bitta bankda qancha omonatni kafolatlaydi?',
      },
      {
        correctIndex: 0,
        explanation: 'Shunda har bir qism 200 mln soʻmlik kafolat chegarasidan oshmaydi.',
        options: ['Ikki bankka boʻlib qoʻyish', 'Hammasini bitta bankda', 'Uyda naqd pulda'],
        question: 'Sizda 350 mln soʻm jamgʻarma bor. Uni qanday saqlash ishonchliroq?',
      },
    ],
    sections: [
      {
        heading: 'Bu nima',
        text:
          'Moliyaviy zaxira ishdan ayrilish, kasallik yoki shoshilinch taʼmir kabi holatlar uchun kerak. U bilan ' +
          'qiyin davrni mikroqarzsiz va tanishlardan qarz olmasdan oʻtkazish mumkin.',
      },
      {
        heading: 'Qancha kerak',
        text:
          'Odatda 3–6 oylik majburiy xarajatlarga yetadigan pul tavsiya etiladi. Daromadingiz barqaror boʻlmasa ' +
          '(mavsumiy ish, xorijdan pul oʻtkazmalari) yoki oilada yagona boquvchi boʻlsangiz, 6 oy va undan ortiq ' +
          'muddatga yetadigan zaxira yigʻgan maʼqul.',
      },
      {
        heading: 'Qayerda saqlash kerak',
        text:
          'Zaxira ishonchli va doim qoʻl ostida boʻlishi kerak. Istalgan payt yechib olish mumkin boʻlgan soʻmdagi ' +
          'omonat yoki jamgʻarma hisobi toʻgʻri keladi. Xarajatlaringiz soʻmda boʻlsa, zaxirani ham soʻmda yigʻing, ' +
          'shunda u valyuta kursiga bogʻliq boʻlmaydi.',
      },
      {
        heading: 'Omonatlar kafolati',
        text:
          '2025-yilgi qonunga koʻra, davlat bitta bankdagi bitta omonatchiga 200 mln soʻmgacha boʻlgan omonatni ' +
          'qaytarishni kafolatlaydi. Jamgʻarmangiz bundan koʻp boʻlsa, uni bir nechta bankka boʻlib qoʻying.',
      },
    ],
    title: 'Moliyaviy zaxira',
  },
  inflation: {
    keyTakeaway: 'Yillab naqd holda yotgan katta jamgʻarma har yili qiymatining bir qismini yoʻqotadi.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Omonat daromadi faqat narxlar oʻsishini qopladi. Real daromadlilik nolga yaqin.',
        options: ['7% ga oshadi', 'Deyarli oʻzgarmaydi', '7% ga kamayadi'],
        question: 'Omonat yillik 7% beradi, inflyatsiya ham 7%. Pulning xarid qobiliyati nima boʻladi?',
      },
      {
        correctIndex: 2,
        explanation: 'Birlamchi manbalar: stat.uz va cbu.uz.',
        options: ['Ijtimoiy tarmoqlarda', 'Faqat banklarda', 'Statistika qoʻmitasi va Markaziy bank saytlarida'],
        question: 'Oʻzbekistonda inflyatsiya boʻyicha rasmiy maʼlumotlar qayerda eʼlon qilinadi?',
      },
      {
        correctIndex: 0,
        explanation: 'U hududga va pulni nimaga sarflashingizga bogʻliq.',
        options: ['Ha', 'Yoʻq'],
        question: 'Shaxsiy inflyatsiya rasmiysidan farq qilishi mumkinmi?',
      },
    ],
    sections: [
      {
        heading: 'Pul qadrsizlanadi',
        text:
          'Inflyatsiya narxlarning umumiy oʻsishini bildiradi. Rasmiy maʼlumotlarni har oy Milliy statistika ' +
          'qoʻmitasi (stat.uz) eʼlon qiladi. Markaziy bank inflyatsiyani 5% gacha tushirishni maqsad qilgan.',
      },
      {
        heading: 'Real daromadlilik',
        text:
          'Stavkaning oʻziga emas, inflyatsiya ayirilgandan keyin qoladigan daromadga qarang. Uyda turgan naqd pul ' +
          'har yili xarid qobiliyatini yoʻqotadi. Omonat faqat stavkasi inflyatsiyadan yuqori boʻlsagina real ' +
          'daromad keltiradi.',
      },
      {
        heading: 'Shaxsiy inflyatsiya',
        text:
          'Rasmiy inflyatsiya mamlakat boʻyicha oʻrtacha savat asosida hisoblanadi. Sizning shaxsiy inflyatsiyangiz ' +
          'farq qilishi mumkin: hududlarda narxlar turlicha oʻsadi, koʻp narsa nimaga koʻproq sarflashingizga ham ' +
          'bogʻliq.',
      },
    ],
    title: 'Inflyatsiya',
  },
  invest: {
    keyTakeaway: 'Muntazam, turli vositalarga va faqat yaqin yillarda kerak boʻlmaydigan pulni investitsiya qiling.',
    quiz: [
      {
        correctIndex: 2,
        explanation: 'Yuqori daromad kafolati va yangi ishtirokchilarni jalb qilgani uchun haq toʻlash piramidaga xos.',
        options: ['Omadli imkoniyat', 'Oddiy omonat', 'Moliyaviy piramida belgilari'],
        question:
          'Sizga oyiga 10% xavfsiz daromad va har bir taklif qilingan odam uchun bonus vaʼda qilinmoqda. Bu nima?',
      },
      {
        correctIndex: 0,
        explanation: 'U bitta aktivdagi muvaffaqiyatsizlikning butun portfelga taʼsirini kamaytiradi.',
        options: [
          'Mablagʻni turli aktivlar oʻrtasida taqsimlash',
          'Bitta istiqbolli aksiyani sotib olish',
          'Tez-tez savdo qilish',
        ],
        question: 'Diversifikatsiya nima?',
      },
      {
        correctIndex: 1,
        explanation: 'Bir yil ichida aksiya narxi aynan pul kerak boʻlgan paytda tushib ketishi mumkin.',
        options: ['Ha, mos', 'Yoʻq, muddat juda qisqa'],
        question: 'Bir yildan keyingi maqsad uchun aksiyalar mos keladimi?',
      },
    ],
    sections: [
      {
        heading: 'Xavf va daromad',
        text:
          'Kutilayotgan daromad qancha yuqori boʻlsa, xavf ham shuncha yuqori. Sizga yuqori kafolatlangan daromad, ' +
          'passiv daromad yoki taklif qilingan doʻstlar uchun bonus vaʼda qilishsa, bu moliyaviy piramida boʻlishi ' +
          'ehtimoli katta.',
      },
      {
        heading: 'Diversifikatsiya',
        text:
          'Hamma pulni bir joyda saqlamang. Uni omonatlar, obligatsiyalar va aksiyalar oʻrtasida taqsimlang. ' +
          'Qimmatli qogʻozlarni faqat litsenziyasi bor broker orqali sotib oling.',
      },
      {
        heading: 'Valyuta va muddat',
        text:
          'Maqsadlaringiz soʻmda boʻlsa, valyutadagi jamgʻarma kurs xavfini qoʻshadi. Aksiyalar 5 yil va undan uzoq ' +
          'muddatli maqsadlarga mos: qisqa muddatda ularning narxi keskin oʻzgarishi mumkin.',
      },
    ],
    title: 'Investitsiya asoslari',
  },
  safety: {
    keyTakeaway:
      'Pul oʻtkazmasini olish uchun karta raqami yetarli. Kodlar va CVV buning uchun kerak emas. Ularni soʻrashsa, ' +
      'bu firibgarlar.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Bank hech qachon kod soʻramaydi. Faqat rasmiy raqamga qoʻngʻiroq qiling.',
        options: ['Kodni aytish', 'Goʻshakni qoʻyib, bankka oʻzingiz qoʻngʻiroq qilish', 'Kodning yarmini aytish'],
        question:
          'Bank nomidan qoʻngʻiroq qilib, operatsiyani bekor qilish uchun SMS-kodni soʻrashmoqda. Nima qilasiz?',
      },
      {
        correctIndex: 2,
        explanation:
          'Akkaunt buzilgan boʻlishi mumkin. Iltimosni boshqa yoʻl bilan, yaxshisi qoʻngʻiroq qilib tekshiring.',
        options: ['Darhol oʻtkazish', 'Kartangiz maʼlumotlarini yuborish', 'Unga telefon qilib aniqlash'],
        question: 'Telegramda tanishingiz kartaga shoshilinch qarz soʻramoqda. Qanday yoʻl tutasiz?',
      },
      {
        correctIndex: 0,
        explanation: 'Pul tushishi uchun karta yoki telefon raqami yetarli.',
        options: ['Karta raqami', 'CVV-kod', 'SMS-kod'],
        question: 'Sizga pul oʻtkazishlari uchun qanday maʼlumot kerak?',
      },
    ],
    sections: [
      {
        heading: 'Asosiy qoida',
        text:
          'SMS-kodlarni, Uzcard, Humo yoki Visa kartasining CVV-kodi va amal qilish muddatini, bank ilovalari ' +
          'parollarini hech kimga aytmang. Bank, Click va Payme xodimlari ularni hech qachon soʻramaydi.',
      },
      {
        heading: 'Telegramdagi sxemalar',
        text:
          'Uchta keng tarqalgan hiyla bor. Jiyaniga ovoz berishni soʻragan havola, u orqali akkaunt oʻgʻirlanadi. ' +
          'Buzilgan akkauntdan qarindosh nomidan kelgan shoshilinch pul soʻrovi. OLXdagi xaridor goʻyoki toʻlovni ' +
          'olish uchun yuborgan havola. Bunday holatda doim odamning oʻziga qoʻngʻiroq qilib aniqlang.',
      },
      {
        heading: 'Bosim va shoshilinchlik',
        text:
          'Firibgarlar shoshiradi va qoʻrqitadi: kartangiz bloklandi, nomingizga kredit rasmiylashtirilmoqda, ' +
          'xorijdagi ish uchun oldindan toʻlov kerak. Goʻshakni qoʻying va kartaning orqasidagi raqamga oʻzingiz ' +
          'qoʻngʻiroq qiling.',
      },
    ],
    title: 'Firibgarlardan himoya',
  },
}
