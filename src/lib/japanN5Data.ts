// Authentic JLPT N5 Dataset — Official N5 Scope (46 Hiragana, 46 Katakana, 103 Kanji, Core Vocab, Daily Sentences, Culture & Middle-Class India->Japan Roadmap)

export interface KanaChar {
  char: string;
  romaji: string;
  hindi: string;
}

export interface KanjiEntry {
  kanji: string;
  on: string;
  kun: string;
  meaning: string;
  hindi: string;
  example: string;
  category: "Numbers" | "Time & Calendar" | "Nature" | "People & Body" | "Places & Direction" | "Actions & Life" | "Objects & Study";
}

export interface N5Sentence {
  jp: string;
  romaji: string;
  hindi: string;
  english: string;
  pattern: string;
}

export interface N5VocabGroup {
  title: string;
  words: Array<{ jp: string; romaji: string; meaning: string }>;
}

export const HIRAGANA_46: KanaChar[] = [
  { char: "あ", romaji: "a", hindi: "अ" }, { char: "い", romaji: "i", hindi: "इ" }, { char: "う", romaji: "u", hindi: "उ" }, { char: "え", romaji: "e", hindi: "ए" }, { char: "お", romaji: "o", hindi: "ओ" },
  { char: "か", romaji: "ka", hindi: "का" }, { char: "き", romaji: "ki", hindi: "कि" }, { char: "く", romaji: "ku", hindi: "कु" }, { char: "け", romaji: "ke", hindi: "के" }, { char: "こ", romaji: "ko", hindi: "को" },
  { char: "さ", romaji: "sa", hindi: "सा" }, { char: "し", romaji: "shi", hindi: "शि" }, { char: "す", romaji: "su", hindi: "सु" }, { char: "せ", romaji: "se", hindi: "से" }, { char: "そ", romaji: "so", hindi: "सो" },
  { char: "た", romaji: "ta", hindi: "ता" }, { char: "ち", romaji: "chi", hindi: "चि" }, { char: "つ", romaji: "tsu", hindi: "त्सु" }, { char: "て", romaji: "te", hindi: "ते" }, { char: "と", romaji: "to", hindi: "तो" },
  { char: "な", romaji: "na", hindi: "ना" }, { char: "に", romaji: "ni", hindi: "नि" }, { char: "ぬ", romaji: "nu", hindi: "नु" }, { char: "ね", romaji: "ne", hindi: "ने" }, { char: "の", romaji: "no", hindi: "नो" },
  { char: "は", romaji: "ha", hindi: "हा" }, { char: "ひ", romaji: "hi", hindi: "हि" }, { char: "ふ", romaji: "fu", hindi: "फु" }, { char: "へ", romaji: "he", hindi: "हे" }, { char: "ほ", romaji: "ho", hindi: "हो" },
  { char: "ま", romaji: "ma", hindi: "मा" }, { char: "み", romaji: "mi", hindi: "मि" }, { char: "む", romaji: "mu", hindi: "मु" }, { char: "め", romaji: "me", hindi: "मे" }, { char: "も", romaji: "mo", hindi: "मो" },
  { char: "や", romaji: "ya", hindi: "या" }, { char: "ゆ", romaji: "yu", hindi: "यु" }, { char: "よ", romaji: "yo", hindi: "यो" },
  { char: "ら", romaji: "ra", hindi: "रा" }, { char: "り", romaji: "ri", hindi: "रि" }, { char: "る", romaji: "ru", hindi: "रु" }, { char: "れ", romaji: "re", hindi: "रे" }, { char: "ろ", romaji: "ro", hindi: "रो" },
  { char: "わ", romaji: "wa", hindi: "वा" }, { char: "を", romaji: "wo", hindi: "ओ" }, { char: "ん", romaji: "n", hindi: "न्" },
];

