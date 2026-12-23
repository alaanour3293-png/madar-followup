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
    bookingsDay: null,
    filter: { stage: "all", due: false, q: "" }
  };

  function seedData() {
    var t = todayISO();
    var out = { version: 2, ws: "training", workspaces: {} };
    Object.keys(window.SEED.workspaces).forEach(function (wsId) {
      var ws = window.SEED.workspaces[wsId];
      var seedLeads = ws.leads;
      out.workspaces[wsId] = { leads: [], bookings: [] };
      out.workspaces[wsId].leads = seedLeads.map(function (l, i) {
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
      out.workspaces[wsId].bookings = (ws.bookings || []).map(function (b, i) {
        var lead = (b.lead === 0 || b.lead) ? seedLeads[b.lead] : null;
        return {
          id: wsId + "-bk" + i,
          leadId: lead ? wsId + "-" + b.lead : null,
          name: lead ? lead.name : b.name,
          phone: lead ? lead.phone : b.phone,
          service: b.service,
          date: addDays(t, b.day),
          time: b.time,
          status: b.status,
          sentConfirm: false,
          sentDay: false,
          sentHours: false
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
        if (d && d.version === 2 && d.workspaces) return d;
      }
    } catch (e) { /* ignore and reseed */ }
    return seedData();
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state.data)); } catch (e) { /* private mode */ }
  }

  function wsMeta(id) { return window.SEED.workspaces[id] || window.SEED.workspaces.training; }
  function wsData() { return state.data.workspaces[state.ws] || { leads: [], bookings: [] }; }
  function leads() { return wsData().leads || []; }
  function bookings() { return wsData().bookings || []; }
  function findLead(id) {
    var arr = leads();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }
  function findBooking(id) {
    var arr = bookings();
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

  /* ---------------- bookings helpers ---------------- */
  var STATUS_LABEL = { confirmed: "مؤكد", pending: "مبدئي", came: "حضر", noshow: "مجاش" };
  var STATUS_CLASS = { confirmed: "bk-confirmed", pending: "bk-pending", came: "bk-came", noshow: "bk-noshow" };

  function timeMin(t) { var p = String(t || "0:0").split(":").map(Number); return p[0] * 60 + (p[1] || 0); }
  function fmtTime(t) {
    var p = String(t || "0:0").split(":").map(Number), h = p[0], m = p[1] || 0;
    var suffix = h >= 12 ? "م" : "ص";
    var hh = h % 12; if (hh === 0) hh = 12;
    return hh + ":" + pad(m) + " " + suffix;
  }
  function slotCap() { var c = wsMeta(state.ws).capacity || {}; return c.perSlot || 2; }
  function slotTimes() {
    var c = wsMeta(state.ws).capacity || { open: 10, close: 20, perSlot: 2 };
    var out = [];
    for (var h = c.open; h < c.close; h++) out.push(pad(h) + ":00");
    return out;
  }
  function bookingsOn(iso) {
    return bookings().filter(function (b) { return b.date === iso; })
      .sort(function (a, b) { return timeMin(a.time) - timeMin(b.time); });
  }
  function bookingsAt(iso, time) {
    return bookingsOn(iso).filter(function (b) { return b.time === time; });
  }
  function leadBooking(leadId) {
    var t = todayISO();
    return bookings().filter(function (b) {
      return b.leadId === leadId && b.date >= t && b.status !== "noshow";
    }).sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; })[0] || null;
  }
  function bookingWhen(b) {
    var d = dayDiff(b.date, todayISO());
    var day = d === 0 ? "النهاردة" : d === 1 ? "بكرة" : d === -1 ? "امبارح" : fmtLong(b.date);
    return day + " · " + fmtTime(b.time);
  }
  function reminderKind(b) {
    if (b.status === "came" || b.status === "noshow") return null;
    var t = todayISO(), now = new Date();
    var d = dayDiff(b.date, t);
    if (d === 1 && !b.sentDay) return "dayBefore";
    if (d === 0) {
      var mins = timeMin(b.time) - (now.getHours() * 60 + now.getMinutes());
      if (mins > 0 && mins <= 120 && !b.sentHours) return "twoHours";
    }
    return null;
  }
  function dueReminders() {
    return bookings().filter(function (b) { return reminderKind(b); })
      .sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; });
  }
  function bookingText(b, kind) {
    var ws = wsMeta(state.ws);
    var tpl = kind === "confirm" ? ws.templates.confirm : kind === "dayBefore" ? ws.templates.dayBefore : ws.templates.twoHours;
    return String(tpl)
      .replace(/\{name\}/g, b.name)
      .replace(/\{business\}/g, ws.business)
      .replace(/\{service\}/g, b.service)
      .replace(/\{date\}/g, fmtLong(b.date))
      .replace(/\{time\}/g, fmtTime(b.time));
  }

  /* ---------------- views ---------------- */
  function block(n, title, text) {
    return '<div class="block"><span class="block-n">' + n + '</span>' +
      '<div class="block-body"><div class="block-t">' + title + '</div>' +
      '<div class="block-x">' + text + '</div></div></div>';
  }

  function viewIntro() {
    var baBefore = [
      "الحجوزات في أجندة ورقية وشاتات واتساب متفرقة",
      "محدش عارف أي ساعة مليانة وأي ساعة فاضية، فالزحمة في ساعة والفاضي في ساعة",
      "العميل بينسى ميعاده أو يتأخر، ومحدش فاكره قبلها",
      "العملاء اللي سألوا وما حجزوش بيسيبوا من غير متابعة"
    ];
    var baAfter = [
      "كل ساعة واضحة: مين جاي فيها، وفيها مكان ولا لأ",
      "الحجز بيتسجل من صفحة العميل في ثانية، والتوزيع على الساعات اللي فيها مكان",
      "تأكيد فور الحجز، وتذكير قبلها بيوم وقبلها بساعتين في ضغطة",
      "نفس الشاشة بتتابع اللي لسه ما حجزوش، وتقرير بالأرقام"
    ];
    function ul(arr) {
      return '<ul>' + arr.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    }
    return '<section class="screen intro">' +
      '<div class="hero">' +
        '<span class="hero-badge">نسخة تجريبية — البيانات وهمية</span>' +
        '<h1>وزّع المواعيد،<br>وفكّر كل عميل قبلها.</h1>' +
        '<p class="hero-lead">متابعة أداة صغيرة على الموبايل: بتحجز المواعيد على ساعات اليوم، وبتوريك أي ساعة مليانة وأي ساعة فيها مكان، وبتجهّز رسالة واتساب للتأكيد والتذكير في ضغطة. ونفس المكان بتتابع فيه اللي لسه ما حجزوش. تنفع لمركز تدريب، معرض سيارات، أو معرض عقارات.</p>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-gold btn-block" data-act="enter-demo">ادخل على العرض</button>' +
          '<button class="btn btn-ghost btn-block" data-act="goto-bookings">شوف جدول الحجوزات</button>' +
        '</div>' +
        '<div class="hero-note">دقيقة شرح وبعدها العرض جاهز — تقدر تبدّل بين مركز تدريب ومعرض سيارات ومعرض عقارات من فوق.</div>' +
      '</div>' +

      '<div class="blocks">' +
        block('١', 'المشكلة اللي بتحلها', 'الحجوزات بتتكتب في أجندة أو في شات واتساب، والنتيجة إن اليوم بيبقى زحمة في ساعة وفاضي في ساعة. والعميل اللي حجز بينسى أو يتأخر، ومحدش فاكره قبلها. واللي سأل وما حجزش بيضيع من غير متابعة.') +
        block('٢', 'اللي بيتغير في يومك', 'الصبح بتفتح شاشة الحجوزات: كل ساعة في اليوم، مين جاي فيها، وأي ساعة مليانة وأي ساعة فيها مكان. بتحجز في الساعة اللي فيها مكان، والرسالة بتتجهز لوحدها: تأكيد فور الحجز، تذكير قبلها بيوم، وتذكير قبلها بساعتين. وشاشة النهاردة بتقولك مين مستني رد.') +
        block('٣', 'تكلفة إنك تسيبها زي ما هي', 'حجزين في الأسبوع بيفوتوا لأن محدش فكّر العميل، والحجز بـ 600 جنيه، يبقى 4,800 جنيه في الشهر. وكمان الزحمة: ناس بتيجي في نفس الساعة وناس واقفة مستنية، ومحدش عارف مين المفروض يجي إمتى.') +
      '</div>' +

      '<div class="card ba-card"><h3>قبل وبعد</h3><div class="ba-grid">' +
        '<div class="ba-col before"><div class="ba-head">قبل</div>' + ul(baBefore) + '</div>' +
        '<div class="ba-col after"><div class="ba-head">بعد</div>' + ul(baAfter) + '</div>' +
      '</div></div>' +

      '<div class="card calc-card"><h3>لو حسبناها على مثال</h3>' +
        '<div class="calc-row"><div class="calc-k">مركز تدريب</div><div class="calc-v">حجزين × 600 ج في الأسبوع = <b>4,800 ج</b> في الشهر</div></div>' +
        '<div class="calc-row"><div class="calc-k">معرض سيارات أو عقارات</div><div class="calc-v">معاينة واحدة بتتأجل أو بتتفوّت = عميل بيروح لمعرض تاني، والرقم أكبر بكتير</div></div>' +
        '<div class="calc-foot">أرقام افتراضية للتوضيح، مش وعد بنتيجة. حطّ رقم شغلك انت مكان الـ 600.</div>' +
      '</div>' +

      '<div class="closing">متابعة بتاخد مكان الأجندة الورقية، وسكرول الواتساب، و«هكلمه بكرة» اللي مش بتيجي — وبتخلي كل حجز له ميعاد وتذكير.</div>' +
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
    var bk = leadBooking(l.id);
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
        (bk ? '<div class="lead-booking"><span>حجزه</span><b>' + bookingWhen(bk) + '</b>' +
          '<span class="pill ' + STATUS_CLASS[bk.status] + '">' + STATUS_LABEL[bk.status] + '</span></div>' : '') +
        '<div class="hero-actions">' +
          '<button class="btn btn-wa" data-act="wa" data-id="' + l.id + '">واتساب</button>' +
          '<button class="btn btn-gold" data-act="book-lead" data-id="' + l.id + '">' + (bk ? "تعديل الحجز" : "احجز موعد") + '</button>' +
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

    var bToday = bookingsOn(t);
    var bStrip = '';
    if (bToday.length) {
      bStrip = '<div class="section-title"><span class="dot gold"></span>حجوزات النهاردة (' + bToday.length + ')</div>' +
        '<div class="card bk-strip">' + bToday.map(function (b) {
          return '<div class="bk-mini" data-act="open-booking" data-id="' + b.id + '">' +
            '<span class="bk-mini-t">' + fmtTime(b.time) + '</span>' +
            '<span class="bk-mini-n">' + esc(b.name) + '<em>' + esc(b.service) + '</em></span>' +
            '<span class="pill ' + STATUS_CLASS[b.status] + '">' + STATUS_LABEL[b.status] + '</span></div>';
        }).join('') + '</div>' +
        '<button class="btn btn-ghost btn-block" data-act="goto-bookings" style="margin-bottom:10px">شوف جدول اليوم كامل</button>';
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
        '<div class="stat"><div class="n">' + bToday.length + '</div><div class="l">حجوزات النهاردة</div></div>' +
      '</div>' + bStrip + html +
      '</section>';
  }

  function bookingRow(b) {
    var rk = reminderKind(b);
    var icon = '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.97L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.06c-.24.68-1.42 1.3-1.96 1.35-.5.05-.97.23-3.28-.69-2.77-1.09-4.52-3.91-4.66-4.09-.13-.18-1.1-1.47-1.1-2.8s.7-1.98.95-2.25c.24-.27.53-.34.71-.34.18 0 .35 0 .51.01.16.01.38-.06.6.46.22.53.76 1.85.83 1.98.07.13.11.29.02.47-.09.18-.14.29-.27.45-.14.16-.29.36-.41.48-.14.13-.28.28-.12.55.16.27.71 1.17 1.53 1.9 1.05.94 1.94 1.23 2.21 1.37.27.13.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.22.6-.13.24.09 1.55.73 1.82.86.27.13.45.2.51.31.07.11.07.63-.17 1.31z"/></svg>';
    return '<div class="bk-row" data-act="open-booking" data-id="' + b.id + '">' +
      '<div class="bk-main"><div class="bk-name">' + esc(b.name) + '</div>' +
      '<div class="bk-svc">' + esc(b.service) + '</div></div>' +
      '<span class="pill ' + STATUS_CLASS[b.status] + '">' + STATUS_LABEL[b.status] + '</span>' +
      '<button class="wa-btn sm" data-act="book-wa" data-id="' + b.id + '" data-kind="' + (rk || "confirm") + '" aria-label="رسالة واتساب">' + icon + '</button>' +
      '</div>';
  }

  function viewBookings() {
    var day = state.bookingsDay || todayISO();
    var cap = slotCap();
    var dayList = bookingsOn(day);
    var byTime = {};
    dayList.forEach(function (b) { (byTime[b.time] = byTime[b.time] || []).push(b); });

    var strip = "";
    for (var i = -1; i <= 6; i++) {
      var iso = addDays(todayISO(), i);
      var n = bookingsOn(iso).length;
      var lbl = i === 0 ? "النهاردة" : i === 1 ? "بكرة" : WEEKDAYS[parseISO(iso).getDay()];
      strip += '<button class="day-chip ' + (iso === day ? "active" : "") + '" data-act="book-day" data-date="' + iso + '">' +
        '<span class="dc-d">' + parseISO(iso).getDate() + '</span>' +
        '<span class="dc-l">' + lbl + '</span>' +
        '<span class="dc-n">' + (n ? n + " حجز" : "فاضي") + '</span></button>';
    }

    var full = 0, partly = 0, empty = 0;
    var slots = slotTimes().map(function (tm) {
      var bs = byTime[tm] || [];
      var used = bs.length;
      var free = Math.max(cap - used, 0);
      var cls = used >= cap ? "full" : used === 0 ? "slot-empty" : "open";
      if (cls === "full") full++; else if (cls === "slot-empty") empty++; else partly++;
      var label = used >= cap ? "مكتمل" : used === 0 ? "فاضي" : "فيه " + free + (free === 1 ? " مكان" : " أماكن");
      var bars = "";
      for (var k = 0; k < cap; k++) bars += '<span class="seg' + (k < used ? " on" : "") + '"></span>';
      return '<div class="slot ' + cls + '">' +
        '<div class="slot-head">' +
          '<div class="slot-time">' + fmtTime(tm) + '</div>' +
          '<div class="slot-meta"><span class="slot-count">' + used + '/' + cap + '</span>' +
            '<span class="slot-state">' + label + '</span></div>' +
        '</div>' +
        '<div class="slot-bars">' + bars + '</div>' +
        (bs.length ? '<div class="slot-list">' + bs.map(bookingRow).join("") + '</div>' : '') +
        (used < cap ? '<button class="slot-add" data-act="book-slot" data-time="' + tm + '">+ احجز في الساعة دي</button>' : '') +
        '</div>';
    }).join("");

    var rem = dueReminders();
    var remRows = rem.length ? '<div class="rem-scroll">' + rem.map(function (b) {
      var kind = reminderKind(b);
      var lbl = kind === "dayBefore" ? "قبلها بيوم" : "قبلها ساعتين";
      return '<button class="rem-chip" data-act="book-wa" data-id="' + b.id + '" data-kind="' + kind + '">' +
        '<span class="rc-tag">' + lbl + '</span>' +
        '<span class="rc-name">' + esc(b.name) + '</span>' +
        '<span class="rc-when">' + bookingWhen(b) + '</span>' +
        '<span class="rc-cta">واتساب ←</span></button>';
    }).join("") + '</div>'
      : '<div class="note-line">مفيش تذكيرات مستحقة دلوقتي. التذكير بيظهر لوحده قبل الحجز بيوم، وقبلها بساعتين.</div>';

    var d = dayDiff(day, todayISO());
    var dayLabel = d === 0 ? "النهاردة" : d === 1 ? "بكرة" : d === -1 ? "امبارح" : fmtLong(day);

    return '<section class="screen">' +
      '<div class="screen-head"><div><h1>الحجوزات</h1><div class="sub">' + dayLabel + ' · ' + dayList.length + ' حجز</div></div>' +
        '<button class="btn btn-primary btn-sm" data-act="new-booking">+ حجز</button></div>' +
      '<div class="days">' + strip + '</div>' +
      '<div class="cap-card">' +
        '<div class="cap-sum">' +
          '<div class="cap-item cap-full"><b>' + full + '</b><span>ساعة مليانة</span></div>' +
          '<div class="cap-item cap-open"><b>' + partly + '</b><span>فيها مكان</span></div>' +
          '<div class="cap-item cap-empty"><b>' + empty + '</b><span>فاضية</span></div>' +
        '</div>' +
        '<div class="cap-hint">وزّع الحجوزات على الساعات اللي فيها مكان، عشان اليوم ما يبقاش زحمة في ساعة وفاضي في ساعة.</div>' +
      '</div>' +
      '<div class="card rem-card"><h3>تذكيرات مستحقة' + (rem.length ? ' (' + rem.length + ')' : '') + '</h3>' + remRows + '</div>' +
      '<div class="section-title"><span class="dot gold"></span>جدول اليوم ساعة بساعة</div>' +
      '<div class="slots">' + slots + '</div>' +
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
    var monthBookings = bookings().filter(function (b) { return (b.date || "").slice(0, 7) === monthKey; });
    var came = bookings().filter(function (b) { return b.status === "came"; }).length;
    var noShow = bookings().filter(function (b) { return b.status === "noshow"; }).length;
    var showRate = (came + noShow) ? Math.round((came / (came + noShow)) * 100) : 0;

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
        '<div class="rep"><div class="n">' + monthBookings.length + '</div><div class="l">حجوزات الشهر</div>' +
          '<div class="hint">' + bookingsOn(todayISO()).length + ' حجز النهاردة</div></div>' +
        '<div class="rep"><div class="n">' + showRate + '%</div><div class="l">نسبة الحضور</div>' +
          '<div class="hint">' + came + ' حضروا · ' + noShow + ' مجاش</div></div>' +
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
    } else if (r.view === "bookings") html = viewBookings();
    else if (r.view === "today") html = viewToday();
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
    var bb = document.getElementById("bookings-badge");
    if (bb) {
      var rn = dueReminders().length;
      if (rn) { bb.textContent = rn; bb.hidden = false; } else { bb.hidden = true; }
    }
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
    if (parts[0] === "today" || parts[0] === "reports" || parts[0] === "leads" || parts[0] === "bookings" || parts[0] === "intro") return { view: parts[0], id: null };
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

  var BK_LABEL = { confirm: "تأكيد الحجز", dayBefore: "تذكير قبلها بيوم", twoHours: "تذكير قبلها بساعتين" };

  function timeOptions(day, selected) {
    var cap = slotCap();
    return slotTimes().map(function (tm) {
      var used = bookingsAt(day, tm).length;
      var full = used >= cap;
      return '<option value="' + tm + '"' + (full ? " disabled" : "") + (selected === tm && !full ? " selected" : "") + '>' +
        fmtTime(tm) + " — " + used + "/" + cap + (full ? " مكتمل" : "") + "</option>";
    }).join("");
  }

  function openNewBooking(preset) {
    preset = preset || {};
    var day = preset.date || state.bookingsDay || todayISO();
    var lead = preset.lead || null;
    openSheet(sheetHead("حجز موعد") +
      '<div class="field"><label>الاسم</label><input id="b-name" value="' + esc(lead ? lead.name : "") + '" placeholder="اسم العميل"></div>' +
      '<div class="field"><label>رقم الموبايل</label><input id="b-phone" dir="ltr" inputmode="tel" value="' + esc(lead ? lead.phone : "") + '" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field"><label>الخدمة أو الحصة</label><input id="b-service" value="' + esc(lead ? lead.interest : "") + '" placeholder="الكورس أو العربية أو الوحدة"></div>' +
      '<div class="row-2">' +
        '<div class="field"><label>اليوم</label><input type="date" lang="ar-EG" id="b-date" value="' + day + '"></div>' +
        '<div class="field"><label>الساعة</label><select id="b-time">' + timeOptions(day, preset.time) + '</select></div>' +
      '</div>' +
      '<div class="field"><label>الحالة</label><select id="b-status"><option value="confirmed">مؤكد</option><option value="pending">مبدئي</option></select></div>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-act="save-booking" data-lead="' + (lead ? lead.id : "") + '">احفظ الحجز</button></div>' +
      '<div class="note-line">الرقم جنب كل ساعة هو عدد الحجوزات من سعة الساعة، والساعات المكتملة مش بتظهر للاختيار.</div>');
  }

  function openBookingSheet(id) {
    var b = findBooking(id);
    if (!b) return;
    var stBtns = ["confirmed", "pending", "came", "noshow"].map(function (k) {
      return '<button class="stage-opt ' + (b.status === k ? "active" : "") + '" data-act="set-bstatus" data-id="' + b.id + '" data-status="' + k + '">' + STATUS_LABEL[k] + '</button>';
    }).join("");
    function waRow(kind, flag) {
      return '<button class="wa-row" data-act="book-wa" data-id="' + b.id + '" data-kind="' + kind + '">' +
        '<span class="wa-row-l">' + BK_LABEL[kind] + '</span>' +
        '<span class="wa-row-s' + (b[flag] ? " sent" : "") + '">' + (b[flag] ? "اتبعت ✓" : "افتح واتساب") + '</span></button>';
    }
    openSheet(sheetHead("حجز " + esc(b.name)) +
      '<div class="bk-facts">' +
        '<div><span>الميعاد</span><b>' + bookingWhen(b) + '</b></div>' +
        '<div><span>الخدمة</span><b>' + esc(b.service) + '</b></div>' +
        '<div><span>الرقم</span><b dir="ltr">' + esc(b.phone) + '</b></div>' +
      '</div>' +
      '<div class="field"><label>حالة الحجز</label><div class="stage-picker">' + stBtns + '</div></div>' +
      '<h3 class="mini-h">رسائل واتساب</h3>' +
      waRow("confirm", "sentConfirm") + waRow("dayBefore", "sentDay") + waRow("twoHours", "sentHours") +
      '<div class="sheet-actions"><a class="btn btn-ghost" href="' + telLink(b.phone) + '">اتصال</a>' +
      '<button class="btn btn-danger" data-act="del-booking" data-id="' + b.id + '">حذف الحجز</button></div>');
  }

  function openBookingWa(id, kind) {
    var b = findBooking(id);
    if (!b) return;
    openSheet(sheetHead(BK_LABEL[kind] + " — " + esc(b.name)) +
      '<div class="field"><label>الرسالة (تقدر تعدّلها)</label>' +
      '<textarea id="wa-text" style="min-height:110px">' + esc(bookingText(b, kind)) + '</textarea></div>' +
      '<div class="sheet-actions"><button class="btn btn-wa btn-block" data-act="send-booking-wa" data-id="' + b.id + '" data-kind="' + kind + '">افتح واتساب وابعت</button></div>' +
      '<div class="note-line">' + bookingWhen(b) + " · " + esc(b.service) + '</div>');
  }

  function openSettings() {
    var ws = wsMeta(state.ws);
    openSheet(sheetHead("الإعدادات") +
      '<div class="card" style="box-shadow:none;border-color:var(--line)"><h3>النشاط التجريبي</h3>' +
      '<div style="font-weight:800;font-size:15px">' + esc(ws.business) + '</div>' +
      '<div class="note-line">' + esc(ws.place) + ' · ' + esc(ws.label) + '</div>' +
      '<div class="note-line">غيّر النشاط من القائمة اللي فوق عشان تشوف نفس الأداة وهي شغالة على مركز تدريب أو معرض سيارات أو معرض عقارات.</div></div>' +
      '<div class="card" style="box-shadow:none"><h3>عن النسخة دي</h3>' +
      '<div class="note-line">نسخة تجريبية للعرض: الأسماء والأرقام كلها افتراضية، ومفيش أي بيانات عملاء حقيقية. البيانات محفوظة على المتصفح ده بس، يعني أي حجز أو ملاحظة بتفضل موجودة بعد ما تقفل الصفحة وتفتحها تاني.</div></div>' +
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
    if (act === "new-booking") { openNewBooking({ date: state.bookingsDay || todayISO() }); return; }
    if (act === "book-slot") { openNewBooking({ date: state.bookingsDay || todayISO(), time: el.getAttribute("data-time") }); return; }
    if (act === "book-lead") { openNewBooking({ lead: findLead(id), date: todayISO() }); return; }
    if (act === "book-day") { state.bookingsDay = el.getAttribute("data-date"); render(); return; }
    if (act === "open-booking") { openBookingSheet(el.getAttribute("data-id")); return; }
    if (act === "book-wa") { e.stopPropagation(); openBookingWa(id, el.getAttribute("data-kind")); return; }
    if (act === "goto-bookings") { state.bookingsDay = todayISO(); go("bookings"); return; }
    if (act === "set-bstatus") {
      var sb0 = findBooking(id);
      if (!sb0) return;
      sb0.status = el.getAttribute("data-status");
      save(); render(); openBookingSheet(sb0.id);
      return;
    }
    if (act === "del-booking") {
      var db = findBooking(id);
      if (!db) return;
      if (!window.confirm("تحذف حجز " + db.name + "؟")) return;
      wsData().bookings = bookings().filter(function (x) { return x.id !== db.id; });
      save(); closeSheet(); render(); toast("الحجز اتحذف");
      return;
    }
    if (act === "send-booking-wa") {
      var sb = findBooking(id);
      var kind = el.getAttribute("data-kind");
      var txt = document.getElementById("wa-text").value;
      if (!sb) return;
      if (kind === "confirm") sb.sentConfirm = true;
      else if (kind === "dayBefore") sb.sentDay = true;
      else sb.sentHours = true;
      save();
      window.open(waLink(sb.phone, txt), "_blank");
      closeSheet(); render(); toast("الرسالة جاهزة في واتساب");
      return;
    }
    if (act === "save-booking") {
      var bname = document.getElementById("b-name").value.trim();
      var bphone = document.getElementById("b-phone").value.trim();
      var bsvc = document.getElementById("b-service").value.trim();
      var bdate = document.getElementById("b-date").value;
      var btime = document.getElementById("b-time").value;
      var bstatus = document.getElementById("b-status").value;
      var leadId = el.getAttribute("data-lead") || null;
      if (!bname) { toast("اكتب اسم العميل"); return; }
      if (bphone.replace(/\D/g, "").length < 9) { toast("رقم الموبايل ناقص"); return; }
      if (!bdate || !btime) { toast("اختار اليوم والساعة"); return; }
      if (bookingsAt(bdate, btime).length >= slotCap()) { toast("الساعة دي مكتملة — اختار ساعة فيها مكان"); return; }
      var nb = {
        id: state.ws + "-bk" + uid(), leadId: leadId, name: bname, phone: bphone,
        service: bsvc || "زيارة", date: bdate, time: btime, status: bstatus,
        sentConfirm: false, sentDay: false, sentHours: false
      };
      wsData().bookings.push(nb);
      if (leadId) {
        var lb = findLead(leadId);
        if (lb) {
          systemNote(lb, "حجز ميعاد: " + fmtLong(bdate) + " الساعة " + fmtTime(btime) + " — " + nb.service);
          lb.stage = "visit";
          lb.next = bdate;
        }
      }
      state.bookingsDay = bdate;
      save();
      toast("الحجز اتسجل");
      render();
      openBookingWa(nb.id, "confirm");
      return;
    }
    if (act === "enter-demo") { state.bookingsDay = todayISO(); go("bookings"); return; }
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
      var keep = (state.route.view === "bookings" || state.route.view === "today" || state.route.view === "reports") ? state.route.view : "leads";
      state.filter = { stage: "all", due: false, q: "" };
      save();
      go(keep);
      toast(wsMeta(state.ws).business);
      return;
    }
    if (el.id === "b-date") {
      var sel = document.getElementById("b-time");
      if (sel) sel.innerHTML = timeOptions(el.value || todayISO(), null);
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
