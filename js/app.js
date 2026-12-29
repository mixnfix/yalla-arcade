/* =====================================================================
 * Yalla Arcade Studio — Kid-Friendly Worlds & 30-Level Portal Controller
 * ===================================================================== */
(function () {
  'use strict';

  const { Store, SFX, getGameFactory } = window.YallaStudio;
  const MAX_LEVELS = 30;
  const MAX_STARS_PER_GAME = MAX_LEVELS * 3; // 90

  const SECTIONS = [
    {
      id: 'legendary',
      icon: '👑',
      title: 'الألعاب الأسطورية',
      subtitle: 'ألعاب ثلاثية الأبعاد بمستوى استوديو عالمي!',
      accent: 'from-amber-400 via-orange-500 to-rose-500',
      pillBg: 'rgba(245, 158, 11, 0.18)',
      pillBorder: 'rgba(245, 158, 11, 0.55)',
      pillText: '#fbbf24'
    },
    {
      id: 'adventure',
      icon: '⚔️',
      title: 'أبطال المغامرة',
      subtitle: 'سرعة وتشويق في الغابة والفضاء!',
      accent: 'from-rose-500 to-amber-500',
      pillBg: 'rgba(244, 63, 94, 0.16)',
      pillBorder: 'rgba(244, 63, 94, 0.45)',
      pillText: '#fb7185'
    },
    {
      id: 'kingdom',
      icon: '🏰',
      title: 'مملكة الذكاء والهدم',
      subtitle: 'قلاع وفواكه سحرية وتحديات ذكية!',
      accent: 'from-violet-500 to-fuchsia-500',
      pillBg: 'rgba(139, 92, 246, 0.16)',
      pillBorder: 'rgba(139, 92, 246, 0.45)',
      pillText: '#c084fc'
    },
    {
      id: 'sports',
      icon: '🏆',
      title: 'أبطال الرياضة',
      subtitle: 'سدد نحو الهدف واجمع الكؤوس الذهبية!',
      accent: 'from-emerald-500 to-sky-500',
      pillBg: 'rgba(16, 185, 129, 0.16)',
      pillBorder: 'rgba(16, 185, 129, 0.45)',
      pillText: '#34d399'
    }
  ];

  const GAMES = [
    {
      id: 'speed-legend-3d',
      section: 'legendary',
      title: 'أسطورة السرعة 3D',
      badge: '👑 سباق 3D أسطوري',
      control: 'سحب / أزرار + نيترو',
      desc: 'سباق ثلاثي الأبعاد حقيقي بمحرك WebGL بالتلال والمنعطفات والدريفت والنيترو وورشة تطوير السوبركار عبر 3 عوالم!',
      cover: 'assets/cover_speed_legend_3d.jpg',
      worlds: ['ساحل الغروب', 'طوكيو النيون', 'قمم الألب']
    },
    {
      id: 'galaxy-commander-3d',
      section: 'legendary',
      title: 'قائد المجرة 3D',
      badge: '🚀 قتال فضائي 3D',
      control: 'سحب للتحليق + صواريخ',
      desc: 'قُد مقاتلتك ثلاثية الأبعاد عبر الكواكب والحلقات وأطلق الصواريخ الموجهة ضد السفن الأم العملاقة في 3 مجرات!',
      cover: 'assets/cover_galaxy_commander_3d.jpg',
      worlds: ['مدار زحل الذهبي', 'سديم الياقوت', 'قلب المجرة']
    },
    {
      id: 'hero-arena-3d',
      section: 'legendary',
      title: 'أسطورة الأبطال 3D',
      badge: '⚔️ أكشن RPG 3D',
      control: 'عصا لمس + إعصار',
      desc: 'قاتل بالفارس المدرّع في ساحات 3D واطلق إعصار السيوف واختر مهارات أسطورية لهزيمة الزعماء العمالقة!',
      cover: 'assets/cover_hero_arena_3d.jpg',
      worlds: ['ساحة القلعة', 'معبد الحمم', 'قلعة الجليد']
    },
    {
      id: 'kingdom-guardians',
      section: 'legendary',
      title: 'حراس المملكة',
      badge: '🛡️ دفاع استراتيجي',
      control: 'لمس للبناء والترقية',
      desc: 'ابنِ وطوّر أبراج الرماة والمدافع والبرق والجليد وأطلق وابل النيازك لحماية قلعتك عبر 3 ممالك و30 خريطة!',
      cover: 'assets/cover_kingdom_guardians.jpg',
      worlds: ['الغابة الملكية', 'صحراء القلعة', 'جبال التنين']
    },
    {
      id: 'dragon-flight-3d',
      section: 'legendary',
      title: 'تنين السماء 3D',
      badge: '🐉 طيران 3D أسطوري',
      control: 'سحب للطيران + زئير اللهب',
      desc: 'حلّق بتنينك ثلاثي الأبعاد عبر جزر السحاب والحلقات الذهبية وأحرق الأعداء وحصون السماء العظمى في 3 عوالم!',
      cover: 'assets/cover_dragon_flight_3d.jpg',
      worlds: ['جزر السحاب', 'وادي البراكين', 'قمم الشفق']
    },
    {
      id: 'tank-clash-3d',
      section: 'legendary',
      title: 'صراع الدبابات 3D',
      badge: '🛡️ معارك دبابات 3D',
      control: 'عصا لمس + قذائف مرتدة',
      desc: 'قُد دبابتك المدرعة ثلاثية الأبعاد وأطلق القذائف المرتدة وفعّل الدرع والقصف المدفعي ضد الدبابات العملاقة!',
      cover: 'assets/cover_tank_clash_3d.jpg',
      worlds: ['معسكر الصحراء', 'حصن الثلج', 'مصنع النيون']
    },
    {
      id: 'mech-titan-3d',
      section: 'legendary',
      title: 'عملاق الآليين 3D',
      badge: '🤖 آليون 3D أسطوري',
      control: 'عصا لمس + قفزة نفاثة',
      desc: 'قُد عملاقك الآلي المدرّع ثلاثي الأبعاد وأطلق مدافع البلازما وشعاع المدار ضد أسراب الدرونز والعمالقة!',
      cover: 'assets/cover_mech_titan_3d.jpg',
      worlds: ['مدينة المستقبل', 'صحراء الحديد', 'قاعدة المريخ']
    },
    {
      id: 'sky-kart-3d',
      section: 'legendary',
      title: 'كارتينج الأبطال 3D',
      badge: '🏎️ كارتينج 3D مرح',
      control: 'أزرار / سحب + هدايا',
      desc: 'سابق بسيارتك الكارت ثلاثية الأبعاد واجمع صناديق التوربو والدرع وصاروخ النجمة عبر طرق السماء وقوس قزح!',
      cover: 'assets/cover_sky_kart_3d.jpg',
      worlds: ['جزيرة الفواكه', 'مملكة الحلوى', 'طريق قوس قزح']
    },
    {
      id: 'fruit-blade',
      section: 'adventure',
      title: 'سيف الفواكه',
      badge: '⚔️ تقطيع سريع',
      control: 'سحب باللمس',
      desc: 'قطّع الفواكه الطائرة مع التوت المجمّد للوقت وبطيخة الزعيم العملاقة عبر 3 عوالم!',
      cover: 'assets/cover_fruit_blade.jpg',
      worlds: ['الدوجو الذهبي', 'دوجو الغروب', 'دوجو القمر']
    },
    {
      id: 'star-pilot',
      section: 'adventure',
      title: 'طيار النجوم',
      badge: '🚀 رحلة الفضاء',
      control: 'سحب / أزرار',
      desc: 'انطلق بمقاتلتك بين الكويكبات مع مغناطيس الكريستال والليزر المزدوج والنيزك الزعيم!',
      cover: 'assets/cover_star_pilot.jpg',
      worlds: ['مدار زحل', 'سديم الزمرد', 'المجرة الحمراء']
    },
    {
      id: 'turbo-buggy',
      section: 'adventure',
      title: 'سباق التلال',
      badge: '🏎️ سباق وقفزات',
      control: 'بنزين وفرامل',
      desc: 'قُد عربية التلال بفيزياء المساعدين والشقلبات عبر الأهرامات وجبال الثلج وسطح القمر!',
      cover: 'assets/cover_turbo_buggy.jpg',
      worlds: ['صحراء الأهرامات', 'جبال الثلج', 'سطح القمر']
    },
    {
      id: 'treasure-claw',
      section: 'adventure',
      title: 'خطاف الكنوز',
      badge: '⚓ صيد الكنوز',
      control: 'لمس للإطلاق',
      desc: 'أطلق الخطاف في اللحظة الصح لتصطاد صناديق الذهب والألماس مع السحب السريع والديناميت!',
      cover: 'assets/cover_treasure_claw.jpg',
      worlds: ['خليج القراصنة', 'كهف الذهب', 'كنوز الفراعنة']
    },
    {
      id: 'river-hop',
      section: 'adventure',
      title: 'قفزة النهر',
      badge: '🐸 مغامرة النهر',
      control: 'سحب / أزرار',
      desc: 'اقفز بالضفدع المغامر على أوراق اللوتس وجذوع الخشب وتفادَ التماسيح عبر 3 أنهار ساحرة!',
      cover: 'assets/cover_river_hop.jpg',
      worlds: ['بحيرة اللوتس', 'أنهار الجليد', 'شلالات الذهب']
    },
    {
      id: 'cloud-jump',
      section: 'adventure',
      title: 'قفز السحاب',
      badge: '🪂 تسلق السماء',
      control: 'سحب / أزرار',
      desc: 'اقفز فوق السحب والينابيع الذهبية وانطلق بصاروخ السماء عبر الغيوم والشفق ومدار القمر!',
      cover: 'assets/cover_cloud_jump.jpg',
      worlds: ['وادي الغيوم', 'جبال الشفق', 'مدار القمر']
    },
    {
      id: 'neon-racer',
      section: 'adventure',
      title: 'سباق النيون',
      badge: '🏎️ طريق سريع',
      control: 'سحب / أزرار',
      desc: 'تجاوز السيارات بسرعة فائقة واجمع النيترو الخارق والدرع عبر طريق الساحل والصحراء والليل!',
      cover: 'assets/cover_neon_racer.jpg',
      worlds: ['طريق الساحل', 'طريق الصحراء', 'الطريق الليلي']
    },
    {
      id: 'submarine-quest',
      section: 'adventure',
      title: 'غواصة الأعماق',
      badge: '🐳 مغامرة بحرية',
      control: 'سحب / أزرار',
      desc: 'غُص بالغواصة الصفراء واجمع اللآلئ والكنوز وأطلق طوربيد السونار عبر الشعاب المرجانية وكهف الكريستال!',
      cover: 'assets/cover_submarine_quest.jpg',
      worlds: ['عالم الشعاب', 'السفينة الغارقة', 'كهف الكريستال']
    },
    {
      id: 'jungle-dash',
      section: 'adventure',
      title: 'ركض الأدغال',
      badge: '🦁 جري ومغامرة',
      control: 'سحب / أزرار',
      desc: 'اركض بالشبل الشجاع واقفز فوق الجذوع واجمع الذهب والمغناطيس عبر غابة النخيل ومعبد الذهب!',
      cover: 'assets/cover_jungle_dash.jpg',
      worlds: ['غابة النخيل', 'معبد الذهب', 'شلالات القمر']
    },
    {
      id: 'jetpack-hero',
      section: 'adventure',
      title: 'بطل النفاثة',
      badge: '🛸 طيران نفاث',
      control: 'ضغط مستمر',
      desc: 'حلّق بالنفاثة الذهبية وتفادَ أشعة الليزر والصواريخ واشحن التوربو الخارق عبر 3 عوالم مثيرة!',
      cover: 'assets/cover_jetpack_hero.jpg',
      worlds: ['مختبر الغيوم', 'كهف البراكين', 'محطة النجوم']
    },
    {
      id: 'ninja-climb',
      section: 'adventure',
      title: 'نينجا الأبراج',
      badge: '🥷 تسلق وقتال',
      control: 'لمس للقفز والقطع',
      desc: 'اقفز بين الجدران الشاهقة وقطّع الأعداء بسيف الكاتانا واشحن خطوة الظل لهزيمة زعماء السطح عبر 3 عوالم!',
      cover: 'assets/cover_ninja_climb.jpg',
      worlds: ['معبد الخيزران', 'قلعة الشفق', 'برج الساموراي']
    },
    {
      id: 'pirate-voyage',
      section: 'adventure',
      title: 'أسطول القراصنة',
      badge: '🏴‍☠️ معارك بحرية',
      control: 'عصا لمس + مدافع',
      desc: 'أبحر بسفينتك الملكية وأطلق وابل المدافع واجمع صناديق الكنز وفعّل موجة الكراكن ضد سفن الأشباح!',
      cover: 'assets/cover_pirate_voyage.jpg',
      worlds: ['بحر الكاريبي', 'خليج العواصف', 'بحر الكنز الذهبي']
    },
    {
      id: 'knight-quest',
      section: 'adventure',
      title: 'مغامرة الفارس',
      badge: '🗡️ منصات كلاسيكية',
      control: 'أزرار قفز + سيف',
      desc: 'اقفز بالفارس الشجاع فوق الفجوات واسحق السلايم واضرب مكعبات الكنز الذهبية لرفع راية القلعة عبر 3 عوالم!',
      cover: 'assets/cover_knight_quest.jpg',
      worlds: ['وادي المروج', 'كهوف الكريستال', 'قلعة الغيوم']
    },
    {
      id: 'castle-siege',
      section: 'kingdom',
      title: 'حصار القلعة',
      badge: '🏰 هدم القلاع',
      control: 'سحب وإطلاق',
      desc: 'اختر بين القذيفة النارية أو الثلاثية أو الحديدية واهدم 30 قلعة في 3 ممالك ساحرة!',
      cover: 'assets/cover_castle_siege.jpg',
      worlds: ['مملكة الغروب', 'قلعة الجليد', 'بركان التنين']
    },
    {
      id: 'royal-drop',
      section: 'kingdom',
      title: 'دمج الفواكه الملكي',
      badge: '🍉 ذكاء ودمج',
      control: 'سحب وإسقاط',
      desc: 'ادمج الفواكه اللامعة باستخدام النجمة السحرية ورجّة البرطمان لتصنع البطيخة الملكية!',
      cover: 'assets/cover_royal_drop.jpg',
      worlds: ['المطبخ المشمس', 'بستان الصيف', 'قصر الحلوى']
    },
    {
      id: 'ocean-pop',
      section: 'kingdom',
      title: 'فقاعات المحيط',
      badge: '🫧 ألغاز المحيط',
      control: 'تصويب وإطلاق',
      desc: 'فجّر الفقاعات المتطابقة بمدفع اللؤلؤ مع اللؤلؤة الذهبية والقنبلة وإسقاط العناقيد الضخمة!',
      cover: 'assets/cover_ocean_pop.jpg',
      worlds: ['الشعاب المرجانية', 'السفينة الغارقة', 'قصر أتلانتس']
    },
    {
      id: 'gem-breaker',
      section: 'kingdom',
      title: 'كاسر الجواهر',
      badge: '🧱 تكسير جواهر',
      control: 'سحب / أزرار',
      desc: 'حطّم قلاع الجواهر بكرة النار والثلاث كرات ومدفع الليزر وواجه قلب الكريستال العملاق!',
      cover: 'assets/cover_gem_breaker.jpg',
      worlds: ['معبد الياقوت', 'قصر الزمرد', 'قلعة الشمس']
    },
    {
      id: 'sky-tower',
      section: 'kingdom',
      title: 'برج السحاب',
      badge: '🗼 بناء وتوازن',
      control: 'لمس للإسقاط',
      desc: 'أسقط طوابق القصر من الرافعة المتأرجحة بدقة مثالية مع المثبت المغناطيسي والقبة الذهبية!',
      cover: 'assets/cover_sky_tower.jpg',
      worlds: ['المدينة المشمسة', 'قلعة السحاب', 'برج النجوم']
    },
    {
      id: 'jewel-quest',
      section: 'kingdom',
      title: 'مملكة الجواهر',
      badge: '💎 ذكاء ومطابقة',
      control: 'سحب وتبديل',
      desc: 'طابق الجواهر اللامعة لتصنع جواهر البرق والقنبلة واكسر الجليد بالمطرقة الذهبية!',
      cover: 'assets/cover_jewel_quest.jpg',
      worlds: ['خزينة السلطان', 'كهف الجليد', 'معبد الشمس']
    },
    {
      id: 'cut-candy',
      section: 'kingdom',
      title: 'اقطع الحبل',
      badge: '✂️ ألغاز فيزياء',
      control: 'سحب للقطع',
      desc: 'اقطع الحبال المتأرجحة بذكاء واستخدم الفطر النطاط ومراوح الهواء والفقاعات لإطعام التنين!',
      cover: 'assets/cover_cut_candy.jpg',
      worlds: ['غابة الحلوى', 'طواحين الهواء', 'قصر الكنز']
    },
    {
      id: 'cannon-blast',
      section: 'kingdom',
      title: 'مدفع الكرات',
      badge: '💣 تحطيم الصخور',
      control: 'سحب / أزرار',
      desc: 'وجّه المدفع الملكي وحطّم صخور الكريستال المنقسمة مع الطلقات المزدوجة والنار الفائقة والدرع!',
      cover: 'assets/cover_cannon_blast.jpg',
      worlds: ['حديقة القلعة', 'جسر الصحراء', 'برج النجوم']
    },
    {
      id: 'magic-pinball',
      section: 'kingdom',
      title: 'بينبول القصر',
      badge: '🔮 فيزياء بينبول',
      control: 'لمس / أزرار',
      desc: 'أطلق الكرة الفضية وحرّك الزعانف الملكية لتصيب جواهر الياقوت والزمرد وتحقق مضاعف القصر!',
      cover: 'assets/cover_magic_pinball.jpg',
      worlds: ['قاعة الياقوت', 'قصر الزمرد', 'برج الكريستال']
    },
    {
      id: 'treasure-snake',
      section: 'kingdom',
      title: 'ثعبان الكنز',
      badge: '🐍 مغامرة وتفكير',
      control: 'سحب / أسهم',
      desc: 'وجّه التنين الأخضر المتوّج لالتهام التفاح وتاج الكنز عبر 30 خريطة ممتعة بدون الاصطدام بالحواجز!',
      cover: 'assets/cover_treasure_snake.jpg',
      worlds: ['حديقة الكنز', 'واحة الرمال', 'قاعة التاج']
    },
    {
      id: 'block-kingdom',
      section: 'kingdom',
      title: 'مكعبات المملكة',
      badge: '🧩 ألغاز مكعبات',
      control: 'سحب وإسقاط',
      desc: 'رتّب مكعبات الجواهر اللامعة على لوحة القصر 8×8 لتفجير الصفوف والأعمدة وتحرير التيجان الذهبية في 3 قاعات!',
      cover: 'assets/cover_block_kingdom.jpg',
      worlds: ['قاعة الخشب الملكي', 'حديقة الزمرد', 'خزينة التاج']
    },
    {
      id: 'number-crown',
      section: 'kingdom',
      title: 'تاج الأرقام 2048',
      badge: '🔢 دمج أرقام 2048',
      control: 'سحب / أسهم',
      desc: 'ادمج جواهر الأرقام المتشابهة بذكاء لصنع تاج 2048 الذهبي مع التراجع ومسح المربعات الصغيرة في 3 خزائن!',
      cover: 'assets/cover_number_crown.jpg',
      worlds: ['قصر الياقوت', 'مكتبة الذهب', 'خزينة الأرقام']
    },
    {
      id: 'memory-magic',
      section: 'kingdom',
      title: 'سحر الذاكرة',
      badge: '🃏 ذاكرة سحرية',
      control: 'لمس لكشف البطاقات',
      desc: 'اقلب البطاقات الملكية واكشف الأزواج المتشابهة بسلسلة متتالية مع فانوس الكشف والتطابق السحري في 3 قاعات!',
      cover: 'assets/cover_memory_magic.jpg',
      worlds: ['غابة السحر', 'مرصد النجوم', 'قصر الأحلام']
    },
    {
      id: 'oasis-golf',
      section: 'sports',
      title: 'جولف الواحة',
      badge: '⛳ تصويب دقيق',
      control: 'سحب للتصويب',
      desc: '30 ملعباً ممتعاً مع مسرّعات السرعة والنجوم الذهبية والبوابات السحرية والجليد!',
      cover: 'assets/cover_oasis_golf.jpg',
      worlds: ['واحة النخيل', 'وادي الجليد', 'حدائق السلاطين']
    },
    {
      id: 'hoops-pro',
      section: 'sports',
      title: 'سلة النجوم',
      badge: '🏀 رميات ذهبية',
      control: 'سحب للرمي',
      desc: 'سدد عبر الحلقة الذهبية ×2 واشعل الكرة في 3 ملاعب عالمية من الغروب حتى الاستاد الذهبي!',
      cover: 'assets/cover_hoops_pro.jpg',
      worlds: ['ملعب الغروب', 'ملعب النجوم', 'الاستاد الذهبي']
    },
    {
      id: 'curve-kick',
      section: 'sports',
      title: 'ركلات الأبطال',
      badge: '⚽ تسديد مقوّس',
      control: 'سحب وتقويس',
      desc: 'قوّس الكرة حوالين الحائط البشري وسجّل في التسعين الذهبية عبر 3 استادات عالمية!',
      cover: 'assets/cover_curve_kick.jpg',
      worlds: ['ملعب الحي', 'استاد الأبطال', 'نهائي الكأس']
    },
    {
      id: 'king-bowling',
      section: 'sports',
      title: 'ملك البولينج',
      badge: '🎳 سترايك ذهبي',
      control: 'سحب وتقويس',
      desc: 'دحرج الكرة بلفّة احترافية وأسقط القوارير وقارورة الملك الذهبية عبر 3 صالات عالمية!',
      cover: 'assets/cover_king_bowling.jpg',
      worlds: ['صالة الأبطال', 'صالة النجوم', 'البطولة الذهبية']
    },
    {
      id: 'hero-archery',
      section: 'sports',
      title: 'رامي الأبطال',
      badge: '🏹 رماية دقيقة',
      control: 'سحب وإطلاق',
      desc: 'اسحب القوس وأصِب منتصف الهدف والتفاحة الذهبية والبالونات مع تركيز الصقر في 3 ميادين!',
      cover: 'assets/cover_hero_archery.jpg',
      worlds: ['غابة الأبطال', 'ميدان القلعة', 'البطولة الذهبية']
    },
    {
      id: 'air-hockey',
      section: 'sports',
      title: 'هوكي الأبطال',
      badge: '🏒 هوكي سريع',
      control: 'سحب باللمس',
      desc: 'مباريات هوكي هوائي مثيرة بفيزياء ارتداد حقيقية وحلقات تسريع ضد خصم ذكي متدرج!',
      cover: 'assets/cover_air_hockey.jpg',
      worlds: ['صالة الجليد', 'حلبة النيون', 'استاد الذهب']
    },
    {
      id: 'pro-tennis',
      section: 'sports',
      title: 'تنس الأبطال',
      badge: '🎾 بطولة تنس',
      control: 'سحب / أزرار',
      desc: 'بطولات تنس ثلاثية الأبعاد مع الضربة الساحقة المشتعلة 🔥 عبر الملاعب العشبية والترابية والليلية!',
      cover: 'assets/cover_pro_tennis.jpg',
      worlds: ['الملاعب العشبية', 'الملاعب الترابية', 'الملاعب الزرقاء']
    },
    {
      id: 'snow-slalom',
      section: 'sports',
      title: 'تزلج الجبال',
      badge: '⛷️ سباق ثلجي',
      control: 'سحب / أزرار',
      desc: 'انطلق بين بوابات الأعلام واقفز من المنحدرات الثلجية لجمع الميداليات عبر 3 قمم جبلية!',
      cover: 'assets/cover_snow_slalom.jpg',
      worlds: ['قمة الصنوبر', 'وادي الجليد', 'بطولة الألب']
    },
    {
      id: 'table-pingpong',
      section: 'sports',
      title: 'بطل البينج بونج',
      badge: '🏓 تنس طاولة',
      control: 'سحب / أزرار',
      desc: 'قوّس الكرة بالدوران الجانبي وأطلق الضربة الدوارة المشتعلة 🔥 ضد منافسين محترفين في 3 بطولات!',
      cover: 'assets/cover_table_pingpong.jpg',
      worlds: ['نادي الأبطال', 'بطولة الصيف', 'النهائي العالمي']
    },
    {
      id: 'pro-billiards',
      section: 'sports',
      title: 'بلياردو الأبطال',
      badge: '🎱 تصويب دقيق',
      control: 'سحب وإطلاق',
      desc: 'صوّب بالعصا وتوقّع مسار الكرات بفيزياء بلياردو حقيقية لتنظيف الطاولة في 3 صالات عالمية!',
      cover: 'assets/cover_pro_billiards.jpg',
      worlds: ['نادي الكلاسيك', 'صالة الأبطال', 'البطولة الذهبية']
    },
    {
      id: 'champion-volley',
      section: 'sports',
      title: 'كرة الطائرة الذهبية',
      badge: '🏐 بطولة الطائرة',
      control: 'أزرار / سحب + ساحقة',
      desc: 'مباريات كرة طائرة شاطئية حماسية مع القفز والضربة الساحقة النارية 🔥 ضد أبطال الشاطئ والصالة الذهبية!',
      cover: 'assets/cover_champion_volley.jpg',
      worlds: ['شاطئ النخيل', 'ملعب الغروب', 'الصالة الذهبية']
    },
    {
      id: 'boxing-champs',
      section: 'sports',
      title: 'ملاكمة الأبطال',
      badge: '🥊 بطولة الملاكمة',
      control: 'تفادي + صد + لكمة',
      desc: 'تفادَ هجمات الخصوم وردّ بالهجمة المرتدة ×2 واللكمة الذهبية النارية 🔥 للفوز بحزام البطولة عبر 3 حلبات!',
      cover: 'assets/cover_boxing_champs.jpg',
      worlds: ['نادي الأبطال', 'حلبة النيون', 'الحزام الذهبي']
    }
  ];

  const RANKS = [
    { min: 0, title: 'بطل جديد', color: '#94a3b8' },
    { min: 180, title: 'مغامر شجاع', color: '#38bdf8' },
    { min: 580, title: 'نجم الألعاب', color: '#10b981' },
    { min: 1150, title: 'قائد الأبطال', color: '#f59e0b' },
    { min: 1850, title: 'ملك التحدي', color: '#f97316' },
    { min: 2400, title: 'أسطورة يلا أركيد', color: '#fbbf24' },
    { min: 3000, title: 'إمبراطور يلا أركيد', color: '#f472b6' },
    { min: 3600, title: 'سيد المجرات الذهبي', color: '#38bdf8' }
  ];

  let highScores = Store.get('scores', {});
  let progress = Store.get('progress', {});
  let lastPlayedId = Store.get('last_game', 'speed-legend-3d');
  let themeMode = Store.get('theme', 'dark');
  let activeSection = 'all';

  let activeGame = null;
  let activeLevel = 1;
  let activeChapter = 0;
  let activeInstance = null;
  let isPaused = false;

  const els = {
    stars: document.getElementById('header-stars'),
    rank: document.getElementById('header-rank'),
    themeBtn: document.getElementById('btn-theme-toggle'),
    iconSun: document.getElementById('icon-sun'),
    iconMoon: document.getElementById('icon-moon'),
    soundBtn: document.getElementById('btn-sound-toggle'),
    soundOn: document.getElementById('icon-sound-on'),
    soundOff: document.getElementById('icon-sound-off'),
    heroImg: document.getElementById('hero-img'),
    heroTag: document.getElementById('hero-tag'),
    heroTitle: document.getElementById('hero-title'),
    heroDesc: document.getElementById('hero-desc'),
    heroPlay: document.getElementById('btn-hero-play'),
    sectionTabs: document.getElementById('section-tabs'),
    sectionsContainer: document.getElementById('sections-container'),
    levelModal: document.getElementById('level-modal'),
    levelCover: document.getElementById('level-cover'),
    levelTitle: document.getElementById('level-game-title'),
    levelSub: document.getElementById('level-game-sub'),
    chapterTabs: document.getElementById('chapter-tabs'),
    levelGrid: document.getElementById('level-grid'),
    levelClose: document.getElementById('btn-close-levels'),
    levelQuick: document.getElementById('btn-quick-play-level'),
    stageModal: document.getElementById('game-modal'),
    stageTitle: document.getElementById('stage-game-title'),
    stageLevelBadge: document.getElementById('stage-level-badge'),
    stageGoal: document.getElementById('stage-goal'),
    stageContainer: document.getElementById('stage-container'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    stageBack: document.getElementById('btn-close-game'),
    stageLevelsBtn: document.getElementById('btn-open-levels'),
    stageRestart: document.getElementById('btn-stage-restart'),
    stagePause: document.getElementById('btn-stage-pause'),
    iconPause: document.getElementById('icon-pause'),
    iconResume: document.getElementById('icon-resume')
  };

  function getSection(secId) {
    return SECTIONS.find(s => s.id === secId) || SECTIONS[0];
  }
  function getProg(id) {
    if (!progress[id]) progress[id] = { unlocked: 1, stars: {} };
    if (progress[id].unlocked > MAX_LEVELS) progress[id].unlocked = MAX_LEVELS;
    return progress[id];
  }
  function getStars(id) {
    const p = progress[id];
    return p && p.stars ? Object.values(p.stars).reduce((a, b) => a + b, 0) : 0;
  }
  function updateHeader() {
    const total = GAMES.reduce((s, g) => s + getStars(g.id), 0);
    els.stars.textContent = String(total);
    let r = RANKS[0];
    for (const item of RANKS) if (total >= item.min) r = item;
    els.rank.textContent = r.title;
    els.rank.style.color = r.color;
  }

  function applyTheme(mode) {
    themeMode = mode;
    document.documentElement.classList.toggle('light', mode === 'light');
    els.iconSun.classList.toggle('hidden', mode !== 'light');
    els.iconMoon.classList.toggle('hidden', mode === 'light');
    Store.set('theme', mode);
    if (activeInstance && activeInstance.onThemeChange) activeInstance.onThemeChange();
  }

  function updateSound() {
    const on = SFX.isEnabled();
    els.soundOn.classList.toggle('hidden', !on);
    els.soundOff.classList.toggle('hidden', on);
  }

  function renderHero() {
    const g = GAMES.find(x => x.id === lastPlayedId) || GAMES[0];
    const sec = getSection(g.section);
    const p = getProg(g.id);
    els.heroImg.src = g.cover;
    els.heroImg.alt = g.title;
    els.heroTag.textContent = p.unlocked > 1
      ? `${sec.icon} ${sec.title} · أكمل المستوى ${p.unlocked}/${MAX_LEVELS}`
      : `${sec.icon} ${sec.title} · ${MAX_LEVELS} مستوى`;
    els.heroTitle.textContent = g.title;
    els.heroDesc.textContent = g.desc;
    els.heroPlay.onclick = () => openLevels(g.id);
  }

  function renderSectionTabs() {
    const tabs = [
      { id: 'all', icon: '🎮', title: 'كل العوالم' },
      ...SECTIONS
    ];
    els.sectionTabs.innerHTML = tabs.map(t => {
      const active = activeSection === t.id;
      const spanCls = t.id === 'all' ? 'col-span-2 sm:col-span-1' : '';
      return `
        <button type="button" data-sec="${t.id}"
          class="btn-tactile ${spanCls} shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl text-xs font-extrabold border transition-colors ${
            active
              ? 'bg-[var(--primary)] text-white border-transparent shadow-md'
              : t.id === 'legendary'
                ? 'bg-[var(--card)] text-amber-400 border-amber-400/45'
                : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
          }">
          <span>${t.icon}</span>
          <span>${t.title}</span>
        </button>`;
    }).join('');

    els.sectionTabs.querySelectorAll('[data-sec]').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.tap();
        activeSection = btn.dataset.sec;
        renderSectionTabs();
        renderSections();
      });
    });
  }

  function renderGameCard(g, sec) {
    const stars = getStars(g.id);
    const best = highScores[g.id] || 0;
    const prog = getProg(g.id);
    const isLeg = sec.id === 'legendary';
    return `
      <article class="game-card rounded-3xl bg-[var(--card)] border ${isLeg ? 'border-amber-400/55 ring-1 ring-amber-400/25' : 'border-[var(--border)]'} overflow-hidden shadow-sm flex flex-col">
        <button type="button" data-open="${g.id}" class="text-right flex flex-col flex-1 focus:outline-none">
          <div class="relative w-full aspect-[16/10] overflow-hidden bg-slate-900">
            <img src="${g.cover}" alt="${g.title}" class="card-img w-full h-full object-cover" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20"></div>
            <span class="absolute top-3 left-3 px-2.5 py-1 rounded-xl ${isLeg ? 'bg-amber-500/85 text-slate-950' : 'bg-black/60 text-white'} backdrop-blur-md text-xs font-extrabold">${g.badge}</span>
            <span class="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-lg bg-black/65 backdrop-blur-md text-xs font-extrabold text-amber-300 tabular-nums">★ ${stars}/${MAX_STARS_PER_GAME}</span>
            <span class="absolute bottom-2.5 right-3 px-2 py-0.5 rounded-lg bg-black/55 backdrop-blur-md text-xs font-bold text-white">المستوى ${prog.unlocked}/${MAX_LEVELS}</span>
          </div>
          <div class="p-4 flex-1 flex flex-col justify-between gap-2.5">
            <div>
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-lg font-black leading-snug">${g.title}</h3>
                <span class="text-[11px] font-bold px-2 py-0.5 rounded-lg" style="background:${sec.pillBg};color:${sec.pillText};border:1px solid ${sec.pillBorder}">${sec.icon} ${sec.title}</span>
              </div>
              <p class="text-xs text-[var(--muted-foreground)] mt-1.5 leading-relaxed">${g.desc}</p>
            </div>
            <div class="pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <span class="text-[var(--muted-foreground)] font-medium">${g.control}</span>
              <span class="font-extrabold text-[var(--primary)]">أعلى سكور: ${best}</span>
            </div>
          </div>
        </button>
      </article>`;
  }

  function renderSections() {
    const visibleSections = activeSection === 'all'
      ? SECTIONS
      : SECTIONS.filter(s => s.id === activeSection);

    els.sectionsContainer.innerHTML = visibleSections.map(sec => {
      const secGames = GAMES.filter(g => g.section === sec.id);
      const secStars = secGames.reduce((sum, g) => sum + getStars(g.id), 0);
      const secMax = secGames.length * MAX_STARS_PER_GAME;
      const isLeg = sec.id === 'legendary';
      return `
        <section class="space-y-3.5">
          <div class="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[var(--card)] border ${isLeg ? 'border-amber-400/50' : 'border-[var(--border)]'}">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${sec.accent} text-white text-xl flex items-center justify-center shadow-md shrink-0">${sec.icon}</div>
              <div class="min-w-0">
                <h3 class="text-base sm:text-lg font-black leading-tight">${sec.title}</h3>
                <p class="text-xs text-[var(--muted-foreground)] truncate mt-0.5">${sec.subtitle}</p>
              </div>
            </div>
            <div class="shrink-0 text-left">
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs font-extrabold text-amber-400 tabular-nums">★ ${secStars}/${secMax}</span>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${secGames.map(g => renderGameCard(g, sec)).join('')}
          </div>
        </section>`;
    }).join('');

    els.sectionsContainer.querySelectorAll('[data-open]').forEach(b => {
      b.addEventListener('click', () => openLevels(b.dataset.open));
    });
  }

  function renderChapterView() {
    if (!activeGame) return;
    const g = activeGame;
    const prog = getProg(g.id);

    els.chapterTabs.innerHTML = [0, 1, 2].map(ci => {
      const start = ci * 10 + 1;
      const end = start + 9;
      const active = activeChapter === ci;
      let cStars = 0;
      for (let l = start; l <= end; l++) cStars += (prog.stars[l] || 0);
      return `
        <button type="button" data-ch="${ci}"
          class="btn-tactile rounded-2xl py-2 px-1.5 border text-center transition-colors ${
            active
              ? 'bg-[var(--primary)] text-white border-transparent shadow-sm'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
          }">
          <div class="text-[11px] font-black truncate">${g.worlds[ci]}</div>
          <div class="text-[10px] mt-0.5 ${active ? 'text-white/90' : 'text-[var(--muted-foreground)]'} font-bold tabular-nums">${start}-${end} · ★${cStars}</div>
        </button>`;
    }).join('');

    els.chapterTabs.querySelectorAll('[data-ch]').forEach(b => {
      b.addEventListener('click', () => {
        SFX.tap();
        activeChapter = Number(b.dataset.ch);
        renderChapterView();
      });
    });

    const startLvl = activeChapter * 10 + 1;
    els.levelGrid.innerHTML = Array.from({ length: 10 }, (_, idx) => {
      const lvl = startLvl + idx;
      const unlocked = lvl <= prog.unlocked;
      const st = prog.stars[lvl] || 0;
      const isCurrent = lvl === prog.unlocked;
      const isBoss = lvl % 5 === 0;
      const tileCls = isCurrent
        ? 'bg-[var(--primary)]/20 border-[var(--primary)] text-[var(--foreground)] ring-2 ring-sky-400/40 shadow-md'
        : st === 3
          ? 'bg-amber-500/10 border-amber-400/45 text-[var(--foreground)] shadow-sm'
          : unlocked
            ? 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]'
            : 'bg-[var(--background)] border-[var(--border)]/40 opacity-50';
      return `
        <button type="button" data-lvl="${lvl}" ${unlocked ? '' : 'disabled'}
          class="btn-tactile relative rounded-2xl py-2.5 px-1 border flex flex-col items-center justify-center gap-1 ${tileCls}">
          ${isBoss && unlocked ? '<span class="absolute top-1 right-1 text-[9px] leading-none" aria-hidden="true">👑</span>' : ''}
          <span class="text-base font-black tabular-nums leading-none">${unlocked ? lvl : '🔒'}</span>
          <span class="text-xs leading-none">${[1, 2, 3].map(n => `<span style="color:${n <= st ? '#f59e0b' : 'var(--border)'};${n <= st ? 'text-shadow:0 0 8px rgba(245,158,11,0.55);' : ''}">★</span>`).join('')}</span>
        </button>`;
    }).join('');

    els.levelGrid.querySelectorAll('[data-lvl]').forEach(b => {
      b.addEventListener('click', () => {
        els.levelModal.classList.add('hidden');
        launchLevel(g, Number(b.dataset.lvl));
      });
    });
  }

  function openLevels(gameId) {
    const g = GAMES.find(x => x.id === gameId);
    if (!g) return;
    SFX.tap();
    activeGame = g;
    const sec = getSection(g.section);
    const prog = getProg(g.id);
    activeChapter = Math.min(2, Math.floor((prog.unlocked - 1) / 10));

    els.levelCover.src = g.cover;
    els.levelTitle.textContent = g.title;
    els.levelSub.textContent = `${sec.icon} ${sec.title} · 30 مستوى · ★ ${getStars(g.id)}/${MAX_STARS_PER_GAME}`;

    renderChapterView();

    els.levelQuick.textContent = `العب المستوى ${prog.unlocked}`;
    els.levelQuick.onclick = () => {
      els.levelModal.classList.add('hidden');
      launchLevel(g, prog.unlocked);
    };

    els.levelModal.classList.remove('hidden');
  }

  function setPauseIcons(p) {
    isPaused = Boolean(p);
    els.iconPause.classList.toggle('hidden', isPaused);
    els.iconResume.classList.toggle('hidden', !isPaused);
  }

  function launchLevel(game, level) {
    const factory = getGameFactory(game.id);
    if (!factory) return;
    if (activeInstance) { activeInstance.destroy(); activeInstance = null; }

    activeGame = game;
    activeLevel = Math.max(1, Math.min(MAX_LEVELS, level));
    lastPlayedId = game.id;
    Store.set('last_game', lastPlayedId);

    els.stageTitle.textContent = game.title;
    els.stageLevelBadge.textContent = `م${activeLevel}`;
    els.stageGoal.textContent = game.desc;
    els.hudScore.textContent = '0';
    els.hudBest.textContent = String(highScores[game.id] || 0);
    els.stageContainer.innerHTML = '';
    setPauseIcons(false);

    els.stageModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    let roundStartBest = highScores[game.id] || 0;
    const api = {
      onPauseChange: setPauseIcons,
      onGoal(txt) { els.stageGoal.textContent = txt; },
      onScore(val) {
        if (val === 0) roundStartBest = highScores[game.id] || 0;
        els.hudScore.textContent = String(val);
        if (val > (highScores[game.id] || 0)) {
          highScores[game.id] = val;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(val);
        }
      },
      onGameOver(finalScore) {
        if (finalScore > (highScores[game.id] || 0)) {
          highScores[game.id] = finalScore;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(finalScore);
        }
        const isNew = finalScore > roundStartBest;
        roundStartBest = highScores[game.id] || 0;
        return isNew;
      },
      onLevelComplete(lvl, finalScore, starsEarned = 3) {
        const prog = getProg(game.id);
        prog.stars[lvl] = Math.max(prog.stars[lvl] || 0, Math.min(3, Math.max(1, starsEarned)));
        if (lvl < MAX_LEVELS && prog.unlocked <= lvl) prog.unlocked = lvl + 1;
        Store.set('progress', progress);
        if (finalScore > (highScores[game.id] || 0)) {
          highScores[game.id] = finalScore;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(finalScore);
        }
        updateHeader();
      },
      goToLevel(nextLvl) { launchLevel(game, nextLvl); },
      openLevelPicker() { const id = game.id; closeStage(); openLevels(id); }
    };

    requestAnimationFrame(() => {
      activeInstance = factory(els.stageContainer, api, activeLevel);
    });
  }

  function closeStage() {
    SFX.tap();
    if (activeInstance) { activeInstance.destroy(); activeInstance = null; }
    els.stageModal.classList.add('hidden');
    document.body.style.overflow = '';
    updateHeader();
    renderHero();
    renderSections();
  }

  els.themeBtn.addEventListener('click', () => { SFX.tap(); applyTheme(themeMode === 'light' ? 'dark' : 'light'); });
  els.soundBtn.addEventListener('click', () => { SFX.setEnabled(!SFX.isEnabled()); updateSound(); if (SFX.isEnabled()) SFX.tap(); });
  els.levelClose.addEventListener('click', () => { SFX.tap(); els.levelModal.classList.add('hidden'); });
  els.levelModal.addEventListener('click', e => { if (e.target === els.levelModal) els.levelModal.classList.add('hidden'); });
  els.stageBack.addEventListener('click', closeStage);
  els.stageLevelsBtn.addEventListener('click', () => { const id = activeGame && activeGame.id; closeStage(); if (id) openLevels(id); });
  els.stageRestart.addEventListener('click', () => { if (!activeInstance) return; SFX.tap(); setPauseIcons(false); activeInstance.restart(); });
  els.stagePause.addEventListener('click', () => {
    if (!activeInstance) return; SFX.tap();
    if (isPaused) { setPauseIcons(false); activeInstance.resume(); }
    else { setPauseIcons(true); activeInstance.pause(); }
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!els.stageModal.classList.contains('hidden')) closeStage();
      else if (!els.levelModal.classList.contains('hidden')) els.levelModal.classList.add('hidden');
    }
  });

  applyTheme(themeMode);
  updateSound();
  updateHeader();
  renderHero();
  renderSectionTabs();
  renderSections();
})();
