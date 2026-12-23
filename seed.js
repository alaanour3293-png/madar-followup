/* بيانات تجريبية — أسماء وأرقام افتراضية بالكامل، مفيش أي بيانات عملاء حقيقية. */
window.SEED = {
  version: 1,
  workspaces: {
    training: {
      id: "training",
      label: "مركز تدريب",
      business: "مركز النخبة للتدريب",
      place: "كفر الشيخ",
      intro: "مركز تدريب",
      templates: {
        reminder: "أهلاً {name}، معاك من {business}. فاكرينك في ميعاد {date} بخصوص {interest}. تحب نأكده، ولا نغيّره لوقت يناسبك؟",
        cold: "أهلاً {name}، أنا من {business}. حضرتك كنت سألت عن {interest} — لسه متاح، ولو تحب أبعتلك التفاصيل والمواعيد المتاحة قولّي."
      },
      leads: [
        {name:"محمد عبد الرحمن", phone:"01001234567", interest:"كورس إنجليزي محادثة", source:"فيسبوك", stage:"contacted", next:-4, created:-18, notes:[["اتصلت بيه، قال مشغول وهيرد الأسبوع الجاي",-12]]},
        {name:"فاطمة الزهراء سيد", phone:"01112345678", interest:"دبلومة محاسبة", source:"واتساب", stage:"visit", next:0, created:-12, notes:[["حجزت مقابلة تحديد المستوى",-5]]},
        {name:"محمود الشافعي", phone:"01223456789", interest:"كورس تصميم جرافيك", source:"إنستجرام", stage:"new", next:0, created:-2, notes:[["بعت رسالة على الإنستجرام وسأل عن السعر",-2]]},
        {name:"نورهان مصطفى", phone:"01098765432", interest:"كورس ICDL", source:"توصية", stage:"negotiating", next:-1, created:-25, notes:[["عايزة تدفع على قسطين",-6],["بعتلها الخطة الدراسية كاملة",-9]]},
        {name:"إسلام جابر", phone:"01555667788", interest:"كورس محادثة إنجليزي للأطفال", source:"زيارة مباشرة", stage:"won", next:null, created:-30, value:1800, notes:[["سجّل ابنه في المستوى الأول",-3]]},
        {name:"سارة عبد الله", phone:"01066554433", interest:"كورس تسويق رقمي", source:"فيسبوك", stage:"lost", next:null, created:-40, notes:[["قالت سافرت بره المحافظة",-10]]},
        {name:"عمر خالد", phone:"01177889900", interest:"كورس برمجة بايثون", source:"جوجل", stage:"contacted", next:-2, created:-15, notes:[["مهتم بس عايز يعرف مواعيد المسائي",-8]]},
        {name:"مي إبراهيم", phone:"01288990011", interest:"كورس موارد بشرية", source:"واتساب", stage:"new", next:1, created:-1, notes:[]},
        {name:"يوسف حسين", phone:"01099001122", interest:"كورس شبكات Cisco", source:"توصية", stage:"visit", next:2, created:-9, notes:[["حجز زيارة للمعمل",-4]]},
        {name:"دينا سمير", phone:"01566778899", interest:"كورس إنجليزي محادثة", source:"فيسبوك", stage:"negotiating", next:0, created:-20, notes:[["عايزة تعرف لو فيه خصم للمجموعة",-3]]},
        {name:"عمرو عبد العزيز", phone:"01033445566", interest:"دبلومة محاسبة", source:"زيارة مباشرة", stage:"won", next:null, created:-45, value:4500, notes:[["دفع كامل وبدأ الدراسة",-20]]},
        {name:"رنا طارق", phone:"01144556677", interest:"كورس تصميم جرافيك", source:"تيك توك", stage:"new", next:-6, created:-8, notes:[["سألت عن مدة الكورس",-6]]},
        {name:"مصطفى كمال", phone:"01255667788", interest:"كورس إدارة مشروعات PMP", source:"فيسبوك", stage:"contacted", next:3, created:-22, notes:[["بعتله البروشور على الواتساب",-14]]},
        {name:"شيماء رفعت", phone:"01066778899", interest:"كورس ICDL", source:"توصية", stage:"visit", next:1, created:-7, notes:[["هتيجي تشوف القاعات بكرة",-2]]},
        {name:"طارق زكي", phone:"01577889911", interest:"كورس محادثة إنجليزي للأطفال", source:"واتساب", stage:"lost", next:null, created:-35, notes:[["سجّل في مركز تاني",-12]]},
        {name:"آية مجدي", phone:"01088991122", interest:"كورس تسويق رقمي", source:"إنستجرام", stage:"contacted", next:-3, created:-11, notes:[["ردت على الرسالة وسألت عن السعر",-9]]},
        {name:"حسام الدين علي", phone:"01199002233", interest:"كورس برمجة بايثون", source:"فيسبوك", stage:"new", next:0, created:-1, notes:[]},
        {name:"منى رشاد", phone:"01200113344", interest:"دبلومة محاسبة", source:"زيارة مباشرة", stage:"negotiating", next:2, created:-28, notes:[["طلبت تدفع نص المبلغ الأول",-5]]},
        {name:"عبد الله نبيل", phone:"01011224455", interest:"كورس شبكات Cisco", source:"جوجل", stage:"contacted", next:-1, created:-13, notes:[["مهتم يبدأ أول الشهر",-6]]},
        {name:"رحمة سعيد", phone:"01522335566", interest:"كورس إنجليزي محادثة", source:"توصية", stage:"new", next:1, created:-3, notes:[["صاحبتها سجلت عندنا الأسبوع اللي فات",-3]]},
        {name:"زياد فؤاد", phone:"01033446677", interest:"كورس تصميم جرافيك", source:"فيسبوك", stage:"visit", next:3, created:-10, notes:[["حجز مقابلة يوم الأربع",-4]]},
        {name:"إيمان صلاح", phone:"01144557788", interest:"كورس ICDL", source:"واتساب", stage:"won", next:null, created:-50, value:1200, notes:[["خلصت المستوى الأول وسجلت في التاني",-15]]},
        {name:"كريم فتحي", phone:"01255668899", interest:"كورس إدارة مشروعات PMP", source:"إنستجرام", stage:"lost", next:null, created:-33, notes:[["قال السعر عالي مقارنة بمركز تاني",-20]]},
        {name:"هبة الله صابر", phone:"01066779900", interest:"كورس محادثة إنجليزي للأطفال", source:"جوجل", stage:"contacted", next:0, created:-6, notes:[["هتتكلم مع جوزها وترد",-2]]},
        {name:"أحمد سيد", phone:"01577880011", interest:"كورس برمجة بايثون", source:"زيارة مباشرة", stage:"new", next:-2, created:-4, notes:[]}
      ]
    },
    cars: {
      id: "cars",
      label: "معرض سيارات",
      business: "معرض الأمانة للسيارات",
      place: "كفر الشيخ",
      intro: "معرض سيارات",
      templates: {
        reminder: "أهلاً {name}، معاك من {business}. ميعاد معاينة {interest} يوم {date}. تحب أأكده لك؟",
        cold: "أهلاً {name}، أنا من {business}. {interest} اللي حضرتك سألت عليها لسه متاحة، تحب أبعتلك الصور والتفاصيل؟"
      },
      leads: [
        {name:"أحمد مسعد", phone:"01003344556", interest:"تويوتا كورولا 2020 أوتوماتيك", source:"فيسبوك", stage:"negotiating", next:0, created:-20, value:850000, notes:[["فاتحني على 820 ألف، مستني رد المدير",-4]]},
        {name:"هاني الجمل", phone:"01104455667", interest:"هيونداي إلنترا 2022", source:"زيارة مباشرة", stage:"visit", next:1, created:-6, value:1150000, notes:[["شاف العربية في المعرض وحجز معاينة تانية مع مراته",-2]]},
        {name:"سمير عبد الحميد", phone:"01205566778", interest:"نيسان صني 2021", source:"واتساب", stage:"contacted", next:-3, created:-15, notes:[["بعتله الصور، قال هيرد بعد ما يستشير",-7]]},
        {name:"وليد شعبان", phone:"01006677889", interest:"كيا سيراتو 2019", source:"إنستجرام", stage:"new", next:0, created:-1, notes:[]},
        {name:"رامي السيد", phone:"01507788990", interest:"شيفروليه أوبترا 2023", source:"توصية", stage:"won", next:null, created:-25, value:980000, notes:[["استلم العربية ودفع كاش",-8]]},
        {name:"خالد منصور", phone:"01018899001", interest:"ميتسوبيشي أتراج 2021", source:"فيسبوك", stage:"lost", next:null, created:-30, notes:[["لقى سعر أقل في معرض تاني",-18]]},
        {name:"أيمن رشدي", phone:"01119900112", interest:"سوزوكي ديزاير 2020", source:"زيارة مباشرة", stage:"visit", next:-1, created:-9, notes:[["جرّب العربية وقال هيرد بعد المقارنة",-3]]},
        {name:"محمد الجندي", phone:"01220011223", interest:"بيجو 301 2019", source:"جوجل", stage:"contacted", next:2, created:-12, notes:[["سأل عن حالة الموتور والعداد",-5]]},
        {name:"عادل سليم", phone:"01031122334", interest:"فولكس فاجن بولو 2018", source:"واتساب", stage:"negotiating", next:3, created:-18, notes:[["عايز يشوف تقرير الفحص",-6]]},
        {name:"طارق الشرقاوي", phone:"01542233445", interest:"رينو لوجان 2022", source:"فيسبوك", stage:"new", next:-5, created:-7, notes:[["بعت رسالة على الصفحة",-5]]},
        {name:"حسين عاطف", phone:"01053344556", interest:"تويوتا كورولا 2021", source:"توصية", stage:"won", next:null, created:-40, value:1250000, notes:[["اشترى العربية بتمويل بنكي",-12]]},
        {name:"شريف نبيل", phone:"01164455667", interest:"هيونداي إلنترا 2020", source:"إنستجرام", stage:"contacted", next:0, created:-11, notes:[["مهتم بس عايز يعرف القسط الشهري",-4]]},
        {name:"سيد إبراهيم", phone:"01275566778", interest:"نيسان صني 2019", source:"زيارة مباشرة", stage:"visit", next:2, created:-5, notes:[["حجز معاينة يوم الخميس",-1]]},
        {name:"ماجد فتحي", phone:"01086677889", interest:"كيا سيراتو 2021", source:"فيسبوك", stage:"new", next:0, created:-2, notes:[]},
        {name:"عبد الرحمن يوسف", phone:"01597788990", interest:"شيفروليه أوبترا 2022", source:"واتساب", stage:"negotiating", next:-2, created:-16, notes:[["طلب خصم 20 ألف",-6]]},
        {name:"إبراهيم الدسوقي", phone:"01018899002", interest:"سوزوكي ديزاير 2021", source:"توصية", stage:"lost", next:null, created:-28, notes:[["أجّل الشراء لبعد العيد",-14]]},
        {name:"ياسر عبد العال", phone:"01129900334", interest:"بيجو 301 2020", source:"جوجل", stage:"contacted", next:1, created:-13, notes:[["بعتله فيديو للعربية",-5]]},
        {name:"كرم عبد اللطيف", phone:"01230011445", interest:"ميتسوبيشي أتراج 2020", source:"فيسبوك", stage:"visit", next:-4, created:-10, notes:[["كان هييجي المعرض واتأخر",-4]]},
        {name:"باسم فوزي", phone:"01041122556", interest:"رينو لوجان 2021", source:"إنستجرام", stage:"new", next:1, created:-3, notes:[]},
        {name:"نور الدين صابر", phone:"01552233667", interest:"تويوتا كورولا 2019", source:"زيارة مباشرة", stage:"contacted", next:0, created:-8, notes:[["شاف العربية وسأل عن الضمان",-2]]}
      ]
    },
    property: {
      id: "property",
      label: "معرض عقارات",
      business: "معرض الديار للعقارات",
      place: "كفر الشيخ",
      intro: "معرض عقارات",
      templates: {
        reminder: "أهلاً {name}، معاك من {business}. ميعاد معاينة {interest} يوم {date}. تحب نأكده؟",
        cold: "أهلاً {name}، أنا من {business}. {interest} لسه متاحة للزيارة، تحب أبعتلك التفاصيل والصور؟"
      },
      leads: [
        {name:"محمود عيد", phone:"01003344557", interest:"شقة 120م — حي الزهور", source:"فيسبوك", stage:"visit", next:0, created:-14, value:1450000, notes:[["اتفقنا على معاينة النهاردة بعد العصر",-2]]},
        {name:"سامي عبد الرحمن", phone:"01104455668", interest:"شقة 140م — سموحة", source:"زيارة مباشرة", stage:"negotiating", next:1, created:-21, value:2100000, notes:[["فاضل 50 ألف في السعر",-5]]},
        {name:"هشام الجزار", phone:"01205566779", interest:"فيلا 300م — طريق المحلة", source:"توصية", stage:"contacted", next:-2, created:-17, notes:[["بعتله الصور والمساحة",-8]]},
        {name:"رامي عبد الله", phone:"01006677880", interest:"محل 60م — شارع الجيش", source:"واتساب", stage:"new", next:0, created:-1, notes:[]},
        {name:"صلاح الدين منصور", phone:"01507788991", interest:"أرض 500م — بيلا", source:"فيسبوك", stage:"won", next:null, created:-35, value:900000, notes:[["اتممنا العقد ودفع المقدم",-10]]},
        {name:"عاطف الشافعي", phone:"01018899003", interest:"شقة 100م — كفر الشيخ", source:"إنستجرام", stage:"lost", next:null, created:-25, notes:[["فضّل منطقة تانية",-15]]},
        {name:"وليد عبد المقصود", phone:"01119900113", interest:"شقة 130م — دسوق", source:"فيسبوك", stage:"visit", next:-1, created:-8, notes:[["حجز معاينة ومجاش، عايز يعيد الميعاد",-1]]},
        {name:"جمال عبد الناصر", phone:"01220011224", interest:"مكتب إداري 80م — وسط البلد", source:"جوجل", stage:"negotiating", next:2, created:-19, notes:[["بيسأل على التسهيلات في السداد",-6]]},
        {name:"عمرو الشامي", phone:"01031122335", interest:"فيلا 250م — سيدي سالم", source:"توصية", stage:"new", next:-4, created:-5, notes:[["جاله رقمنا من صاحب الفيلا المجاورة",-5]]},
        {name:"إيهاب رفعت", phone:"01542233446", interest:"شقة 110م — حي الأشجار", source:"فيسبوك", stage:"contacted", next:0, created:-12, notes:[["مهتم بالتقسيط على 5 سنين",-3]]},
        {name:"سعيد المصري", phone:"01053344557", interest:"أرض 300م — فوه", source:"زيارة مباشرة", stage:"won", next:null, created:-45, value:650000, notes:[["خلصنا الورق في الشهر العقاري",-12]]},
        {name:"رمضان أبو زيد", phone:"01164455668", interest:"شقة 90م — بيلا", source:"واتساب", stage:"new", next:1, created:-2, notes:[]},
        {name:"أحمد البدري", phone:"01275566779", interest:"محل 45م — شارع الجيش", source:"إنستجرام", stage:"contacted", next:-3, created:-10, notes:[["سأل عن الإيجار والتمليك",-7]]},
        {name:"فتحي عبد الحميد", phone:"01086677880", interest:"شقة 150م — سموحة", source:"توصية", stage:"visit", next:3, created:-6, notes:[["هيجي يشوف الشقة يوم الجمعة",-2]]},
        {name:"مجدي حسين", phone:"01597788991", interest:"مكتب إداري 100م — برج النيل", source:"فيسبوك", stage:"negotiating", next:0, created:-22, notes:[["عايز يشوف عقد الصيانة",-4]]},
        {name:"يوسف الشاذلي", phone:"01018899004", interest:"فيلا 200م — كفر الشيخ", source:"جوجل", stage:"contacted", next:2, created:-9, notes:[["بعتله الفيديو الجوي للمنطقة",-4]]}
      ]
    }
  }
};