export const KATAKANA_46: KanaChar[] = [
  { char: "ア", romaji: "a", hindi: "अ" }, { char: "イ", romaji: "i", hindi: "इ" }, { char: "ウ", romaji: "u", hindi: "उ" }, { char: "エ", romaji: "e", hindi: "ए" }, { char: "オ", romaji: "o", hindi: "ओ" },
  { char: "カ", romaji: "ka", hindi: "का" }, { char: "キ", romaji: "ki", hindi: "कि" }, { char: "ク", romaji: "ku", hindi: "कु" }, { char: "ケ", romaji: "ke", hindi: "के" }, { char: "コ", romaji: "ko", hindi: "को" },
  { char: "サ", romaji: "sa", hindi: "सा" }, { char: "シ", romaji: "shi", hindi: "शि" }, { char: "ス", romaji: "su", hindi: "सु" }, { char: "セ", romaji: "se", hindi: "से" }, { char: "ソ", romaji: "so", hindi: "सो" },
  { char: "タ", romaji: "ta", hindi: "ता" }, { char: "チ", romaji: "chi", hindi: "चि" }, { char: "ツ", romaji: "tsu", hindi: "त्सु" }, { char: "テ", romaji: "te", hindi: "ते" }, { char: "ト", romaji: "to", hindi: "तो" },
  { char: "ナ", romaji: "na", hindi: "ना" }, { char: "ニ", romaji: "ni", hindi: "नि" }, { char: "ヌ", romaji: "nu", hindi: "नु" }, { char: "ネ", romaji: "ne", hindi: "ने" }, { char: "ノ", romaji: "no", hindi: "नो" },
  { char: "ハ", romaji: "ha", hindi: "हा" }, { char: "ヒ", romaji: "hi", hindi: "हि" }, { char: "フ", romaji: "fu", hindi: "फु" }, { char: "ヘ", romaji: "he", hindi: "हे" }, { char: "ホ", romaji: "ho", hindi: "हो" },
  { char: "マ", romaji: "ma", hindi: "मा" }, { char: "ミ", romaji: "mi", hindi: "मि" }, { char: "ム", romaji: "mu", hindi: "मु" }, { char: "メ", romaji: "me", hindi: "मे" }, { char: "モ", romaji: "mo", hindi: "मो" },
  { char: "ヤ", romaji: "ya", hindi: "या" }, { char: "ユ", romaji: "yu", hindi: "यु" }, { char: "ヨ", romaji: "yo", hindi: "यो" },
  { char: "ラ", romaji: "ra", hindi: "रा" }, { char: "リ", romaji: "ri", hindi: "रि" }, { char: "ル", romaji: "ru", hindi: "रु" }, { char: "レ", romaji: "re", hindi: "रे" }, { char: "ロ", romaji: "ro", hindi: "रो" },
  { char: "ワ", romaji: "wa", hindi: "वा" }, { char: "ヲ", romaji: "wo", hindi: "ओ" }, { char: "ン", romaji: "n", hindi: "न्" },
];

