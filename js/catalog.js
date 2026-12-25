/* =====================================================================
 * Yalla Arcade 100 — Complete Catalog of 100 Physics & Level-Based Games
 * ===================================================================== */
(function (global) {
  'use strict';

  const CATEGORIES = [
    { id: 'all', label: 'الكل (100)' },
    { id: 'physics', label: 'فيزياء ورمي' },
    { id: 'action', label: 'سباق وطيران' },
    { id: 'arcade', label: 'أركيد وتكسير' },
    { id: 'puzzle', label: 'ذكاء وألغاز' },
    { id: 'shooter', label: 'تصويب ومهارة' },
    { id: 'classic', label: 'كلاسيك' }
  ];

  // 100 Distinct Games — Every game has unique physics parameters, visual palette, and 10 levels
  const GAMES = [
    /* ===================== 1. SLINGSHOT & DEMOLITION (7) ===================== */
    { id: 'slingshot-castle', title: 'مقلاع القلعة', subtitle: 'اسحب المقلاع واهدم أبراج القلعة', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#0c243c', '#1b3b5c', '#f97316', '#fbbf24'], gravity: 560 },
    { id: 'slingshot-ice', title: 'قذيفة الجليد', subtitle: 'أبراج جليدية منزلقة سريعة الانهيار', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#082f49', '#0c4a6e', '#38bdf8', '#7dd3fc'], material: 'ice', gravity: 540 },
    { id: 'slingshot-volcano', title: 'مدفع البركان', subtitle: 'صناديق TNT وانفجارات متسلسلة', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#2a0d0d', '#451212', '#ef4444', '#f59e0b'], explosive: true, gravity: 580 },
    { id: 'slingshot-moon', title: 'جاذبية القمر', subtitle: 'رميات بجاذبية قمرية خفيفة ومسارات طويلة', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#0b1320', '#1c2541', '#2dd4bf', '#38bdf8'], gravity: 310 },
    { id: 'slingshot-desert', title: 'رياح الصحراء', subtitle: 'اضبط زاويتك مع قوة الرياح الصحراوية', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#3b1f0b', '#6b3610', '#f59e0b', '#fb923c'], wind: -110, gravity: 540 },
    { id: 'slingshot-pendulum', title: 'قناص البندول', subtitle: 'أصِب الأهداف المتأرجحة في الهواء', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#062c22', '#0b4a39', '#10b981', '#fbbf24'], pendulum: true, gravity: 500 },
    { id: 'slingshot-ricochet', title: 'القذيفة المرتدة', subtitle: 'قذائف مطاطية ترتد عن الأرض والجدران', category: 'physics', control: 'سحب وإطلاق', engine: 'slingshot', palette: ['#111827', '#1f2937', '#0ea5e9', '#ec4899'], bouncy: true, gravity: 520 },

    /* ===================== 2. GOLF, BILLIARDS & HOCKEY (7) ===================== */
    { id: 'golf-desert', title: 'ميني جولف الصحراء', subtitle: 'تجاوز الجدران والرمال بأقل ضربات', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'golf', sand: true, palette: ['#064e3b', '#047857', '#10b981', '#f59e0b'] },
    { id: 'golf-ice', title: 'جولف الجليد', subtitle: 'احتكاك منخفض جداً وارتدادات دقيقة', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'golf', friction: 0.993, palette: ['#0c4a6e', '#0369a1', '#7dd3fc', '#38bdf8'] },
    { id: 'billiards-stars', title: 'بلياردو النجوم', subtitle: 'أدخل كل الكرات في الجيوب بفيزياء حقيقية', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'billiards', friction: 0.988, palette: ['#064e3b', '#065f46', '#34d399', '#fbbf24'] },
    { id: 'golf-portals', title: 'جولف البوابات', subtitle: 'استخدم البوابات السحرية لاختصار الطريق', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'golf', portals: true, palette: ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'] },
    { id: 'golf-wind', title: 'جولف العاصفة', subtitle: 'الرياح الجانبية تنحرف بمسار الكرة', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'golf', wind: 70, palette: ['#164e63', '#0e7490', '#22d3ee', '#fbbf24'] },
    { id: 'golf-bumpers', title: 'ساحة الارتداد', subtitle: 'حلقات مطاطية تقذف الكرة بقوة مضاعفة', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'golf', bumpers: true, palette: ['#1e293b', '#334155', '#f97316', '#fbbf24'] },
    { id: 'pocket-hockey', title: 'هوكي الجيب', subtitle: 'راوغ الحارس المتحرك وسجّل الهدف', category: 'physics', control: 'سحب للتصويب', engine: 'golf', mode: 'hockey', friction: 0.992, palette: ['#0b2545', '#133c55', '#38bdf8', '#ef4444'] },

    /* ===================== 3. ARC SPORTS (6) ===================== */
    { id: 'street-hoop', title: 'سلة الشارع', subtitle: 'فيزياء الحلقة واللوح الخلفي المتحرك', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'hoop', palette: ['#1c1917', '#292524', '#f97316', '#fbbf24'] },
    { id: 'wind-hoop', title: 'رمية الرياح', subtitle: 'تحدي كرة السلة وسط رياح متغيرة', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'hoop', wind: 110, palette: ['#0c2d48', '#145da0', '#f97316', '#38bdf8'] },
    { id: 'space-hoop', title: 'سلة الفضاء', subtitle: 'رميات بجاذبية خفيفة في محطة مدارية', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'hoop', gravity: 370, palette: ['#090d16', '#16213e', '#2dd4bf', '#38bdf8'] },
    { id: 'pro-bowling', title: 'قذف البولينج', subtitle: 'رمية ملتفة لإسقاط الـ 10 قوارير', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'bowling', palette: ['#1f130c', '#3c2415', '#38bdf8', '#f59e0b'] },
    { id: 'royal-archery', title: 'رمية السهم', subtitle: 'قوس وسهم بفيزياء الجاذبية والرياح', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'archery', wind: -75, palette: ['#062c22', '#0d4a3a', '#fbbf24', '#ef4444'] },
    { id: 'penalty-pro', title: 'ركلة الجزاء', subtitle: 'سدد كرة ملتفة وتفوق على الحارس', category: 'physics', control: 'سحب للرمي', engine: 'arcshot', sport: 'penalty', palette: ['#052e16', '#14532d', '#ffffff', '#f59e0b'] },

    /* ===================== 4. BRICK BREAKER VARIANTS (7) ===================== */
    { id: 'breaker-classic', title: 'كسر الطوب', subtitle: '10 خرائط مرسومة ومكافآت مضاعفة', category: 'arcade', control: 'سحب سلس', engine: 'breaker', palette: ['#0f172a', '#1e293b', '#38bdf8', '#f97316'] },
    { id: 'breaker-volcano', title: 'بركان الطوب', subtitle: 'طوب متفجر ينسف الكتل المجاورة', category: 'arcade', control: 'سحب سلس', engine: 'breaker', explosive: true, palette: ['#260a0a', '#451212', '#f97316', '#ef4444'] },
    { id: 'breaker-fortress', title: 'قلعة الدروع', subtitle: 'طوب مُدرّع قوي وتحدي تكتيكي', category: 'arcade', control: 'سحب سلس', engine: 'breaker', armored: true, palette: ['#111827', '#1f2937', '#10b981', '#fbbf24'] },
    { id: 'breaker-storm', title: 'عاصفة الكرات', subtitle: 'انطلق بكرتين معاً وسرعة حماسية', category: 'arcade', control: 'سحب سلس', engine: 'breaker', multiball: true, palette: ['#082f49', '#0c4a6e', '#22d3ee', '#f59e0b'] },
    { id: 'breaker-laser', title: 'مضرب الليزر', subtitle: 'مضرب مزوّد بمدافع ليزر مزدوجة', category: 'arcade', control: 'سحب سلس', engine: 'breaker', laser: true, palette: ['#0c1c2c', '#173753', '#38bdf8', '#fb7185'] },
    { id: 'breaker-wide', title: 'تكسير الكريستال', subtitle: 'مضرب عريض وخرائط كريستال متدرجة', category: 'arcade', control: 'سحب سلس', engine: 'breaker', wideStart: true, palette: ['#06322b', '#0d5247', '#2dd4bf', '#fbbf24'] },
    { id: 'breaker-gold', title: 'خزينة الذهب', subtitle: 'طوب ذهبي متفجر ومدافع ليزر معاً', category: 'arcade', control: 'سحب سلس', engine: 'breaker', explosive: true, laser: true, palette: ['#261a08', '#422c0c', '#fbbf24', '#f97316'] },

    /* ===================== 5. METEOR, SPACE & SEA ACTION (7) ===================== */
    { id: 'meteor-dodge', title: 'سباق النيازك', subtitle: '3 أرواح وحركة سلسة لتفادي النيازك', category: 'action', control: 'سحب / أزرار', engine: 'meteor', palette: ['#090f19', '#0f172a', '#38bdf8', '#ea580c'] },
    { id: 'asteroid-hunter', title: 'صائد الكويكبات', subtitle: 'مدفع ليزر تلقائي لتدمير الكويكبات', category: 'action', control: 'سحب / أزرار', engine: 'meteor', blaster: true, palette: ['#0b132b', '#1c2541', '#22d3ee', '#f59e0b'] },
    { id: 'frost-storm', title: 'عاصفة الثلج', subtitle: 'تفادَ الكتل الجليدية مع رياح عاصفة', category: 'action', control: 'سحب / أزرار', engine: 'meteor', wind: true, palette: ['#082f49', '#0e4f7a', '#7dd3fc', '#38bdf8'] },
    { id: 'deep-submarine', title: 'غواصة الأعماق', subtitle: 'ابحر بين ألغام الأعماق واجمع اللؤلؤ', category: 'action', control: 'سحب / أزرار', engine: 'meteor', palette: ['#042f2e', '#0f4c5c', '#2dd4bf', '#fb7185'] },
    { id: 'sky-pilot', title: 'طيار السحاب', subtitle: 'مناورة سريعة بين العواصف الرعدية', category: 'action', control: 'سحب / أزرار', engine: 'meteor', wind: true, palette: ['#0c2d48', '#1e4e79', '#fbbf24', '#f97316'] },
    { id: 'galaxy-guard', title: 'حارس المجرة', subtitle: 'قتال فضائي سريع بدروع وليزر', category: 'action', control: 'سحب / أزرار', engine: 'meteor', blaster: true, wind: true, palette: ['#0f172a', '#1e293b', '#10b981', '#ef4444'] },
    { id: 'lava-escape', title: 'هروب الحمم', subtitle: 'تجنب صخور البركان المشتعلة', category: 'action', control: 'سحب / أزرار', engine: 'meteor', palette: ['#2a0b0b', '#4c1414', '#fb923c', '#ef4444'] },

    /* ===================== 6. FLIGHT & GRAVITY (6) ===================== */
    { id: 'sky-hop', title: 'طائر السماء', subtitle: 'تحليق ناعم وجمع العملات الذهبية', category: 'action', control: 'لمس سريع', engine: 'flappy', mode: 'flap', palette: ['#0284c7', '#0c2a44', '#fbbf24', '#10b981'] },
    { id: 'space-jetpack', title: 'نفاث الفضاء', subtitle: 'اضغط باستمرار لتشغيل المحرك النفاث', category: 'action', control: 'ضغط مستمر', engine: 'flappy', mode: 'jetpack', palette: ['#090f19', '#1e293b', '#38bdf8', '#f97316'] },
    { id: 'gravity-flip', title: 'انقلاب الجاذبية', subtitle: 'المس الشاشة لعكس الجاذبية بين السقف والأرض', category: 'action', control: 'لمس سريع', engine: 'flappy', mode: 'gravflip', palette: ['#042f2e', '#115e59', '#2dd4bf', '#fbbf24'] },
    { id: 'shark-dive', title: 'غوص القرش', subtitle: 'سباحة مرنة بين الشعاب المرجانية', category: 'action', control: 'ضغط مستمر', engine: 'flappy', mode: 'jetpack', palette: ['#083344', '#155e75', '#38bdf8', '#fb7185'] },
    { id: 'forest-bee', title: 'نحلة الغابة', subtitle: 'طِر بين الأشجار واجمع الرحيق الذهبي', category: 'action', control: 'لمس سريع', engine: 'flappy', mode: 'flap', palette: ['#064e3b', '#065f46', '#facc15', '#34d399'] },
    { id: 'night-firefly', title: 'يراعة الليل', subtitle: 'اقلب الجاذبية وسط بوابات الكريستال', category: 'action', control: 'لمس سريع', engine: 'flappy', mode: 'gravflip', palette: ['#0f172a', '#1e293b', '#fbbf24', '#38bdf8'] },

    /* ===================== 7. PLATFORMER & JUMPING (7) ===================== */
    { id: 'cloud-jump', title: 'قفز السحاب', subtitle: 'اقفز للأعلى عبر المنصات والزنبركات', category: 'action', control: 'سحب / أزرار', engine: 'platformer', mode: 'climb', palette: ['#0369a1', '#0c4a6e', '#38bdf8', '#10b981'] },
    { id: 'space-bounce', title: 'قفز الفضاء', subtitle: 'قفزات عالية بجاذبية فضائية خفيفة', category: 'action', control: 'سحب / أزرار', engine: 'platformer', mode: 'climb', gravity: 520, palette: ['#0b1320', '#1e293b', '#2dd4bf', '#fbbf24'] },
    { id: 'wall-ninja', title: 'نينجا الجدران', subtitle: 'المس للقفز بين الجدارين وتفادي الأشواك', category: 'action', control: 'لمس سريع', engine: 'platformer', mode: 'wallninja', palette: ['#111827', '#1f2937', '#f97316', '#ef4444'] },
    { id: 'spring-islands', title: 'قفزة الزنبرك', subtitle: 'اضغط لشحن قوة القفزة بين الجزر الطائرة', category: 'physics', control: 'اضغط وأفلت', engine: 'platformer', mode: 'chargejump', palette: ['#064e3b', '#0f766e', '#fbbf24', '#10b981'] },
    { id: 'tower-ascend', title: 'صعود البرج', subtitle: 'منصات متحركة وهشة حتى القمة', category: 'action', control: 'سحب / أزرار', engine: 'platformer', mode: 'climb', gravity: 810, palette: ['#1e293b', '#334155', '#f59e0b', '#38bdf8'] },
    { id: 'ice-ninja', title: 'نينجا الجليد', subtitle: 'تسلّق سريع بين جدران الجليد الحادة', category: 'action', control: 'لمس سريع', engine: 'platformer', mode: 'wallninja', palette: ['#082f49', '#0c4a6e', '#7dd3fc', '#ef4444'] },
    { id: 'desert-leap', title: 'وثبة الواحة', subtitle: 'قدّر المسافة بدقة واقفز بين الأعمدة', category: 'physics', control: 'اضغط وأفلت', engine: 'platformer', mode: 'chargejump', gravity: 680, palette: ['#451a03', '#78350f', '#fbbf24', '#f97316'] },

    /* ===================== 8. PINBALL, PLINKO, BALLZ & PEGGLE (6) ===================== */
    { id: 'neon-pinball', title: 'بينبول النيون', subtitle: 'ذراعان سريعتان وحلقات نقاط متوهجة', category: 'arcade', control: 'أزرار يمين/يسار', engine: 'pinball', mode: 'pinball', palette: ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'] },
    { id: 'pirate-pinball', title: 'بينبول القراصنة', subtitle: 'مدافع وارتدادات بحرية مثيرة', category: 'arcade', control: 'أزرار يمين/يسار', engine: 'pinball', mode: 'pinball', palette: ['#1c1917', '#3f2e21', '#f59e0b', '#ef4444'] },
    { id: 'gold-plinko', title: 'بلينكو الذهب', subtitle: 'أسقط الكرات بين المسامير لمضاعفة الذهب', category: 'physics', control: 'لمس للإسقاط', engine: 'pinball', mode: 'plinko', palette: ['#062c22', '#0b4a39', '#fbbf24', '#10b981'] },
    { id: 'ballz-storm', title: 'دفاع الكرات', subtitle: 'أطلق سيل كرات لتحطيم الكتل المرقّمة', category: 'arcade', control: 'سحب للتصويب', engine: 'pinball', mode: 'ballz', palette: ['#0f172a', '#1e293b', '#2dd4bf', '#f97316'] },
    { id: 'peggle-pop', title: 'كرات الارتداد', subtitle: 'صوّب من الأعلى واكسر كل الكرات البرتقالية', category: 'physics', control: 'سحب للتصويب', engine: 'pinball', mode: 'peggle', palette: ['#082f49', '#0f172a', '#f97316', '#38bdf8'] },
    { id: 'space-plinko', title: 'بلينكو الكواكب', subtitle: 'إسقاط كرات فيزيائي عبر شبكة النجوم', category: 'physics', control: 'لمس للإسقاط', engine: 'pinball', mode: 'plinko', palette: ['#0b1320', '#162447', '#38bdf8', '#f59e0b'] },

    /* ===================== 9. STACK, CRANE, BRIDGE & BALANCE (6) ===================== */
    { id: 'cloud-tower', title: 'برج السحاب', subtitle: 'رصّ الطوابق بتوقيت دقيق بدون قصّ الحواف', category: 'arcade', control: 'لمس سريع', engine: 'stack', mode: 'tower', palette: ['#0c243c', '#1d4e89', '#38bdf8', '#fbbf24'] },
    { id: 'city-crane', title: 'رافعة المدينة', subtitle: 'أفلت الطابق من الرافعة المتأرجحة بدقة', category: 'physics', control: 'لمس للإفلات', engine: 'stack', mode: 'crane', palette: ['#1e293b', '#334155', '#f59e0b', '#10b981'] },
    { id: 'desert-bridge', title: 'جسر الصحراء', subtitle: 'اضغط لتطويل الجسر بالمقاس المضبوط', category: 'physics', control: 'اضغط وأفلت', engine: 'stack', mode: 'bridge', palette: ['#3b1f0b', '#78350f', '#fbbf24', '#f97316'] },
    { id: 'ball-balance', title: 'توازن الكرة', subtitle: 'تحكم بميل العارضة لمنع سقوط الكرة', category: 'physics', control: 'أزرار يمين/يسار', engine: 'stack', mode: 'balance', palette: ['#064e3b', '#0f766e', '#2dd4bf', '#fbbf24'] },
    { id: 'cake-stack', title: 'برج الحلوى', subtitle: 'ابنِ أطول برج من طبقات الكيك الملونة', category: 'arcade', control: 'لمس سريع', engine: 'stack', mode: 'tower', palette: ['#3f1122', '#6b1d3a', '#fb7185', '#fbbf24'] },
    { id: 'pyramid-crane', title: 'بناء الأهرام', subtitle: 'أسقط الأحجار الضخمة لبناء هرم متكامل', category: 'physics', control: 'لمس للإفلات', engine: 'stack', mode: 'crane', palette: ['#291d0e', '#573b1a', '#f59e0b', '#eab308'] },

    /* ===================== 10. SNAKE & SLITHER (6) ===================== */
    { id: 'neon-snake', title: 'ثعبان النيون', subtitle: 'اللعبة الكلاسيكية مع الفاكهة الذهبية', category: 'classic', control: 'سحب / أزرار', engine: 'snake', mode: 'grid', palette: ['#0c1f1a', '#064e3b', '#10b981', '#fb7185'] },
    { id: 'maze-snake', title: 'ثعبان المتاهة', subtitle: 'اجمع التفاح وسط جدران ومتاهات متجددة', category: 'classic', control: 'سحب / أزرار', engine: 'snake', mode: 'grid', maze: true, palette: ['#111827', '#1f2937', '#38bdf8', '#f97316'] },
    { id: 'portal-snake', title: 'ثعبان البوابات', subtitle: 'اعبر البوابات للانتقال الفوري عبر اللوحة', category: 'classic', control: 'سحب / أزرار', engine: 'snake', mode: 'grid', portals: true, palette: ['#082f49', '#0c4a6e', '#2dd4bf', '#fbbf24'] },
    { id: 'slither-arena', title: 'الدودة الجائعة', subtitle: 'تحكم حر 360° وتجنب الديدان المنافسة', category: 'action', control: 'سحب حر 360°', engine: 'snake', mode: 'slither', palette: ['#090f19', '#0f172a', '#22c55e', '#fbbf24'] },
    { id: 'desert-cobra', title: 'كوبرا الصحراء', subtitle: 'متاهة وبوابات معاً لتحدي المحترفين', category: 'classic', control: 'سحب / أزرار', engine: 'snake', mode: 'grid', maze: true, portals: true, palette: ['#2e1909', '#573011', '#f59e0b', '#ef4444'] },
    { id: 'neon-worm', title: 'ساحة الأفاعي', subtitle: 'انزلاق فضائي سريع وجمع كرات الطاقة', category: 'action', control: 'سحب حر 360°', engine: 'snake', mode: 'slither', palette: ['#042f2e', '#115e59', '#38bdf8', '#fbbf24'] },

    /* ===================== 11. RACING & HILL CLIMB (6) ===================== */
    { id: 'highway-rush', title: 'سباق الطريق السريع', subtitle: 'تفادَ السيارات والتقط النيترو حتى النهاية', category: 'action', control: 'سحب / أزرار', engine: 'racing', mode: 'highway', palette: ['#111827', '#1f2937', '#38bdf8', '#f59e0b'] },
    { id: 'desert-drift', title: 'انجراف الصحراء', subtitle: 'سباق رملي سريع بين الكثبان', category: 'action', control: 'سحب / أزرار', engine: 'racing', mode: 'highway', palette: ['#451a03', '#78350f', '#fbbf24', '#ef4444'] },
    { id: 'police-chase', title: 'مطاردة الشرطة', subtitle: 'اهرب من الكمائن ووصل لخط الأمان', category: 'action', control: 'سحب / أزرار', engine: 'racing', mode: 'highway', palette: ['#0b132b', '#1c2541', '#ef4444', '#38bdf8'] },
    { id: 'speed-boat', title: 'سباق القوارب', subtitle: 'قُد القارب النفاث وتجاوز العوائق المائية', category: 'action', control: 'سحب / أزرار', engine: 'racing', mode: 'highway', palette: ['#083344', '#0e7490', '#22d3ee', '#f97316'] },
    { id: 'hill-bike', title: 'دراجة الجبال', subtitle: 'فيزياء التلال والوقود وتوازن المنحدرات', category: 'physics', control: 'بنزين / فرامل', engine: 'racing', mode: 'hillclimb', palette: ['#0c2d48', '#145da0', '#fbbf24', '#15803d'] },
    { id: 'dune-buggy', title: 'تحدي الكثبان', subtitle: 'تسلّق الكثبان الرملية قبل نفاد الوقود', category: 'physics', control: 'بنزين / فرامل', engine: 'racing', mode: 'hillclimb', palette: ['#451a03', '#7c2d12', '#38bdf8', '#d97706'] },

    /* ===================== 12. 2048, DROP & SUIKA FRUIT MERGE (6) ===================== */
    { id: 'game-2048', title: '2048 الذكية', subtitle: 'ادمج الأرقام المتشابهة بـ 10 مستويات هدف', category: 'puzzle', control: 'سحب', engine: 'merge', mode: '2048', palette: ['#1f1b16', '#2e2720', '#f59e0b', '#10b981'] },
    { id: 'suika-fruit', title: 'دمج الفواكه', subtitle: 'فيزياء إسقاط حقيقية لدمج الفواكه المتشابهة', category: 'physics', control: 'سحب وإسقاط', engine: 'merge', mode: 'suika', palette: ['#062c22', '#0b4a39', '#22c55e', '#f97316'] },
    { id: 'suika-planets', title: 'دمج الكواكب', subtitle: 'ادمج الأقمار لتصنع كواكب عملاقة', category: 'physics', control: 'سحب وإسقاط', engine: 'merge', mode: 'suika', palette: ['#090f19', '#1e293b', '#38bdf8', '#f59e0b'] },
    { id: 'drop-numbers', title: 'إسقاط الأرقام', subtitle: 'أسقط الأرقام في الأعمدة لسلاسل دمج سريعة', category: 'puzzle', control: 'لمس العمود', engine: 'merge', mode: 'drop', palette: ['#0f172a', '#1e293b', '#0ea5e9', '#10b981'] },
    { id: 'stone-2048', title: '2048 العقبات', subtitle: 'تحدي 2048 مع حجر ثابت يغيّر خطتك', category: 'puzzle', control: 'سحب', engine: 'merge', mode: '2048', obstacles: true, palette: ['#1c1917', '#334155', '#ef4444', '#f59e0b'] },
    { id: 'suika-gems', title: 'دمج الجواهر', subtitle: 'أحجار كريمة متدحرجة تندمج بفيزياء ناعمة', category: 'physics', control: 'سحب وإسقاط', engine: 'merge', mode: 'suika', palette: ['#083344', '#164e63', '#ec4899', '#fbbf24'] },

    /* ===================== 13. MATCH-3, POP, BUBBLE & TETRIS (6) ===================== */
    { id: 'pharaoh-gems', title: 'جواهر الفراعنة', subtitle: 'بدّل الجواهر وطابق 3 أو أكثر لتحقيق الهدف', category: 'puzzle', control: 'لمس للتبديل', engine: 'match', mode: 'swap', palette: ['#291d0e', '#452b0d', '#fbbf24', '#0ea5e9'] },
    { id: 'color-pop', title: 'فقاعات الألوان', subtitle: 'اضغط على مجموعات الألوان المتشابهة لتفجيرها', category: 'puzzle', control: 'لمس المجموعات', engine: 'match', mode: 'pop', palette: ['#0f172a', '#1e293b', '#ec4899', '#10b981'] },
    { id: 'bubble-shooter', title: 'تصويب الفقاعات', subtitle: 'ارتداد الفقاعات على الجدران لتفجير 3 متشابهة', category: 'arcade', control: 'سحب للتصويب', engine: 'match', mode: 'bubble', palette: ['#082f49', '#0c4a6e', '#38bdf8', '#fb7185'] },
    { id: 'falling-blocks', title: 'الكتل الساقطة', subtitle: 'تيتريس كلاسيك بأزرار موبايل سريعة ومريحة', category: 'classic', control: 'أزرار تدوير', engine: 'match', mode: 'tetris', palette: ['#111827', '#1f2937', '#0ea5e9', '#f59e0b'] },
    { id: 'candy-swap', title: 'حلوى الألوان', subtitle: 'مطابقة سريعة وتفجيرات متسلسلة', category: 'puzzle', control: 'لمس للتبديل', engine: 'match', mode: 'swap', palette: ['#3b0d24', '#5c1438', '#fb7185', '#fbbf24'] },
    { id: 'bubble-ocean', title: 'فقاعات المحيط', subtitle: 'فقاعات بحرية ملونة مع 10 مستويات', category: 'arcade', control: 'سحب للتصويب', engine: 'match', mode: 'bubble', palette: ['#042f2e', '#0f4c5c', '#2dd4bf', '#f59e0b'] },

    /* ===================== 14. MEMORY & BRAIN (5) ===================== */
    { id: 'memory-flip', title: 'تحدي الذاكرة', subtitle: 'بطاقات ثلاثية الأبعاد ومضاعف التطابق', category: 'puzzle', control: 'لمس', engine: 'memory', mode: 'flip', palette: ['#18222f', '#273549', '#0ea5e9', '#10b981'] },
    { id: 'simon-melody', title: 'ذاكرة الألحان', subtitle: 'احفظ النغمات والألوان وكرّرها بالترتيب', category: 'puzzle', control: 'لمس', engine: 'memory', mode: 'simon', palette: ['#0f172a', '#1e293b', '#f59e0b', '#ef4444'] },
    { id: 'light-path', title: 'مسار النور', subtitle: 'تذكّر المربعات المضيئة واضغطها بدقة', category: 'puzzle', control: 'لمس', engine: 'memory', mode: 'path', palette: ['#062c22', '#0b4a39', '#10b981', '#fbbf24'] },
    { id: 'number-order', title: 'ترتيب الأرقام', subtitle: 'احفظ أماكن الأرقام واضغطها من 1 للأخير', category: 'puzzle', control: 'لمس', engine: 'memory', mode: 'order', palette: ['#082f49', '#0c4a6e', '#38bdf8', '#f59e0b'] },
    { id: 'royal-cards', title: 'بطاقات الملوك', subtitle: 'تحدي بطاقات ذهبي بـ 10 مراحل متدرجة', category: 'puzzle', control: 'لمس', engine: 'memory', mode: 'flip', palette: ['#291d0e', '#452b0d', '#fbbf24', '#f97316'] },

    /* ===================== 15. SHOOTER, SLICE & TANK (6) ===================== */
    { id: 'space-invaders', title: 'غزاة الفضاء', subtitle: 'اقضِ على أسراب الفضاء بسلاح تلقائي', category: 'shooter', control: 'سحب سلس', engine: 'shooter', mode: 'invaders', palette: ['#090f19', '#111827', '#38bdf8', '#ef4444'] },
    { id: 'tank-ricochet', title: 'دبابة الارتداد', subtitle: 'استغل ارتداد القذائف على الجدران لتدمير الخصم', category: 'shooter', control: 'سحب للتصويب', engine: 'shooter', mode: 'tank', palette: ['#1c1917', '#292524', '#10b981', '#ef4444'] },
    { id: 'fruit-slice', title: 'قطّاع الفواكه', subtitle: 'اسحب إصبعك لتقطيع الفواكه وتجنب القنابل', category: 'shooter', control: 'سحب للتقطيع', engine: 'shooter', mode: 'slice', palette: ['#064e3b', '#14532d', '#22c55e', '#f97316'] },
    { id: 'orbit-shield', title: 'الدفاع الدائري', subtitle: 'دوّر الدرع 360° لصدّ كل الهجمات', category: 'shooter', control: 'تدوير باللمس', engine: 'shooter', mode: 'orbit', palette: ['#0f172a', '#1e293b', '#38bdf8', '#fbbf24'] },
    { id: 'balloon-sniper', title: 'قناص البالونات', subtitle: 'فرقع البالونات الطائرة قبل هروبها', category: 'shooter', control: 'لمس سريع', engine: 'shooter', mode: 'balloon', palette: ['#0369a1', '#0284c7', '#fb7185', '#fbbf24'] },
    { id: 'ninja-slice', title: 'سيف النينجا', subtitle: 'تقطيع سريع للفواكه الطائرة مع كومبو', category: 'shooter', control: 'سحب للتقطيع', engine: 'shooter', mode: 'slice', palette: ['#2a0d0d', '#451212', '#f97316', '#fbbf24'] },

    /* ===================== 16. REFLEX, MAZE, PIPES & LOGIC (6) ===================== */
    { id: 'pipe-connect', title: 'توصيل الأنابيب', subtitle: 'دوّر الأنابيب لتوصيل الماء حتى النهاية', category: 'puzzle', control: 'لمس للتدوير', engine: 'reflex', mode: 'pipes', palette: ['#082f49', '#0c4a6e', '#38bdf8', '#10b981'] },
    { id: 'rolling-maze', title: 'المتاهة المتدحرجة', subtitle: 'وجّه الكرة الفيزيائية عبر المتاهة للعلم', category: 'physics', control: 'سحب للتوجيه', engine: 'reflex', mode: 'maze', palette: ['#0f172a', '#1e293b', '#2dd4bf', '#10b981'] },
    { id: 'lights-out', title: 'إطفاء الأنوار', subtitle: 'لغز منطقي لإطفاء كل المربعات المضيئة', category: 'puzzle', control: 'لمس', engine: 'reflex', mode: 'lights', palette: ['#1c1917', '#292524', '#fbbf24', '#f59e0b'] },
    { id: 'slide-puzzle', title: 'البازل المنزلق', subtitle: 'رتّب الأرقام بالتسلسل الصحيح', category: 'puzzle', control: 'لمس', engine: 'reflex', mode: 'slide', palette: ['#0b2545', '#133c55', '#0ea5e9', '#38bdf8'] },
    { id: 'pop-lock', title: 'المفتاح الدوار', subtitle: 'المس في اللحظة المثالية لفتح القفل', category: 'arcade', control: 'لمس بالتوقيت', engine: 'reflex', mode: 'lock', palette: ['#0f172a', '#1e293b', '#10b981', '#fbbf24'] },
    { id: 'ice-penguin', title: 'انزلاق الجليد', subtitle: 'انزلق بين الصخور الجليدية للوصول للنجمة', category: 'puzzle', control: 'سحب', engine: 'reflex', mode: 'ice', palette: ['#083344', '#155e75', '#7dd3fc', '#10b981'] }
  ];

  const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.id, c.label]));
  GAMES.forEach((g, idx) => {
    g.num = idx + 1;
    g.categoryLabel = CAT_MAP[g.category] || 'أركيد';
    g.levels = 10;
  });

  global.YallaCatalog = {
    CATEGORIES,
    GAMES
  };
})(typeof window !== 'undefined' ? window : globalThis);
