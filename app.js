/* متابعة — تطبيق متابعة العملاء (نسخة تجريبية)
   بيانات تجريبية على المتصفح فقط، بدون أي سيرفر أو أرقام حقيقية. */
(function () {
  "use strict";

  var STAGES = [
    { key: "new", label: "جديد" },
    { key: "contacted", label: "تم التواصل" },
    { key: "visit", label: "زيارة محجوزة" },
    { key: "negotiating", label: "تفاوض" },
    { key: "won", label: "تم البيع" },
    { key: "lost", label: "خسرناها" }
  ];
  var STAGE_LABEL = {};
  STAGES.forEach(function (s) { STAGE_LABEL[s.key] = s.label; });

  var SOURCES = ["فيسبوك", "إنستجرام", "واتساب", "زيارة مباشرة", "توصية", "جوجل", "تيك توك"];
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var LS_KEY = "madar-followup-v1";

  /* ---------------- helpers ---------------- */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function toISO(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayISO() { return toISO(new Date()); }
  function parseISO(s) { var p = s.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
  function dayDiff(a, b) { return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000); }
  function fmtShort(iso) { var d = parseISO(iso); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function fmtLong(iso) { var d = parseISO(iso); return WEEKDAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; }
  function fmtStamp(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return "";
    var h = d.getHours(), m = d.getMinutes(), suffix = h >= 12 ? "م" : "ص";
    var hh = h % 12; if (hh === 0) hh = 12;
    return d.getDate() + " " + MONTHS[d.getMonth()] + "، " + hh + ":" + pad(m) + " " + suffix;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() { return "x" + Math.random().toString(36).slice(2, 9); }
  function cnt(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + " " + few;
    return n + " " + many;
  }
  function intlPhone(raw) {
    var d = String(raw || "").replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = "20" + d.slice(1);
    return d;
  }
  function waLink(phone, text) {
    return "https://wa.me/" + intlPhone(phone) + "?text=" + encodeURIComponent(text);
  }
  function telLink(phone) {
    var d = String(phone || "").replace(/\D/g, "");
    return "tel:+" + intlPhone(d);
  }

  /* ---------------- state + storage ---------------- */
  var state = {
    data: null,
    ws: "training",
    route: { view: "leads", id: null },
    filter: { stage: "all", due: false, q: "" }
  };

  function seedData() {
    var t = todayISO();
    var out = { version: 1, ws: "training", workspaces: {} };
    Object.keys(window.SEED.workspaces).forEach(function (wsId) {
      var ws = window.SEED.workspaces[wsId];
      out.workspaces[wsId] = ws.leads.map(function (l, i) {
        var notes = (l.notes || []).map(function (n, j) {
          return { id: "n" + i + j, type: "note", ts: addDays(t, n[1]) + "T11:20:00", text: n[0] };
        });
        notes.sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
        return {
          id: wsId + "-" + i,
          name: l.name,
          phone: l.phone,
          interest: l.interest,
          source: l.source,
          stage: l.stage,
          value: l.value || 0,
          created: addDays(t, l.created || -5),
          next: (l.next === null || l.next === undefined) ? null : addDays(t, l.next),
          notes: notes
        };
      });
    });
    return out;
  }

  function loadData() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && d.version === 1 && d.workspaces) return d;
      }
    } catch (e) { /* ignore and reseed */ }
    return seedData();
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state.data)); } catch (e) { /* private mode */ }
  }

  function wsMeta(id) { return window.SEED.workspaces[id] || window.SEED.workspaces.training; }
  function leads() { return state.data.workspaces[state.ws] || []; }
  function findLead(id) {
    var arr = leads();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }

  /* ---------------- derived ---------------- */
  function dueLeads() {
    var t = todayISO();
    return leads()
      .filter(function (l) { return l.next && l.next <= t && l.stage !== "won" && l.stage !== "lost"; })
      .sort(function (a, b) { return a.next < b.next ? -1 : a.next > b.next ? 1 : 0; });
  }
  function nextTag(l) {
    if (!l.next) return '<span class="next-tag none">مفيش موعد متابعة</span>';
    var d = dayDiff(l.next, todayISO());
    if (l.stage === "won" || l.stage === "lost") return '<span class="next-tag none">مقفول</span>';
    if (d < 0) return '<span class="next-tag late">متأخرة ' + (Math.abs(d) === 1 ? "يوم" : Math.abs(d) === 2 ? "يومين" : Math.abs(d) + " أيام") + '</span>';
    if (d === 0) return '<span class="next-tag due">متابعة النهاردة</span>';
    if (d === 1) return '<span class="next-tag">متابعة بكرة</span>';
    return '<span class="next-tag">متابعة ' + fmtShort(l.next) + '</span>';
  }

  /* ---------------- views ---------------- */
  function block(n, title, text) {
    return '<div class="block"><span class="block-n">' + n + '</span>' +
      '<div class="block-body"><div class="block-t">' + title + '</div>' +
      '<div class="block-x">' + text + '</div></div></div>';
  }

  function viewIntro() {
    var baBefore = [
      "العملاء في أجندة ورقية وشاتات واتساب متفرقة",
      "محدش عارف مين المفروض يتكلم النهاردة",
      "الحجز بييجي من غير تذكير، فالزحمة بتبقى في ساعة واحدة",
      "«هكلمه بكرة» … ومفيش بكرة"
    ];
    var baAfter = [
      "كل عميل ليه خطوة جاية وميعاد مكتوب",
      "شاشة «النهاردة» هي قائمة شغلك كلها",
      "رسالة تذكير قبل المعاينة أو الحصة، فالمواعيد بتتوزع",
      "تقرير يقولك العملاء جايين منين ومين بيشتري فعلاً"
    ];
    function ul(arr) {
      return '<ul>' + arr.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    }
    return '<section class="screen intro">' +
      '<div class="hero">' +
        '<span class="hero-badge">نسخة تجريبية — البيانات وهمية</span>' +
        '<h1>كل عميل ليه ميعاد،<br>ومحدش ينسى حد.</h1>' +
        '<p class="hero-lead">متابعة أداة صغيرة على الموبايل: بتسجّل كل واحد بيسأل عن شغلك، وبتقولك النهاردة مين مستني رد، وبتجهّز رسالة واتساب في ضغطة. نفس الأداة شغالة على مركز تدريب، معرض سيارات، ومعرض عقارات — لأن المشكلة واحدة.</p>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-gold btn-block" data-act="enter-demo">ادخل على العرض</button>' +
          '<button class="btn btn-ghost btn-block" data-act="goto-today">شوف شاشة «النهاردة»</button>' +
        '</div>' +
        '<div class="hero-note">دقيقة شرح وبعدها العرض جاهز — تقدر تبدّل بين مركز تدريب ومعرض سيارات ومعرض عقارات من فوق.</div>' +
      '</div>' +

      '<div class="blocks">' +
        block('١', 'المشكلة اللي بتحلها', 'كل واحد بيسأل عن شغلك بيتكتب في أجندة أو في شات واتساب، وبعدها بيغرق. اللي سأل النهاردة مش فاكر إنه سأل، واللي قال «هرد عليك» محدش رد عليه. العميل مش بيشتكي — هو بس بيسكت ويروح لحد تاني.') +
        block('٢', 'اللي بيتغير في يومك', 'الصبح بتفتح شاشة واحدة: مين ميعاده النهاردة ومين فاته. الاسم والرقم واللي عايزه قدامك، بتدوس واتساب والرسالة جاهزة، وبتحدد الميعاد الجاي في ثانية. مفيش حاجة شايلها في دماغك — كله مكتوب.') +
        block('٣', 'تكلفة إنك تسيبها زي ما هي', 'حجزين في الأسبوع بيفوتوا، والحجز بـ 600 جنيه، يبقى 4,800 جنيه في الشهر. وكمان الزحمة: ناس بتيجي في نفس الساعة وناس واقفة مستنية، لأن محدش بعت تذكير قبل الميعاد.') +
      '</div>' +

      '<div class="card ba-card"><h3>قبل وبعد</h3><div class="ba-grid">' +
        '<div class="ba-col before"><div class="ba-head">قبل</div>' + ul(baBefore) + '</div>' +
        '<div class="ba-col after"><div class="ba-head">بعد</div>' + ul(baAfter) + '</div>' +
      '</div></div>' +

      '<div class="card calc-card"><h3>لو حسبناها على مثال</h3>' +
        '<div class="calc-row"><div class="calc-k">مركز تدريب</div><div class="calc-v">حجزين × 600 ج في الأسبوع = <b>4,800 ج</b> في الشهر</div></div>' +
        '<div class="calc-row"><div class="calc-k">معرض سيارات أو عقارات</div><div class="calc-v">صفقة واحدة تتأجل شهر = ربح أكبر بكتير، وغالباً العميل بيروح لمعرض تاني</div></div>' +
        '<div class="calc-foot">أرقام افتراضية للتوضيح، مش وعد بنتيجة. حطّ رقم شغلك انت مكان الـ 600.</div>' +
      '</div>' +

      '<div class="closing">متابعة بتاخد مكان الأجندة الورقية، وسكرول الواتساب، و«هكلمه بكرة» اللي مش بتيجي.</div>' +
      '<button class="btn btn-primary btn-block" data-act="enter-demo">يلا نشوفها شغالة</button>' +
      '</section>';
  }

  function viewLeads() {
    var q = state.filter.q.trim();
    var t = todayISO();
    var all = leads();
    var list = all.filter(function (l) {
      if (state.filter.stage !== "all" && l.stage !== state.filter.stage) return false;
      if (state.filter.due && !(l.next && l.next <= t && l.stage !== "won" && l.stage !== "lost")) return false;
      if (q) {
        var hay = (l.name + " " + l.phone + " " + l.interest + " " + l.source).toLowerCase();
        if (hay.indexOf(q.toLowerCase()) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      var an = a.next || "9999-12-31", bn = b.next || "9999-12-31";
      if (an !== bn) return an < bn ? -1 : 1;
      return a.name.localeCompare(b.name, "ar");
    });

    var counts = { all: all.length };
    STAGES.forEach(function (s) { counts[s.key] = all.filter(function (l) { return l.stage === s.key; }).length; });
    var dueCount = dueLeads().length;

    var chips = '<button class="chip ' + (state.filter.stage === "all" && !state.filter.due ? "active" : "") + '" data-act="filter-stage" data-stage="all">الكل <span class="count">' + counts.all + '</span></button>' +
      '<button class="chip alert ' + (state.filter.due ? "active" : "") + '" data-act="filter-due">متابعة مستحقة <span class="count">' + dueCount + '</span></button>' +
      STAGES.map(function (s) {
        return '<button class="chip ' + (state.filter.stage === s.key && !state.filter.due ? "active" : "") + '" data-act="filter-stage" data-stage="' + s.key + '">' + s.label + ' <span class="count">' + counts[s.key] + '</span></button>';
      }).join("");

    var rows = list.map(function (l) {
      return '<article class="lead" data-act="open-lead" data-id="' + l.id + '">' +
        '<div class="lead-main">' +
          '<div class="lead-top"><span class="lead-name">' + esc(l.name) + '</span>' +
          '<span class="pill st-' + l.stage + '">' + STAGE_LABEL[l.stage] + '</span></div>' +
          '<div class="lead-sub">' + esc(l.interest) + '</div>' +
          '<div class="lead-meta">' + nextTag(l) + '<span class="src">' + esc(l.source) + '</span></div>' +
        '</div>' +
        '<button class="wa-btn" data-act="wa" data-id="' + l.id + '" aria-label="رسالة واتساب">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.97L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.06c-.24.68-1.42 1.3-1.96 1.35-.5.05-.97.23-3.28-.69-2.77-1.09-4.52-3.91-4.66-4.09-.13-.18-1.1-1.47-1.1-2.8s.7-1.98.95-2.25c.24-.27.53-.34.71-.34.18 0 .35 0 .51.01.16.01.38-.06.6.46.22.53.76 1.85.83 1.98.07.13.11.29.02.47-.09.18-.14.29-.27.45-.14.16-.29.36-.41.48-.14.13-.28.28-.12.55.16.27.71 1.17 1.53 1.9 1.05.94 1.94 1.23 2.21 1.37.27.13.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.22.6-.13.24.09 1.55.73 1.82.86.27.13.45.2.51.31.07.11.07.63-.17 1.31z"/></svg>' +
        '</button></article>';
    }).join("");

    var body = rows || '<div class="empty"><span class="emoji">🔍</span><strong>مفيش نتائج</strong><p>جرّب تغيّر الفلتر أو تكتب اسم تاني.</p></div>';

    return '<section class="screen">' +
      '<div class="screen-head"><div><h1>العملاء</h1><div class="sub">' + cnt(all.length, "عميل واحد", "عميلين", "عملاء", "عميل") + ' في النظام</div></div>' +
      '<button class="btn btn-primary btn-sm" data-act="new-lead">+ عميل جديد</button></div>' +
      '<div class="search"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input id="q" type="search" placeholder="ابحث بالاسم أو الرقم أو اللي عايزه" value="' + esc(state.filter.q) + '"></div>' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="list">' + body + '</div>' +
      '</section>';
  }

  function viewLead(l) {
    var stageBtns = STAGES.map(function (s) {
      return '<button class="stage-opt ' + (l.stage === s.key ? "active" : "") + '" data-act="set-stage" data-stage="' + s.key + '">' + s.label + '</button>';
    }).join("");

    var d = l.next ? dayDiff(l.next, todayISO()) : null;
    var dateCls = d === null ? "" : d < 0 ? "late" : d === 0 ? "due" : "";
    var dateLabel = l.next ? fmtLong(l.next) : "مفيش موعد محدد";
    var dateHint = d === null ? "" : d < 0 ? "متأخرة " + Math.abs(d) + " يوم" : d === 0 ? "النهاردة" : d === 1 ? "بكرة" : "بعد " + d + " يوم";

    var notes = (l.notes || []).slice().sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }).map(function (n) {
      return '<div class="tl-item ' + (n.type === "note" ? "note" : "system") + '">' +
        '<div class="tl-text">' + esc(n.text) + '</div>' +
        '<div class="tl-date">' + fmtStamp(n.ts) + '</div></div>';
    }).join("") || '<div class="note-line">مفيش ملاحظات لسه. أول ملاحظة بتتكتب هنا.</div>';

    return '<section class="screen">' +
      '<div class="back-row"><button class="back" data-act="back">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg> رجوع للعملاء</button></div>' +

      '<div class="card lead-hero">' +
        '<div class="hero-top"><div><div class="hero-name">' + esc(l.name) + '</div>' +
        '<div class="hero-interest">' + esc(l.interest) + '</div></div>' +
        '<span class="pill st-' + l.stage + '">' + STAGE_LABEL[l.stage] + '</span></div>' +
        '<div class="kv">' +
          '<div>الرقم<b dir="ltr">' + esc(l.phone) + '</b></div>' +
          '<div>المصدر<b>' + esc(l.source) + '</b></div>' +
          '<div>عميل من<b>' + fmtShort(l.created) + '</b></div>' +
          (l.value ? '<div>قيمة متوقعة<b>' + l.value.toLocaleString("en-US") + ' ج.م</b></div>' : '') +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-wa" data-act="wa" data-id="' + l.id + '">واتساب</button>' +
          '<a class="btn btn-ghost" href="' + telLink(l.phone) + '">اتصال</a>' +
        '</div>' +
      '</div>' +

      '<div class="card"><h3>موعد المتابعة</h3>' +
        '<div class="date-line"><div class="date-big ' + dateCls + '">' + dateLabel + '</div>' +
        (dateHint ? '<span class="pill ' + (d < 0 ? "st-lost" : "st-visit") + '">' + dateHint + '</span>' : '') + '</div>' +
        '<div class="quick-dates">' +
          '<button data-act="set-next" data-days="0">النهاردة</button>' +
          '<button data-act="set-next" data-days="1">بكرة</button>' +
          '<button data-act="set-next" data-days="3">بعد ٣ أيام</button>' +
          '<button data-act="set-next" data-days="7">الأسبوع الجاي</button>' +
          '<button data-act="set-next" data-days="0" data-clear="1" class="clear">إلغاء الموعد</button>' +
        '</div>' +
        '<input type="date" lang="ar-EG" data-act="pick-date" value="' + (l.next || "") + '">' +
      '</div>' +

      '<div class="card"><h3>المرحلة</h3><div class="stage-picker">' + stageBtns + '</div></div>' +

      '<div class="card"><h3>الملاحظات والمتابعات</h3>' +
        '<div class="timeline">' + notes + '</div>' +
        '<div class="note-box"><textarea id="note-input" placeholder="اكتب ملاحظة: اتصلت، بعت عرض، حدد معاينة..."></textarea>' +
        '<button class="btn btn-primary btn-block" data-act="add-note" data-id="' + l.id + '">أضف ملاحظة</button></div>' +
      '</div>' +
      '</section>';
  }

  function viewToday() {
    var t = todayISO();
    var list = dueLeads();
    var late = list.filter(function (l) { return l.next < t; });
    var due = list.filter(function (l) { return l.next === t; });

    function card(l) {
      var d = dayDiff(l.next, t);
      var lateTxt = d < 0 ? '<span class="next-tag late">متأخرة ' + Math.abs(d) + ' يوم</span>' : '<span class="next-tag due">النهاردة</span>';
      return '<div class="today-card">' +
        '<div class="today-head"><div style="min-width:0">' +
          '<div class="lead-top" style="justify-content:flex-start;gap:8px"><span class="lead-name">' + esc(l.name) + '</span></div>' +
          '<div class="lead-sub">' + esc(l.interest) + '</div>' +
          '<div class="lead-meta">' + lateTxt + '<span class="src">' + esc(l.source) + '</span></div>' +
        '</div><span class="pill st-' + l.stage + '">' + STAGE_LABEL[l.stage] + '</span></div>' +
        '<div class="today-actions">' +
          '<button class="btn btn-wa" data-act="wa" data-id="' + l.id + '">واتساب</button>' +
          '<button class="btn btn-ghost" data-act="today-done" data-id="' + l.id + '">اتكلمت</button>' +
          '<button class="btn btn-ghost" data-act="today-won" data-id="' + l.id + '">تم البيع</button>' +
        '</div></div>';
    }

    var html = '';
    if (late.length) {
      html += '<div class="section-title"><span class="dot"></span>متأخرة (' + late.length + ')</div>' + late.map(card).join("");
    }
    if (due.length) {
      html += '<div class="section-title due"><span class="dot"></span>مستحقة النهاردة (' + due.length + ')</div>' + due.map(card).join("");
    }
    if (!list.length) {
      html = '<div class="empty"><span class="emoji">✅</span><strong>كله متظبط النهاردة</strong><p>مفيش عميل مستني رد. أي متابعة جديدة هتظهر هنا أول ما يحين ميعادها.</p></div>';
    }

    return '<section class="screen">' +
      '<div class="screen-head"><div><h1>النهاردة</h1><div class="sub">' + fmtLong(t) + '</div></div></div>' +
      '<div class="stat-strip">' +
        '<div class="stat late"><div class="n">' + late.length + '</div><div class="l">متابعة متأخرة</div></div>' +
        '<div class="stat due"><div class="n">' + due.length + '</div><div class="l">مستحقة النهاردة</div></div>' +
        '<div class="stat"><div class="n">' + leads().length + '</div><div class="l">إجمالي العملاء</div></div>' +
      '</div>' + html +
      '</section>';
  }

  function viewReports() {
    var all = leads();
    var now = new Date();
    var monthKey = now.getFullYear() + "-" + pad(now.getMonth() + 1);
    var monthLeads = all.filter(function (l) { return (l.created || "").slice(0, 7) === monthKey; });
    var won = all.filter(function (l) { return l.stage === "won"; });
    var lost = all.filter(function (l) { return l.stage === "lost"; });
    var decided = won.length + lost.length;
    var winRate = decided ? Math.round((won.length / decided) * 100) : 0;
    var totalValue = won.reduce(function (s, l) { return s + (l.value || 0); }, 0);
    var lateCount = dueLeads().filter(function (l) { return l.next < todayISO(); }).length;

    var bySource = {};
    SOURCES.forEach(function (s) { bySource[s] = { total: 0, won: 0 }; });
    all.forEach(function (l) {
      if (!bySource[l.source]) bySource[l.source] = { total: 0, won: 0 };
      bySource[l.source].total++;
      if (l.stage === "won") bySource[l.source].won++;
    });
    var sourceRows = Object.keys(bySource)
      .filter(function (k) { return bySource[k].total > 0; })
      .sort(function (a, b) { return bySource[b].total - bySource[a].total; });
    var maxSource = sourceRows.length ? bySource[sourceRows[0]].total : 1;
    var bestSource = sourceRows.length ? sourceRows[0] : "—";

    var funnel = STAGES.filter(function (s) { return s.key !== "lost"; }).map(function (s) {
      var n = all.filter(function (l) { return l.stage === s.key; }).length;
      var pct = all.length ? Math.round((n / all.length) * 100) : 0;
      return '<div class="bar-row"><div class="bar-top"><span>' + s.label + '</span>' +
        '<span>' + n + ' · ' + pct + '%</span></div>' +
        '<div class="bar-track"><div class="bar-fill' + (s.key === "won" ? " green" : "") + '" style="width:' + Math.max(pct, 2) + '%"></div></div></div>';
    }).join("");

    var sourceBars = sourceRows.map(function (s, i) {
      var v = bySource[s];
      var w = Math.round((v.total / maxSource) * 100);
      return '<div class="bar-row"><div class="bar-top"><span>' + esc(s) + '</span>' +
        '<span>' + cnt(v.total, "عميل واحد", "عميلين", "عملاء", "عميل") + ' · ' +
        (v.won ? cnt(v.won, "صفقة واحدة", "صفقتين", "صفقات", "صفقة") : "مفيش صفقات") + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill ' + (i === 0 ? "gold" : "") + '" style="width:' + Math.max(w, 3) + '%"></div></div></div>';
    }).join("");

    return '<section class="screen">' +
      '<div class="screen-head"><div><h1>التقارير</h1><div class="sub">' + esc(wsMeta(state.ws).business) + '</div></div></div>' +
      '<div class="rep-grid">' +
        '<div class="rep"><div class="n">' + monthLeads.length + '</div><div class="l">عميل الشهر ده</div></div>' +
        '<div class="rep"><div class="n">' + won.length + '</div><div class="l">صفقات تمت</div>' +
          (totalValue ? '<div class="hint">' + totalValue.toLocaleString("en-US") + ' ج.م</div>' : '') + '</div>' +
        '<div class="rep"><div class="n">' + winRate + '%</div><div class="l">نسبة الإغلاق</div>' +
          '<div class="hint">' + won.length + ' بيع من ' + decided + ' قرار</div></div>' +
        '<div class="rep"><div class="n" style="color:var(--red)">' + lateCount + '</div><div class="l">متابعة متأخرة</div>' +
          '<div class="hint">محتاجة رد</div></div>' +
      '</div>' +
      '<div class="card" style="margin-top:10px"><h3>أفضل مصدر للعملاء</h3>' +
        '<div style="font-size:19px;font-weight:800;margin-bottom:10px">' + esc(bestSource) + '</div>' +
        '<div class="bars">' + sourceBars + '</div></div>' +
      '<div class="card"><h3>العملاء على المراحل</h3><div class="funnel">' + funnel + '</div>' +
        '<div class="note-line">' + all.length + ' عميل في النظام، منهم ' + lost.length + ' خرجوا من المسار. الأرقام بتتحسب من البيانات المسجلة على الجهاز ده.</div></div>' +
      '</section>';
  }

  /* ---------------- render ---------------- */
  function render() {
    var app = document.getElementById("app");
    var r = state.route;
    var html;
    if (r.view === "lead") {
      var l = findLead(r.id);
      html = l ? viewLead(l) : viewLeads();
    } else if (r.view === "today") html = viewToday();
    else if (r.view === "reports") html = viewReports();
    else if (r.view === "intro") html = viewIntro();
    else html = viewLeads();
    app.innerHTML = html;
    var active = (r.view === "lead") ? "leads" : r.view;
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === active);
    });
    var badge = document.getElementById("today-badge");
    var n = dueLeads().length;
    if (n) { badge.textContent = n; badge.hidden = false; } else { badge.hidden = true; }
    window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  }

  function go(view, id) {
    state.route = { view: view, id: id || null };
    var hash = "#/" + view + (id ? "/" + id : "");
    if (location.hash !== hash) history.pushState(null, "", hash);
    render();
  }

  function routeFromHash() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    var parts = h.split("/");
    if (parts[0] === "lead" && parts[1]) return { view: "lead", id: parts[1] };
    if (parts[0] === "today" || parts[0] === "reports" || parts[0] === "leads" || parts[0] === "intro") return { view: parts[0], id: null };
    return { view: "intro", id: null };
  }

  /* ---------------- toast + sheets ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function openSheet(html) {
    var root = document.getElementById("modal-root");
    root.innerHTML = '<div class="overlay" data-act="overlay"><div class="sheet" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.style.overflow = "hidden";
  }
  function closeSheet() {
    document.getElementById("modal-root").innerHTML = "";
    document.body.style.overflow = "";
  }
  function sheetHead(title) {
    return '<div class="sheet-head"><h2>' + title + '</h2>' +
      '<button class="sheet-close" data-act="close-sheet" aria-label="إغلاق">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>';
  }

  /* ---------------- actions ---------------- */
  function openWaSheet(id) {
    var l = findLead(id);
    if (!l) return;
    var ws = wsMeta(state.ws);
    var dateTxt = l.next ? fmtLong(l.next) : "قريب";
    function fill(tpl) {
      return tpl.replace(/\{name\}/g, l.name).replace(/\{business\}/g, ws.business)
        .replace(/\{interest\}/g, l.interest).replace(/\{date\}/g, dateTxt);
    }
    var tpls = [
      { title: "تذكير بموعد", text: fill(ws.templates.reminder) },
      { title: "متابعة عميل بارد", text: fill(ws.templates.cold) }
    ];
    state.waLead = l;
    state.waTpl = 0;
    openSheet(sheetHead("رسالة واتساب لـ " + esc(l.name)) +
      '<div class="seg">' + tpls.map(function (t, i) {
        return '<button class="seg-btn ' + (i === 0 ? "active" : "") + '" data-act="pick-tpl" data-i="' + i + '">' + t.title + '</button>';
      }).join("") + '</div>' +
      '<div class="field"><label>نص الرسالة (تقدر تعدّله)</label>' +
      '<textarea id="wa-text" style="min-height:110px">' + esc(tpls[0].text) + '</textarea></div>' +
      '<div class="sheet-actions"><button class="btn btn-wa btn-block" data-act="send-wa" data-id="' + l.id + '">افتح واتساب وابعت</button></div>' +
      '<div class="note-line">الرسالة بتتفتح جاهزة في واتساب، وبتتبعت من رقمك. المتابعة بتتسجل لوحدها.</div>');
    state.waTpls = tpls;
  }

  function openReschedule(id) {
    var l = findLead(id);
    if (!l) return;
    openSheet(sheetHead("تأجيل متابعة " + esc(l.name)) +
      '<div class="quick-dates" style="flex-direction:column">' +
        '<button class="btn btn-ghost btn-block" data-act="resched" data-id="' + l.id + '" data-days="1">بكرة</button>' +
        '<button class="btn btn-ghost btn-block" data-act="resched" data-id="' + l.id + '" data-days="2">بعد يومين</button>' +
        '<button class="btn btn-ghost btn-block" data-act="resched" data-id="' + l.id + '" data-days="7">الأسبوع الجاي</button>' +
        '<button class="btn btn-ghost btn-block" data-act="resched" data-id="' + l.id + '" data-days="30">الشهر الجاي</button>' +
      '</div>');
  }

  function openNewLead() {
    openSheet(sheetHead("عميل جديد") +
      '<div class="field"><label>الاسم</label><input id="f-name" placeholder="اسم العميل"></div>' +
      '<div class="field"><label>رقم الموبايل</label><input id="f-phone" inputmode="tel" placeholder="01xxxxxxxxx" dir="ltr"></div>' +
      '<div class="field"><label>عايز إيه</label><input id="f-interest" placeholder="الكورس أو العربية أو الوحدة"></div>' +
      '<div class="field"><label>المصدر</label><select id="f-source">' + SOURCES.map(function (s) { return '<option>' + s + '</option>'; }).join("") + '</select></div>' +
      '<div class="field"><label>المرحلة</label><select id="f-stage">' + STAGES.map(function (s) { return '<option value="' + s.key + '">' + s.label + '</option>'; }).join("") + '</select></div>' +
      '<div class="field"><label>ميعاد المتابعة</label><input type="date" lang="ar-EG" id="f-next" value="' + todayISO() + '"></div>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-act="save-lead">حفظ العميل</button></div>');
  }

  function openSettings() {
    var ws = wsMeta(state.ws);
    openSheet(sheetHead("الإعدادات") +
      '<div class="card" style="box-shadow:none;border-color:var(--line)"><h3>النشاط التجريبي</h3>' +
      '<div style="font-weight:800;font-size:15px">' + esc(ws.business) + '</div>' +
      '<div class="note-line">' + esc(ws.place) + ' · ' + esc(ws.label) + '</div>' +
      '<div class="note-line">غيّر النشاط من القائمة اللي فوق عشان تشوف نفس الأداة وهي شغالة على مركز تدريب أو معرض سيارات أو معرض عقارات.</div></div>' +
      '<div class="card" style="box-shadow:none"><h3>عن النسخة دي</h3>' +
      '<div class="note-line">نسخة تجريبية للعرض: الأسماء والأرقام كلها افتراضية، ومفيش أي بيانات عملاء حقيقية. البيانات محفوظة على المتصفح ده بس، يعني أي إضافة بتفضل موجودة بعد ما تقفل الصفحة وتفتحها تاني.</div></div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost btn-block" data-act="goto-intro">شوف صفحة الشرح</button></div>' +
      '<div class="sheet-actions"><button class="btn btn-danger btn-block" data-act="reset-demo">إرجاع البيانات التجريبية من الأول</button></div>' +
      '<div class="note-line" style="text-align:center;margin-top:10px">متابعة — من مدار</div>');
  }

  function addNote(id, text) {
    var l = findLead(id);
    if (!l || !text.trim()) return;
    l.notes = l.notes || [];
    l.notes.push({ id: uid(), type: "note", ts: new Date().toISOString(), text: text.trim() });
    save();
  }
  function systemNote(l, text) {
    l.notes = l.notes || [];
    l.notes.push({ id: uid(), type: "system", ts: new Date().toISOString(), text: text });
  }

  /* ---------------- events ---------------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var id = el.getAttribute("data-id");

    if (act === "overlay") {
      if (e.target === el) closeSheet();
      return;
    }
    if (act === "close-sheet") { closeSheet(); return; }

    if (act === "open-lead") { go("lead", el.getAttribute("data-id")); return; }
    if (act === "back") { go("leads"); return; }
    if (act === "new-lead") { openNewLead(); return; }
    if (act === "enter-demo") { go("leads"); return; }
    if (act === "goto-today") { go("today"); return; }
    if (act === "goto-intro") { closeSheet(); go("intro"); return; }

    if (act === "filter-stage") {
      state.filter.stage = el.getAttribute("data-stage");
      state.filter.due = false;
      render(); return;
    }
    if (act === "filter-due") {
      state.filter.due = !state.filter.due;
      state.filter.stage = "all";
      render(); return;
    }

    if (act === "wa") { e.preventDefault(); e.stopPropagation(); openWaSheet(id); return; }

    if (act === "pick-tpl") {
      var i = Number(el.getAttribute("data-i"));
      state.waTpl = i;
      Array.prototype.forEach.call(document.querySelectorAll(".seg-btn"), function (t, j) {
        t.classList.toggle("active", j === i);
      });
      var ta = document.getElementById("wa-text");
      if (ta && state.waTpls) ta.value = state.waTpls[i].text;
      return;
    }
    if (act === "send-wa") {
      var lead = findLead(id);
      var text = document.getElementById("wa-text").value;
      if (!lead) return;
      if (lead.stage === "new") { lead.stage = "contacted"; systemNote(lead, "اتبعتت رسالة واتساب — المرحلة اتغيرت لـ تم التواصل"); }
      else { systemNote(lead, "اتبعتت رسالة واتساب"); }
      save();
      window.open(waLink(lead.phone, text), "_blank");
      closeSheet();
      toast("الرسالة جاهزة في واتساب");
      render();
      return;
    }

    if (act === "set-stage") {
      var l1 = findLead(state.route.id);
      if (!l1) return;
      var st = el.getAttribute("data-stage");
      if (l1.stage !== st) {
        systemNote(l1, "المرحلة اتغيرت من «" + STAGE_LABEL[l1.stage] + "» لـ «" + STAGE_LABEL[st] + "»");
        l1.stage = st;
        if (st === "won" || st === "lost") l1.next = null;
        save();
      }
      render(); return;
    }

    if (act === "set-next") {
      var l2 = findLead(state.route.id);
      if (!l2) return;
      if (el.getAttribute("data-clear")) {
        l2.next = null;
        systemNote(l2, "اتلغى موعد المتابعة");
      } else {
        var days = Number(el.getAttribute("data-days"));
        l2.next = addDays(todayISO(), days);
        systemNote(l2, "موعد المتابعة اتحدد: " + fmtLong(l2.next));
      }
      save(); render(); return;
    }

    if (act === "add-note") {
      var ta2 = document.getElementById("note-input");
      var val = ta2 ? ta2.value : "";
      if (!val.trim()) { toast("اكتب الملاحظة الأول"); return; }
      addNote(id, val);
      render();
      toast("الملاحظة اتسجلت");
      return;
    }

    if (act === "today-done") {
      var l3 = findLead(id);
      if (!l3) return;
      addNote(id, "اتكلمت مع العميل");
      l3.next = addDays(todayISO(), 3);
      systemNote(l3, "متابعة جديدة: " + fmtLong(l3.next));
      save(); render(); toast("اتسجلت المتابعة، والعميل رجع بعد ٣ أيام");
      return;
    }
    if (act === "today-won") {
      var l4 = findLead(id);
      if (!l4) return;
      systemNote(l4, "المرحلة اتغيرت من «" + STAGE_LABEL[l4.stage] + "» لـ «تم البيع»");
      l4.stage = "won";
      l4.next = null;
      save(); render(); toast("مبروك، اتسجلت كصفقة تمت");
      return;
    }
    if (act === "resched") {
      var l5 = findLead(id);
      if (!l5) return;
      l5.next = addDays(todayISO(), Number(el.getAttribute("data-days")));
      systemNote(l5, "اتأجلت المتابعة لـ " + fmtLong(l5.next));
      save(); closeSheet(); render(); toast("اتأجلت المتابعة");
      return;
    }

    if (act === "save-lead") {
      var name = document.getElementById("f-name").value.trim();
      var phone = document.getElementById("f-phone").value.trim();
      var interest = document.getElementById("f-interest").value.trim();
      var source = document.getElementById("f-source").value;
      var stage = document.getElementById("f-stage").value;
      var next = document.getElementById("f-next").value || null;
      if (!name) { toast("اكتب اسم العميل"); return; }
      if (phone.replace(/\D/g, "").length < 9) { toast("رقم الموبايل ناقص"); return; }
      var lead = {
        id: state.ws + "-" + uid(), name: name, phone: phone,
        interest: interest || "لسه مش محدد", source: source, stage: stage,
        value: 0, created: todayISO(), next: next, notes: []
      };
      state.data.workspaces[state.ws].push(lead);
      save(); closeSheet(); go("lead", lead.id); toast("العميل اتضاف");
      return;
    }

    if (act === "reset-demo") {
      state.data = seedData();
      save(); closeSheet(); go("leads"); toast("رجعت البيانات التجريبية زي الأول");
      return;
    }
  });

  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el.id === "workspace-switch") {
      state.ws = el.value;
      state.data.ws = el.value;
      state.filter = { stage: "all", due: false, q: "" };
      save();
      go("leads");
      toast(wsMeta(state.ws).business);
      return;
    }
    if (el.getAttribute("data-act") === "pick-date") {
      var l = findLead(state.route.id);
      if (!l) return;
      l.next = el.value || null;
      systemNote(l, l.next ? "موعد المتابعة اتحدد: " + fmtLong(l.next) : "اتلغى موعد المتابعة");
      save(); render(); return;
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "q") {
      state.filter.q = e.target.value;
      var caret = e.target.selectionStart;
      render();
      var q = document.getElementById("q");
      if (q) { q.focus(); try { q.setSelectionRange(caret, caret); } catch (err) {} }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSheet();
  });

  document.getElementById("tabbar").addEventListener("click", function (e) {
    var b = e.target.closest(".tab");
    if (!b) return;
    go(b.getAttribute("data-tab"));
  });
  document.getElementById("btn-settings").addEventListener("click", openSettings);
  document.getElementById("btn-help").addEventListener("click", function () { go("intro"); });

  window.addEventListener("popstate", function () {
    state.route = routeFromHash();
    render();
  });

  /* ---------------- boot ---------------- */
  function boot() {
    state.data = loadData();
    state.ws = state.data.ws || "training";
    var sel = document.getElementById("workspace-switch");
    sel.innerHTML = Object.keys(window.SEED.workspaces).map(function (k) {
      var w = window.SEED.workspaces[k];
      return '<option value="' + k + '"' + (k === state.ws ? " selected" : "") + '>' + w.label + '</option>';
    }).join("");
    state.route = routeFromHash();
    if (!location.hash) history.replaceState(null, "", "#/intro");
    save();
    render();
  }
  boot();
})();