// Official Complete 103 JLPT N5 Kanji Set
export const JLPT_N5_KANJI_103: KanjiEntry[] = [
  // Numbers (15)
  { kanji: "一", on: "イチ", kun: "ひと", meaning: "One", hindi: "एक", example: "一人 (hitori - 1 person)", category: "Numbers" },
  { kanji: "二", on: "ニ", kun: "ふた", meaning: "Two", hindi: "दो", example: "二月 (nigatsu - February)", category: "Numbers" },
  { kanji: "三", on: "サン", kun: "み", meaning: "Three", hindi: "तीन", example: "三日 (mikka - 3rd day)", category: "Numbers" },
  { kanji: "四", on: "シ", kun: "よん", meaning: "Four", hindi: "चार", example: "四時 (yoji - 4 o'clock)", category: "Numbers" },
  { kanji: "五", on: "ゴ", kun: "いつ", meaning: "Five", hindi: "पाँच", example: "五分 (gofun - 5 min)", category: "Numbers" },
  { kanji: "六", on: "ロク", kun: "む", meaning: "Six", hindi: "छह", example: "六月 (rokugatsu - June)", category: "Numbers" },
  { kanji: "七", on: "シチ", kun: "なな", meaning: "Seven", hindi: "सात", example: "七時 (shichiji - 7 o'clock)", category: "Numbers" },
  { kanji: "八", on: "ハチ", kun: "や", meaning: "Eight", hindi: "आठ", example: "八日 (youka - 8th day)", category: "Numbers" },
  { kanji: "九", on: "キュウ", kun: "ここの", meaning: "Nine", hindi: "नौ", example: "九時 (kuji - 9 o'clock)", category: "Numbers" },
  { kanji: "十", on: "ジュウ", kun: "とお", meaning: "Ten", hindi: "दस", example: "十分 (juppun - 10 min)", category: "Numbers" },
  { kanji: "百", on: "ヒャク", kun: "—", meaning: "Hundred", hindi: "सौ", example: "百円 (hyaku-en - ¥100)", category: "Numbers" },
  { kanji: "千", on: "セン", kun: "ち", meaning: "Thousand", hindi: "हज़ार", example: "千円 (sen-en - ¥1000)", category: "Numbers" },
  { kanji: "万", on: "マン", kun: "—", meaning: "Ten Thousand", hindi: "दस हज़ार", example: "一万円 (ichiman-en)", category: "Numbers" },
  { kanji: "円", on: "エン", kun: "まる", meaning: "Yen / Circle", hindi: "येन / गोल", example: "五百円 (gohyaku-en)", category: "Numbers" },
  { kanji: "半", on: "ハン", kun: "なか", meaning: "Half", hindi: "आधा", example: "一時半 (ichiji-han - 1:30)", category: "Numbers" },

  // Time & Calendar (16)
  { kanji: "日", on: "ニチ", kun: "ひ", meaning: "Day / Sun", hindi: "दिन / सूरज", example: "日本 (nihon - Japan)", category: "Time & Calendar" },
  { kanji: "月", on: "ゲツ", kun: "つき", meaning: "Month / Moon", hindi: "महीना / चाँद", example: "月曜日 (getsuyoubi - Mon)", category: "Time & Calendar" },
  { kanji: "火", on: "カ", kun: "ひ", meaning: "Fire / Tue", hindi: "आग / मंगलवार", example: "火曜日 (kayoubi - Tue)", category: "Time & Calendar" },
  { kanji: "水", on: "スイ", kun: "みず", meaning: "Water / Wed", hindi: "पानी / बुधवार", example: "水曜日 (suiyoubi - Wed)", category: "Time & Calendar" },
  { kanji: "木", on: "モク", kun: "き", meaning: "Tree / Thu", hindi: "पेड़ / गुरुवार", example: "木曜日 (mokuyoubi - Thu)", category: "Time & Calendar" },
  { kanji: "金", on: "キン", kun: "かね", meaning: "Gold / Money / Fri", hindi: "सोना / पैसा / शुक्र", example: "金曜日 (kinyoubi - Fri)", category: "Time & Calendar" },
  { kanji: "土", on: "ド", kun: "つち", meaning: "Earth / Sat", hindi: "मिट्टी / शनिवार", example: "土曜日 (doyoubi - Sat)", category: "Time & Calendar" },
  { kanji: "年", on: "ネン", kun: "とし", meaning: "Year", hindi: "साल", example: "今年 (kotoshi - this year)", category: "Time & Calendar" },
  { kanji: "時", on: "ジ", kun: "とき", meaning: "Time / Hour", hindi: "समय / घंटा", example: "時間 (jikan - time)", category: "Time & Calendar" },
  { kanji: "分", on: "フン", kun: "わ", meaning: "Minute / Understand", hindi: "मिनट / समझना", example: "分かります (wakarimasu)", category: "Time & Calendar" },
  { kanji: "今", on: "コン", kun: "いま", meaning: "Now", hindi: "अभी", example: "今日 (kyou - today)", category: "Time & Calendar" },
  { kanji: "毎", on: "マイ", kun: "—", meaning: "Every", hindi: "हर / रोज़", example: "毎日 (mainichi - everyday)", category: "Time & Calendar" },
  { kanji: "週", on: "シュウ", kun: "—", meaning: "Week", hindi: "हफ़्ता", example: "来週 (raishuu - next week)", category: "Time & Calendar" },
  { kanji: "午", on: "ゴ", kun: "—", meaning: "Noon", hindi: "दोपहर", example: "午前 (gozen - AM)", category: "Time & Calendar" },
  { kanji: "先", on: "セン", kun: "さき", meaning: "Before / Previous", hindi: "पहले / पिछला", example: "先生 (sensei - teacher)", category: "Time & Calendar" },
  { kanji: "来", on: "ライ", kun: "く", meaning: "Come / Next", hindi: "आना / अगला", example: "来ます (kimasu - come)", category: "Time & Calendar" },

  // Nature (11)
  { kanji: "山", on: "サン", kun: "やま", meaning: "Mountain", hindi: "पहाड़", example: "富士山 (fujisan - Mt Fuji)", category: "Nature" },
  { kanji: "川", on: "セン", kun: "かわ", meaning: "River", hindi: "नदी", example: "川 (kawa - river)", category: "Nature" },
  { kanji: "天", on: "テン", kun: "あめ", meaning: "Heaven / Sky", hindi: "आकाश", example: "天気 (tenki - weather)", category: "Nature" },
  { kanji: "気", on: "キ", kun: "—", meaning: "Spirit / Air", hindi: "ऊर्जा / हवा", example: "元気 (genki - healthy)", category: "Nature" },
  { kanji: "雨", on: "ウ", kun: "あめ", meaning: "Rain", hindi: "बारिश", example: "大雨 (ooame - heavy rain)", category: "Nature" },
  { kanji: "空", on: "クウ", kun: "そら", meaning: "Sky / Empty", hindi: "आसमान / खाली", example: "空港 (kuukou - airport)", category: "Nature" },
  { kanji: "花", on: "カ", kun: "はな", meaning: "Flower", hindi: "फूल", example: "花見 (hanami - cherry view)", category: "Nature" },
  { kanji: "電", on: "デン", kun: "—", meaning: "Electricity", hindi: "बिजली", example: "電車 (densha - train)", category: "Nature" },
  { kanji: "白", on: "ハク", kun: "しろ", meaning: "White", hindi: "सफ़ेद", example: "白い (shiroi - white)", category: "Nature" },
  { kanji: "長", on: "チョウ", kun: "なが", meaning: "Long / Leader", hindi: "लंबा / प्रमुख", example: "社長 (shachou - CEO)", category: "Nature" },
  { kanji: "高", on: "コウ", kun: "たか", meaning: "High / Expensive", hindi: "ऊँचा / महँगा", example: "高校 (koukou - high school)", category: "Nature" },

  // People & Body (15)
  { kanji: "人", on: "ジン", kun: "ひと", meaning: "Person", hindi: "इंसान", example: "日本人 (nihonjin - Japanese)", category: "People & Body" },
  { kanji: "子", on: "シ", kun: "こ", meaning: "Child", hindi: "बच्चा", example: "子ども (kodomo - child)", category: "People & Body" },
  { kanji: "女", on: "ジョ", kun: "おんな", meaning: "Woman", hindi: "महिला", example: "女の子 (onnanoko - girl)", category: "People & Body" },
  { kanji: "男", on: "ダン", kun: "おとこ", meaning: "Man", hindi: "पुरुष", example: "男の子 (otokonoko - boy)", category: "People & Body" },
  { kanji: "父", on: "フ", kun: "ちち", meaning: "Father", hindi: "पिता", example: "お父さん (otousan)", category: "People & Body" },
  { kanji: "母", on: "ボ", kun: "はは", meaning: "Mother", hindi: "माता", example: "お母さん (okaasan)", category: "People & Body" },
  { kanji: "友", on: "ユウ", kun: "とも", meaning: "Friend", hindi: "दोस्त", example: "友達 (tomodachi - friend)", category: "People & Body" },
  { kanji: "目", on: "モク", kun: "め", meaning: "Eye", hindi: "आँख", example: "目 (me - eye)", category: "People & Body" },
  { kanji: "耳", on: "ジ", kun: "みみ", meaning: "Ear", hindi: "कान", example: "耳 (mimi - ear)", category: "People & Body" },
  { kanji: "口", on: "コウ", kun: "くち", meaning: "Mouth / Exit", hindi: "मुँह / द्वार", example: "出口 (deguchi - exit)", category: "People & Body" },
  { kanji: "手", on: "シュ", kun: "て", meaning: "Hand", hindi: "हाथ", example: "手紙 (tegami - letter)", category: "People & Body" },
  { kanji: "足", on: "ソク", kun: "あし", meaning: "Foot / Leg", hindi: "पैर", example: "足 (ashi - leg)", category: "People & Body" },
  { kanji: "名", on: "メイ", kun: "な", meaning: "Name", hindi: "नाम", example: "名前 (namae - name)", category: "People & Body" },
  { kanji: "生", on: "セイ", kun: "い", meaning: "Life / Birth", hindi: "जीवन / जन्म", example: "学生 (gakusei - student)", category: "People & Body" },
  { kanji: "学", on: "ガク", kun: "まな", meaning: "Study / Learn", hindi: "सीखना / पढ़ाई", example: "大学 (daigaku - university)", category: "People & Body" },

  // Places & Direction (16)
  { kanji: "上", on: "ジョウ", kun: "うえ", meaning: "Up / Above", hindi: "ऊपर", example: "上手 (jouzu - skillful)", category: "Places & Direction" },
  { kanji: "下", on: "カ", kun: "した", meaning: "Down / Below", hindi: "नीचे", example: "地下鉄 (chikatetsu - subway)", category: "Places & Direction" },
  { kanji: "左", on: "サ", kun: "ひだり", meaning: "Left", hindi: "बायाँ", example: "左 (hidari - left)", category: "Places & Direction" },
  { kanji: "右", on: "ウ", kun: "みぎ", meaning: "Right", hindi: "दायाँ", example: "右 (migi - right)", category: "Places & Direction" },
  { kanji: "中", on: "チュウ", kun: "なか", meaning: "Inside / Middle", hindi: "अंदर / बीच", example: "中国 (chuugoku - China)", category: "Places & Direction" },
  { kanji: "外", on: "ガイ", kun: "そと", meaning: "Outside / Foreign", hindi: "बाहर / विदेशी", example: "外国人 (gaikokujin)", category: "Places & Direction" },
  { kanji: "前", on: "ゼン", kun: "まえ", meaning: "Front / Before", hindi: "आगे / पहले", example: "駅前 (ekimae - station front)", category: "Places & Direction" },
  { kanji: "後", on: "ゴ", kun: "うし", meaning: "Behind / After", hindi: "पीछे / बाद में", example: "午後 (gogo - PM)", category: "Places & Direction" },
  { kanji: "東", on: "トウ", kun: "ひがし", meaning: "East", hindi: "पूर्व", example: "東京 (toukyou - Tokyo)", category: "Places & Direction" },
  { kanji: "西", on: "セイ", kun: "にし", meaning: "West", hindi: "पश्चिम", example: "西口 (nishiguchi - west exit)", category: "Places & Direction" },
  { kanji: "南", on: "ナン", kun: "みなみ", meaning: "South", hindi: "दक्षिण", example: "南 (minami - south)", category: "Places & Direction" },
  { kanji: "北", on: "ホク", kun: "きた", meaning: "North", hindi: "उत्तर", example: "北海道 (hokkaido)", category: "Places & Direction" },
  { kanji: "国", on: "コク", kun: "くに", meaning: "Country", hindi: "देश", example: "外国 (gaikoku - abroad)", category: "Places & Direction" },
  { kanji: "駅", on: "エキ", kun: "—", meaning: "Station", hindi: "स्टेशन", example: "東京駅 (Tokyo station)", category: "Places & Direction" },
  { kanji: "校", on: "コウ", kun: "—", meaning: "School", hindi: "स्कूल", example: "学校 (gakkou - school)", category: "Places & Direction" },
  { kanji: "店", on: "テン", kun: "みせ", meaning: "Shop / Store", hindi: "दुकान", example: "店員 (ten-in - clerk)", category: "Places & Direction" },

  // Actions & Life (16)
  { kanji: "行", on: "コウ", kun: "い", meaning: "Go", hindi: "जाना", example: "行きます (ikimasu - go)", category: "Actions & Life" },
  { kanji: "出", on: "シュツ", kun: "で", meaning: "Exit / Go out", hindi: "बाहर जाना", example: "出ます (demasu - exit)", category: "Actions & Life" },
  { kanji: "入", on: "ニュウ", kun: "はい", meaning: "Enter", hindi: "अंदर आना", example: "入口 (iriguchi - entrance)", category: "Actions & Life" },
  { kanji: "見", on: "ケン", kun: "み", meaning: "See / Look", hindi: "देखना", example: "見ます (mimasu - watch)", category: "Actions & Life" },
  { kanji: "聞", on: "ブン", kun: "き", meaning: "Hear / Ask", hindi: "सुनना / पूछना", example: "聞きます (kikimasu)", category: "Actions & Life" },
  { kanji: "食", on: "ショク", kun: "た", meaning: "Eat / Food", hindi: "खाना", example: "食べます (tabemasu)", category: "Actions & Life" },
  { kanji: "飲", on: "イン", kun: "の", meaning: "Drink", hindi: "पीना", example: "飲みます (nomimasu)", category: "Actions & Life" },
  { kanji: "話", on: "ワ", kun: "はな", meaning: "Speak / Story", hindi: "बोलना / कहानी", example: "電話 (denwa - phone)", category: "Actions & Life" },
  { kanji: "読", on: "ドク", kun: "よ", meaning: "Read", hindi: "पढ़ना", example: "読みます (yomimasu)", category: "Actions & Life" },
  { kanji: "書", on: "ショ", kun: "か", meaning: "Write", hindi: "लिखना", example: "書きます (kakimasu)", category: "Actions & Life" },
  { kanji: "買", on: "バイ", kun: "か", meaning: "Buy", hindi: "खरीदना", example: "買い物 (kaimono - shopping)", category: "Actions & Life" },
  { kanji: "休", on: "キュウ", kun: "やす", meaning: "Rest / Holiday", hindi: "आराम / छुट्टी", example: "休み (yasumi - day off)", category: "Actions & Life" },
  { kanji: "立", on: "リツ", kun: "た", meaning: "Stand", hindi: "खड़े होना", example: "立ちます (tachimasu)", category: "Actions & Life" },
  { kanji: "言", on: "ゲン", kun: "い", meaning: "Say", hindi: "कहना", example: "言います (iimasu)", category: "Actions & Life" },
  { kanji: "会", on: "カイ", kun: "あ", meaning: "Meet / Society", hindi: "मिलना / कंपनी", example: "会社 (kaisha - company)", category: "Actions & Life" },
  { kanji: "社", on: "シャ", kun: "やしろ", meaning: "Company / Shrine", hindi: "कंपनी / मंदिर", example: "社員 (shain - employee)", category: "Actions & Life" },

  // Objects & Study / Adjectives (14)
  { kanji: "本", on: "ホン", kun: "もと", meaning: "Book / Origin", hindi: "किताब / मूल", example: "本 (hon - book)", category: "Objects & Study" },
  { kanji: "語", on: "ゴ", kun: "かた", meaning: "Language", hindi: "भाषा", example: "日本語 (nihongo - Japanese)", category: "Objects & Study" },
  { kanji: "車", on: "シャ", kun: "くるま", meaning: "Car / Vehicle", hindi: "गाड़ी", example: "自転車 (jitensha - bicycle)", category: "Objects & Study" },
  { kanji: "大", on: "ダイ", kun: "おお", meaning: "Big", hindi: "बड़ा", example: "大きい (ookii - big)", category: "Objects & Study" },
  { kanji: "小", on: "ショウ", kun: "ちい", meaning: "Small", hindi: "छोटा", example: "小さい (chiisai - small)", category: "Objects & Study" },
  { kanji: "新", on: "シン", kun: "あたら", meaning: "New", hindi: "नया", example: "新聞 (shinbun - newspaper)", category: "Objects & Study" },
  { kanji: "古", on: "コ", kun: "ふる", meaning: "Old", hindi: "पुराना", example: "古い (furui - old)", category: "Objects & Study" },
  { kanji: "安", on: "アン", kun: "やす", meaning: "Cheap / Peaceful", hindi: "सस्ता / शांत", example: "安い (yasui - cheap)", category: "Objects & Study" },
  { kanji: "多", on: "タ", kun: "おお", meaning: "Many", hindi: "बहुत", example: "多い (ooi - many)", category: "Objects & Study" },
  { kanji: "少", on: "ショウ", kun: "すく", meaning: "Few / Little", hindi: "कम / थोड़ा", example: "少し (sukoshi - a little)", category: "Objects & Study" },
  { kanji: "間", on: "カン", kun: "あいだ", meaning: "Between / Space", hindi: "बीच में", example: "時間 (jikan - duration)", category: "Objects & Study" },
  { kanji: "道", on: "ドウ", kun: "みち", meaning: "Road / Way", hindi: "रास्ता", example: "柔道 (judou - judo)", category: "Objects & Study" },
  { kanji: "何", on: "カ", kun: "なに", meaning: "What", hindi: "क्या", example: "何時 (nanji - what time)", category: "Objects & Study" },
  { kanji: "魚", on: "ギョ", kun: "さかな", meaning: "Fish", hindi: "मछली", example: "魚 (sakana - fish)", category: "Objects & Study" },
];

