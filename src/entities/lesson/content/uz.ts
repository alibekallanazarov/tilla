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
        explanation: 'U qarz yukini oshiradi va kredit tarixiga tushishi mumkin.',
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
          'daromadining 50% idan oshmasligi kerak. 2026-yil 1-martdan isteʼmol kreditlari va mikroqarzlar boʻyicha ' +
          'umumiy qarz ham cheklangan: yangisi bilan birga u oʻrtacha oylik daromadning 8 baravaridan, daromad ' +
          'tasdiqlanmagan boʻlsa 5 baravaridan oshmasligi kerak. Xotirjam boʻlish uchun yukni bundan ham past, ' +
          '30% gacha ushlagan maʼqul.',
      },
      {
        heading: 'Nasiya ham qarz',
        text:
          'Ortiqcha toʻlovsiz nasiya ham majburiyat boʻlib qoladi. U qarz yukini oshiradi va kredit tarixiga ' +
          'tushishi mumkin. Mikroqarzlar odatda bank kreditlaridan ancha qimmat. Faqat oylik toʻlovni emas, barcha ' +
          'komissiyalar bilan jami toʻlanadigan summani solishtiring.',
      },
      {
        heading: 'Annuitet yoki differensial',
        text:
          'Annuitetda toʻlov butun muddat davomida bir xil, lekin boshida foizlarga oxiridagidan koʻproq ketadi. ' +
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
          'Odatda 3–6 oylik xarajatlarga yetadigan pul tavsiya etiladi. Daromadingiz barqaror boʻlmasa ' +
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
  goal: {
    keyTakeaway: 'Maqsad summasini oylarga boʻling va daromad tushishi bilan ajrating. Boʻlmayaptimi, muddatni suring.',
    quiz: [
      {
        correctIndex: 2,
        explanation: 'Yana 9 mln yigʻish kerak. Uni 12 oyga boʻlamiz: 750 000 soʻm.',
        options: ['250 000 soʻm', '1 mln soʻm', '750 000 soʻm'],
        question: 'Bir yildan keyin 12 mln soʻm kerak, 3 mln allaqachon bor. Oyiga qancha ajratish kerak?',
      },
      {
        correctIndex: 0,
        explanation: 'Oylar qancha koʻp yoki summa qancha kam boʻlsa, har oy ajratish shuncha oson.',
        options: ['Muddatni surish yoki maqsad summasini kamaytirish', 'Mikroqarz olish', 'Pul yigʻishni toʻxtatish'],
        question: 'Oyiga shuncha pul ajratib boʻlmayapti. Nima qilish kerak?',
      },
      {
        correctIndex: 1,
        explanation: 'Qancha erta boshlasangiz, har oy shuncha kam ajratasiz.',
        options: ['Bir oy oldin', 'Taxminiy sana maʼlum boʻlishi bilan', 'Toʻydan keyin, qarzlarni qaytarish uchun'],
        question: 'Toʻyga qachondan pul yigʻishni boshlash kerak?',
      },
    ],
    sections: [
      {
        heading: 'Summa va muddat',
        text:
          'Yetishmayotgan summani muddatgacha qolgan oylar soniga boʻling. Bir yilda 12 mln soʻm yigʻish uchun oyiga ' +
          '1 mln ajratish kerak. 3 mln allaqachon boʻlsa, 750 000 yetadi. «Maqsadlar» boʻlimida ilova buni oʻzi ' +
          'hisoblaydi.',
      },
      {
        heading: 'Summa ogʻirlik qilsa',
        text:
          'Muddatni suring yoki maqsad summasini kamaytiring. Oʻsha 12 mln ni bir yarim yilda yigʻish uchun oyiga ' +
          '1 mln emas, taxminan 667 000 soʻm kerak boʻladi. Kamroq, lekin har oy ajratgan maʼqul.',
      },
      {
        heading: 'Toʻy va bayramlar',
        text:
          'Xarajatlar roʻyxatini tuzing: dasturxon, kiyim, sovgʻalar. Ularni qoʻshib chiqing va taxminiy sana maʼlum ' +
          'boʻlishi bilan yigʻishni boshlang. Moliyaviy zaxirani bayramga sarflamang: u daromad toʻxtab qolsa kerak ' +
          'boʻladi.',
      },
      {
        heading: 'Narxlar oshadi',
        text:
          'Inflyatsiya 7% boʻlsa, 20 mln soʻmlik xarid 2 yildan keyin taxminan 22,9 mln turadi. Bir yildan uzoqroq ' +
          'yigʻayotgan boʻlsangiz, bir necha oyda bir marta narxni tekshirib, maqsad summasini oʻzgartiring.',
      },
    ],
    title: 'Maqsad uchun qanday pul yigʻish mumkin',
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
  installment: {
    keyTakeaway:
      'Faqat oylik toʻlovga emas, jami toʻlanadigan summaga va yillik stavka koʻrinishidagi ustamaga qarang.',
    quiz: [
      {
        correctIndex: 1,
        explanation: '600 000 dan 12 ta toʻlov 7,2 mln boʻladi. Bu naqd narxdan 1,2 mln koʻp.',
        options: ['600 000 soʻm', '1,2 mln soʻm', 'Hech qancha'],
        question: 'Telefon 6 mln soʻm turadi, nasiyaga 600 000 dan 12 ta toʻlov. Nasiya qancha turadi?',
      },
      {
        correctIndex: 2,
        explanation:
          'Kredit foizi qoldiqdan hisoblanadi, qoldiq esa kamayib boradi. Ustama birdaniga butun narxdan olingan.',
        options: [
          'Doʻkon unga soliq qoʻshadi',
          'U har oy qaytadan hisoblanadi',
          'Qarz kamayadi, ustama esa butun narxdan olingan',
        ],
        question: 'Nega bir yilga 20% ustama yillik 20% li kreditdan qimmatroq?',
      },
      {
        correctIndex: 0,
        explanation: 'Shu raqamlardan nasiya uchun qancha toʻlashingiz va arzonroq yoʻl bor-yoʻqligi koʻrinadi.',
        options: ['Naqd narxni va jami toʻlanadigan summani', 'Faqat oylik toʻlovni', 'Faqat muddatni'],
        question: 'Nasiyaga olishdan oldin nimani bilish kerak?',
      },
    ],
    sections: [
      {
        heading: 'Ustama nasiyaning haqidir',
        text:
          'Telefon naqd pulga 6 mln soʻm turadi. Nasiyaga 600 000 dan 12 ta toʻlov, jami 7,2 mln. 1,2 mln ustama, ' +
          'yaʼni narxning 20% i, nasiya uchun haqdir. Shartnomada «foiz» soʻzi boʻlmasa ham shunday.',
      },
      {
        heading: 'Ustama yillik stavka sifatida',
        text:
          'Har bir toʻlovdan keyin qarzingiz kamayadi, ustama esa butun narxdan olingan. Shuning uchun misoldagi ' +
          'nasiya taxminan yillik 35% li kreditdek turadi. Oʻz nasiyangizni «Hisoblar» boʻlimida tekshiring va ' +
          'kredit stavkasi bilan solishtiring.',
      },
      {
        heading: 'Xariddan oldin nimani solishtirish kerak',
        text:
          'Bir nechta doʻkondagi naqd narxni, jami toʻlanadigan summani va muddatni bilib oling. Ustamani tovar ' +
          'narxidan alohida aytishni soʻrang. Nasiyani ustamasiz deb vaʼda qilishsa, narxning oʻzi boshqalarnikidan ' +
          'yuqori emasligini tekshiring.',
      },
      {
        heading: '2027-yildan yangi qoidalar',
        text:
          '2027-yil 1-yanvardan doʻkonga sizning oʻrningizga toʻlaydigan nasiya xizmatlari uchun yangi qoidalar ' +
          'amal qiladi. Muddat 12 oydan oshmasligi kerak, undan uzoqroq muddatga tuzilgan shartnoma kredit ' +
          'hisoblanadi. Bir yillik ustama, komissiya va jarimalar nasiya summasining yarmidan oshmasligi kerak. ' +
          'Doʻkonning oʻzi beradigan nasiyaga bu qoidalar har doim ham amal qilmaydi.',
      },
      {
        heading: 'Muddatidan oldin toʻlasangiz',
        text:
          'Nasiyani istalgan payt toʻlab yopish mumkin, buning uchun jarima yoʻq. Lekin ustama shu bilan ' +
          'kamaymasligi mumkin. Xariddan oldin uni qayta hisoblashadimi, deb soʻrang va javobini shartnomadan toping.',
      },
    ],
    title: 'Nasiya: u qancha turadi',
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
  microloan: {
    keyTakeaway: 'Yillik stavkani va jami toʻlovni solishtiring. Nimadan qaytarishni bilsangizgina mikroqarz oling.',
    quiz: [
      {
        correctIndex: 2,
        explanation:
          'Qonunga koʻra, bir yillik foizlar, komissiyalar va jarimalar mikroqarz summasining yarmidan oshmasligi ' +
          'kerak.',
        options: ['500 000 soʻm', '1 mln soʻm', '2,5 mln soʻm', '5 mln soʻm'],
        question:
          'Bir yilga 5 mln soʻm mikroqarz olindi. Foizlar, komissiyalar va jarimalar koʻpi bilan qancha boʻladi?',
      },
      {
        correctIndex: 0,
        explanation: 'Foiz faqat puldan foydalangan vaqtingiz uchun toʻlanadi. Buning uchun jarima yoʻq.',
        options: ['Faqat oʻtgan yarim yil uchun', 'Butun yil uchun', 'Butun yil uchun va yana jarima'],
        question: 'Mikroqarz bir yilga olindi, yarim yilda qaytarildi. Foiz qaysi vaqt uchun toʻlanadi?',
      },
      {
        correctIndex: 1,
        explanation: 'Qonun arizani koʻrib chiqish va mikroqarz berish uchun haq olishni taqiqlaydi.',
        options: ['Ha, bu odatdagi toʻlov', 'Yoʻq, bu taqiqlangan'],
        question: 'Mikroqarz bergani uchun komissiya olishlari mumkinmi?',
      },
    ],
    sections: [
      {
        heading: 'Bu nima',
        text:
          'Foiz evaziga beriladigan, 100 mln soʻmgacha boʻlgan qarz shunday ataladi. Mikroqarzni banklar, ' +
          'mikromoliya va toʻlov tashkilotlari hamda lombardlar beradi.',
      },
      {
        heading: 'U qancha turadi',
        text:
          'Bir yilga, yillik 48% bilan olingan 5 mln soʻm mikroqarz: oylik toʻlov taxminan 533 000, ortiqcha toʻlov ' +
          'taxminan 1,4 mln. 24% boʻlganda ortiqcha toʻlov taxminan 674 000 boʻlardi. Qonunga koʻra, bir yillik ' +
          'foizlar, komissiyalar va jarimalar mikroqarz summasining yarmidan oshmasligi kerak.',
      },
      {
        heading: 'Shartnomada nimani tekshirish kerak',
        text:
          'Yillik stavkani, toʻliq qiymatni, toʻlov sanalarini va kechiktirganlik uchun jarimani toping. Arizani ' +
          'koʻrib chiqish va mikroqarz berish uchun haq olish taqiqlangan. Sizni boshqa pullik xizmatni olishga ' +
          'majburlash ham mumkin emas.',
      },
      {
        heading: 'Muddatidan oldin qaytarish yoki voz kechish',
        text:
          'Mikroqarzni muddatidan oldin jarimasiz qaytarish mumkin. Foizni faqat puldan foydalangan vaqtingiz uchun ' +
          'toʻlaysiz. Foydalanmagan summangizdan shartnoma imzolangandan keyin ikki hafta ichida yozma ravishda voz ' +
          'kechish mumkin.',
      },
    ],
    title: 'Mikroqarz: narxi va shartlari',
  },
  payoff: {
    keyTakeaway: 'Barcha qarzlarni oʻz vaqtida toʻlang, ortiqcha pulni esa stavkasi eng yuqori qarzga yoʻnaltiring.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Stavka qancha yuqori boʻlsa, ortiqcha toʻlangan har bir soʻm shuncha koʻp foizni kamaytiradi.',
        options: ['Ikkalasiga teng', 'Mikroqarzga', 'Kreditga'],
        question: 'Yillik 24% li kredit va 48% li mikroqarzingiz bor. Ortiqcha pulni qayerga yoʻnaltirasiz?',
      },
      {
        correctIndex: 2,
        explanation: 'Oʻtkazib yuborilgan toʻlov jarimaga olib kelishi va kredit tarixini buzishi mumkin.',
        options: ['Toʻlovni oʻtkazib yuborish', 'Faqat yarmini toʻlash', 'Jadval boʻyicha toʻlash'],
        question: 'Bitta qarzni tezroq uzyapsiz. Qolganlarini nima qilish kerak?',
      },
      {
        correctIndex: 0,
        explanation: 'Boshida qarz eng katta boʻladi, shuning uchun foizdan ham koʻproq tejaysiz.',
        options: ['Muddat boshida', 'Oxirgi toʻlovdan oldin', 'Farqi yoʻq'],
        question: 'Kredit boʻyicha odatdagidan koʻproq toʻlash qachon foydaliroq?',
      },
    ],
    sections: [
      {
        heading: 'Avval odatdagi toʻlovlar',
        text:
          'Barcha qarzlarni oʻz vaqtida toʻlang. Shundan keyin pul qolsa, uni har biriga oz-ozdan emas, bitta qarzga ' +
          'yoʻnaltiring.',
      },
      {
        heading: 'Eng yuqori stavkadan boshlang',
        text:
          '2 yilga olingan, har biri 10 mln soʻmlik ikkita qarzni tasavvur qiling. Har oy 500 000 koʻproq ' +
          'toʻlasangiz, yillik 48% da taxminan 3,2 mln, 24% da taxminan 1,5 mln tejaysiz. Stavkalar teng ' +
          'boʻlsa, kichikroq qarzdan boshlang.',
      },
      {
        heading: 'Bu qayerda ortiqcha toʻlovni kamaytiradi',
        text:
          'Kredit va mikroqarzda: foiz faqat puldan foydalangan vaqtingiz uchun toʻlanadi. Nasiyada ustama ' +
          'oʻzgarmasligi mumkin. Foizli shaxsiy qarzni shartnomada yozilgan boʻlsa yoki pul bergan odam rozi boʻlsa, ' +
          'muddatidan oldin qaytarish mumkin.',
      },
      {
        heading: 'Qanday qilib koʻproq toʻlash kerak',
        text:
          'Kredit va mikroqarzni muddatidan oldin toʻlaganlik uchun jarima yoʻq, qancha erta boshlasangiz, shuncha ' +
          'koʻp tejaysiz. Ortiqcha toʻlangan pul qarzning oʻzini kamaytirishini tekshiring va yangi toʻlov jadvalini ' +
          'soʻrang.',
      },
    ],
    title: 'Avval qaysi qarzni uzish kerak',
  },
  personal: {
    keyTakeaway: 'Summa va muddatni boshidanoq kelishib, yozib qoʻying. Shunda yaxshi munosabatni saqlash osonroq.',
    quiz: [
      {
        correctIndex: 1,
        explanation: 'Bu 2026-yil 1-sentabrdan 4,4 mln soʻm. Kamroq summaga ham tilxat yozib qoʻygan yaxshi.',
        options: ['1 mln soʻmdan oshsa', 'Bazaviy hisoblash miqdorining 10 baravaridan oshsa', '100 mln soʻmdan oshsa'],
        question: 'Qonunga koʻra shaxsiy qarzni qachon yozma rasmiylashtirish kerak?',
      },
      {
        correctIndex: 0,
        explanation: 'Pulni qaytarish talabi kutilmaganda kelmasligi uchun muddatni boshidanoq ayting.',
        options: ['Talab qilingandan keyin 30 kun ichida', 'Bir yil ichida', 'Pul paydo boʻlganda'],
        question: 'Qarz oldingiz, lekin muddatni kelishmadingiz. Uni qachon qaytarish kerak?',
      },
      {
        correctIndex: 2,
        explanation: 'Qoʻlingizdagi tilxat qarz qaytarilganini koʻrsatadi.',
        options: [
          'Hech narsa',
          'Uni pul bergan odamda qoldirish',
          'Uni qaytarib olish yoki pul qaytgani haqida tilxat olish',
        ],
        question: 'Qarzning hammasini qaytardingiz. Tilxatni nima qilish kerak?',
      },
    ],
    sections: [
      {
        heading: 'Nimani kelishib olish kerak',
        text:
          'Summani va qaytarish sanasini ayting. Hammasini birdan yoki boʻlib qaytarishingizni va foiz boʻlish-' +
          'boʻlmasligini hal qiling. Boshidanoq kelishib olsangiz, keyin bahslashishga toʻgʻri kelmaydi.',
      },
      {
        heading: 'Tilxat nima uchun kerak',
        text:
          'Qarz bazaviy hisoblash miqdorining 10 baravaridan (2026-yil 1-sentabrdan 4,4 mln soʻm) oshsa, qonunga ' +
          'koʻra yozma shartnoma kerak. Tilxat ham boʻladi. Usiz nizoda guvohlarga tayanib boʻlmaydi. Kim, kimga va ' +
          'qancha berganini, qaytarish sanasini yozing va imzo qoʻying.',
      },
      {
        heading: 'Qanday qaytarish kerak',
        text:
          'Muddat koʻrsatilmagan boʻlsa, qarz talab qilingandan keyin 30 kun ichida qaytariladi. Boʻlib toʻlashga ' +
          'kelishib, muddatni oʻtkazib yuborsangiz, qolgan qarzning hammasini birdan talab qilishlari mumkin. Pulni ' +
          'qaytarganda tilxatni qaytarib oling yoki pul qaytgani haqida tilxat oling.',
      },
      {
        heading: 'Muddatidan oldin qaytarsangiz',
        text:
          'Foizsiz qarzni muddatidan oldin qaytarish mumkin. Foizli qarzni ham, agar bu shartnomada yozilgan boʻlsa ' +
          'yoki pul bergan odam rozi boʻlsa.',
      },
    ],
    title: 'Shaxsiy qarz: oldindan kelishib oling',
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