export const N5_VOCAB_GROUPS: N5VocabGroup[] = [
  {
    title: "Daily Greetings (Aisatsu)",
    words: [
      { jp: "おはようございます", romaji: "Ohayou gozaimasu", meaning: "Good morning (polite)" },
      { jp: "こんにちは", romaji: "Konnichiwa", meaning: "Hello / Good afternoon" },
      { jp: "こんばんは", romaji: "Konbanwa", meaning: "Good evening" },
      { jp: "ありがとうございます", romaji: "Arigatou gozaimasu", meaning: "Thank you very much" },
      { jp: "すみません", romaji: "Sumimasen", meaning: "Excuse me / Sorry" },
      { jp: "いただきます", romaji: "Itadakimasu", meaning: "Said before eating" },
      { jp: "ごちそうさまでした", romaji: "Gochisousama deshita", meaning: "Thanks for the meal" },
      { jp: "おつかれさまです", romaji: "Otsukaresama desu", meaning: "Good work today (office!)" },
    ],
  },
  {
    title: "Travel & Train Survival",
    words: [
      { jp: "えき", romaji: "Eki", meaning: "Train station" },
      { jp: "でんしゃ", romaji: "Densha", meaning: "Train" },
      { jp: "きっぷ", romaji: "Kippu", meaning: "Ticket" },
      { jp: "でぐち", romaji: "Deguchi", meaning: "Exit" },
      { jp: "いりぐち", romaji: "Iriguchi", meaning: "Entrance" },
      { jp: "コンビニ", romaji: "Konbini", meaning: "24/7 convenience store" },
      { jp: "いくらですか", romaji: "Ikura desu ka?", meaning: "How much is it?" },
      { jp: "トイレ", romaji: "Toire", meaning: "Restroom" },
    ],
  },
  {
    title: "Food & Restaurant",
    words: [
      { jp: "みず", romaji: "Mizu", meaning: "Water" },
      { jp: "おちゃ", romaji: "Ocha", meaning: "Green tea" },
      { jp: "ごはん", romaji: "Gohan", meaning: "Rice / Meal" },
      { jp: "ラーメン", romaji: "Ramen", meaning: "Ramen noodle soup" },
      { jp: "おいしい", romaji: "Oishii", meaning: "Delicious!" },
      { jp: "おかいけい", romaji: "Okaikei", meaning: "Check / Bill please" },
    ],
  },
  {
    title: "Study, Tech & Work",
    words: [
      { jp: "しごと", romaji: "Shigoto", meaning: "Work / Job" },
      { jp: "かいしゃ", romaji: "Kaisha", meaning: "Company" },
      { jp: "べんきょう", romaji: "Benkyou", meaning: "Study" },
      { jp: "パソコン", romaji: "Pasokon", meaning: "Laptop / PC" },
      { jp: "でんわ", romaji: "Denwa", meaning: "Phone" },
      { jp: "アルバイト", romaji: "Arubaito", meaning: "Part-time job" },
    ],
  },
];

export const N5_DAILY_SENTENCES: N5Sentence[] = [
  { jp: "はじめまして。インドから来ました。", romaji: "Hajimemashite. Indo kara kimashita.", hindi: "Aapse milkar khushi hui. Main India se aaya hoon.", english: "Nice to meet you. I came from India.", pattern: "〜から来ました" },
  { jp: "私はエンジニアになりたいです。", romaji: "Watashi wa enjinia ni naritai desu.", hindi: "Main engineer banna chahta hoon.", english: "I want to become an engineer.", pattern: "〜になりたいです" },
  { jp: "毎日日本語を勉強しています。", romaji: "Mainichi nihongo wo benkyou shite imasu.", hindi: "Main roz Japanese padh raha hoon.", english: "I study Japanese every day.", pattern: "〜ています" },
  { jp: "すみません、もう一度お願いします。", romaji: "Sumimasen, mou ichido onegaishimasu.", hindi: "Maaf kijiye, ek baar phir boliye.", english: "Excuse me, one more time please.", pattern: "Polite request" },
  { jp: "このラーメンはとてもおいしいです。", romaji: "Kono ramen wa totemo oishii desu.", hindi: "Yeh ramen bahut tasty hai.", english: "This ramen is very delicious.", pattern: "い-adjective" },
  { jp: "東京駅はどこですか。", romaji: "Toukyou-eki wa doko desu ka?", hindi: "Tokyo Station kahan hai?", english: "Where is Tokyo Station?", pattern: "〜はどこですか" },
  { jp: "今日は雨が降っています。", romaji: "Kyou wa ame ga futte imasu.", hindi: "Aaj baarish ho rahi hai.", english: "It is raining today.", pattern: "Weather pattern" },
  { jp: "少しだけ話せます。", romaji: "Sukoshi dake hanasemasu.", hindi: "Main thoda sa bol sakta hoon.", english: "I can speak just a little.", pattern: "Potential form" },
  { jp: "写真を撮ってもいいですか。", romaji: "Shashin wo totte mo ii desu ka?", hindi: "Kya main photo le sakta hoon?", english: "May I take a photo?", pattern: "〜てもいいですか" },
  { jp: "夢は日本で働くことです。", romaji: "Yume wa nihon de hataraku koto desu.", hindi: "Mera sapna Japan mein kaam karna hai.", english: "My dream is to work in Japan.", pattern: "〜ことです" },
];

export const JAPAN_CULTURE_CARDS = [
  {
    title: "Kyoto & Traditional Aesthetics",
    subtitle: "Wa (和) · Harmony & Respect",
    image: "/images/japan_kyoto_hero.jpg",
    summary: "Japan mein log shanti, safai aur samay ki kadar karte hain. Train 1 minute bhi late ho to apology announce hoti hai. Traditional wooden streets (machiya), temples (otera), aur shrines (jinja) roz ki life ka hissa hain.",
    japaneseTerms: ["和 (Wa) — Harmony", "礼儀 (Reigi) — Manners", "鳥居 (Torii) — Shrine Gate"],
    videoUrl: "https://www.youtube.com/results?search_query=kyoto+traditional+culture+walk+4k",
  },
  {
    title: "Tokyo City Life & Izakaya Streets",
    subtitle: "Konbini · Trains · Honne & Tatemae",
    image: "/images/japan_culture_street.jpg",
    summary: "Tokyo duniya ka sabse safe metro city hai. Train ke andar phone calls avoid kiye jaate hain, queue strictly follow hoti hai, aur 'Konbini' (7-Eleven, Lawson, FamilyMart) 24 ghante fresh food aur bills ke liye life-saver hain.",
    japaneseTerms: ["コンビニ (Konbini) — Convenience Store", "電車 (Densha) — Local Train", "お疲れ様 (Otsukaresama) — Respect after work"],
    videoUrl: "https://www.youtube.com/results?search_query=tokyo+daily+life+middle+class+vlog",
  },
  {
    title: "Food Culture & Dining Etiquette",
    subtitle: "Itadakimasu · Omotenashi",
    image: "/images/japan_food_tradition.jpg",
    summary: "Khaane se pehle haath jodkar 'Itadakimasu' aur baad mein 'Gochisousama' bolte hain. Noodles (ramen/soba) slurp karna politeness maana jaata hai! Chopsticks (hashi) ko chawal mein seedha khada nahi rakhte.",
    japaneseTerms: ["いただきます — Thank you for food", "箸 (Hashi) — Chopsticks", "お茶 (Ocha) — Green Tea"],
    videoUrl: "https://www.youtube.com/results?search_query=japanese+food+etiquette+explained",
  },
  {
    title: "Festivals (Matsuri) & Yukata",
    subtitle: "Community · Lanterns · Hanami",
    image: "/images/japan_festival_matsuri.jpg",
    summary: "Garmiyon mein 'Matsuri' festivals hote hain jahan log cotton 'Yukata' pehen kar glowing lanterns (chochin), street food (takoyaki, yakisoba) aur fireworks (hanabi) enjoy karte hain. Spring mein Sakura viewing ko 'Hanami' kehte hain.",
    japaneseTerms: ["祭り (Matsuri) — Festival", "浴衣 (Yukata) — Summer Robe", "花見 (Hanami) — Cherry Blossom Viewing"],
    videoUrl: "https://www.youtube.com/results?search_query=japan+summer+matsuri+festival+4k",
  },
];

export const JAPAN_SONGS_LIST = [
  { title: "Suzume — RADWIMPS ft. Toaka", query: "RADWIMPS Suzume ft Toaka" },
  { title: "Yoru ni Kakeru — YOASOBI", query: "YOASOBI Yoru ni Kakeru" },
  { title: "Sparkle — Your Name OST", query: "RADWIMPS Sparkle Your Name" },
  { title: "Lemon — Kenshi Yonezu", query: "Kenshi Yonezu Lemon" },
  { title: "Idol — YOASOBI", query: "YOASOBI Idol" },
  { title: "Blue Bird — Naruto Shippuden", query: "Ikimonogakari Blue Bird" },
];

export const MIDDLE_CLASS_JAPAN_ROADMAP = [
  {
    step: "Step 1 · Months 1–3 (₹0–₹3,000)",
    title: "JLPT N5 Foundation from Home",
    desc: "Hiragana + Katakana (15 days), 103 official Kanji, ~800 core vocab, Genki I / Minna no Nihongo I + free YouTube (Misa/Japanese Ammo). Daily 90 min focus — zero expensive coaching needed!",
  },
  {
    step: "Step 2 · Months 4–9 (₹1,800 exam fee)",
    title: "Clear JLPT N5 → Target JLPT N4",
    desc: "JLPT exam India mein July & December mein hota hai (fee ~₹1,500–₹2,000). N4 clear karte hi Japan ke scholarships, SSW jobs aur entry-level IT interviews mein massive advantage milta hai.",
  },
  {
    step: "Step 3 · Choose Your Low-Budget Visa Path",
    title: "3 Realistic Paths for Indian Middle-Class Students",
    desc: "Path A (Best, ₹0 Tuition): MEXT Scholarship — Government of Japan full tuition + monthly ¥117,000–¥143,000 stipend + flight! | Path B (IT/CS): Build strong Linux/Python/Web portfolio + N3/N2 → Direct Engineer/Specialist Visa (₹0 tuition, full salary!). | Path C (SSW / Specified Skilled Worker): N4 + Skill test in IT/Hospitality/Caregiving → direct paid job.",
  },
  {
    step: "Step 4 · Months 10–18 (Skill Stacking)",
    title: "Pair Japanese with High-Demand Tech Skills",
    desc: "Linux administration, Python, Docker, Web Dev ya Cybersecurity seekho — Japan mein bilingual (English + Japanese N3+) Indian developers ki demand aur salary dono high hain (starting ~¥3.5M–¥5.5M/year ≈ ₹19L–₹30L/yr!).",
  },
  {
    step: "Step 5 · Survival Math (If Going on Student Visa)",
    title: "Part-Time Arubaito (28 hrs/week Legal Limit)",
    desc: "Tokyo/Osaka mein average part-time pay ¥1,100–¥1,300/hr. 28 hrs/week ≈ ¥125,000/month — yeh aapke room (shared house ¥40k–¥55k), groceries/konbini (¥30k), phone/SIM (¥3k) aur train pass (¥8k) cover kar leta hai. Always keep emergency buffer saved before flying!",
  },
];
