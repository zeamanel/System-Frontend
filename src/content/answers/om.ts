import { p, table, ul } from '../info/types'
import type { AnswerContent, AnswerSlug } from './catalog'

/** The answer pages in Afaan Oromoo. Written from the English, which is the reference. */
export const ANSWERS_OM: Record<AnswerSlug, AnswerContent> = {
  'employment-contract': {
    title: 'Waliigalteen hojii Itoophiyaa maal qabaachuu qaba',
    pageTitle: 'Waliigaltee hojii Itoophiyaa: wanti barbaachisu — {app}',
    description:
      'Labsiin Hojjetaa Lak. 1156/2019 waliigaltee hojii Itoophiyaa irraa maal barbaada: haalota isaa, daangaa yaalii guyyaa hojii 60, yeroo beeksisaa, boqonnaa, fi maaliif damee dhuunfaaf mindaan xiqqaan hin jiru.',
    answer:
      'Waliigalteen hojii Itoophiyaa keessatti Labsii Hojjetaa Lak. 1156/2019n bulfama; kunis Lak. 377/2003 haqe. Waliigalteen hojjechiisaa fi hojjetaa, gosa hojii fi iddoo itti hojjetamu, mindaa fi akkamitti yoom kaffalamu, akkasumas yeroo waliigaltee ibsuu qaba. Waliigalteen yeroo murtaa’e hin qabne — ykn yeroo murtaa’e qabu kan haala labsiin hayyamu wajjin walsimu hin taane — waliigaltee yeroo hin murtaa’in dha. Yaaliin ofumaan hin jiru: yoo gamoonni barreeffamaan waliigalan qofa jira, guyyaa hojii jalqabaa irraa lakkaa’ee guyyaa hojii 60 caalaa deemuu hin danda’u.',
    sections: [
      {
        id: 'contains',
        title: 'Waliigalteen maal jechuu qaba',
        blocks: [
          ul(
            'Maqaa fi teessoo hojjechiisaa.',
            'Maqaa, umurii fi teessoo hojjetaa.',
            'Gosa hojii, fi iddoo itti hojjetamu.',
            'Mindaa, akkamitti shallagamu, akkaataa fi gidduu kaffaltii.',
            'Yeroo waliigaltee, fi guyyaa jalqabu.',
          ),
          p('Yeroo dhiisuun hojii yeroo hin godhu. Waliigaltee yeroo hin murtaa’in godha, beeksisa fi kaffaltii gaggeessaa isaa wajjin.'),
        ],
      },
      {
        id: 'probation',
        title: 'Yeroo yaalii',
        blocks: [
          p(
            'Gamoonni yeroo yaalii yoo waliigalan, waliigalteen barreeffamaan ta’uu qaba, yerichis guyyaa hojii jalqabaa irraa lakkaa’ee guyyaa hojii 60 caalaa hin danda’u. Barreeffamaan homaa yoo hin jiraanne yeroo yaalii hin jiru. Hojjetaan yaalii irra jiru beeksisa malee waliigaltee addaan kutuu danda’a.',
          ),
        ],
      },
      {
        id: 'notice',
        title: 'Beeksisa',
        blocks: [
          table(
            ['Yeroo tajaajilaa', 'Beeksisa hojjechiisaan kennu'],
            ['Yaalii xumuree, hanga waggaa 1', 'Ji’a 1'],
            ['Waggaa 1 ol, hanga waggaa 9', 'Ji’a 2'],
            ['Waggaa 9 ol', 'Ji’a 3'],
          ),
          p(
            'Hojjetaan yaalii xumure guyyaa 30 beeksisuun gad dhiisa. Sadarkaan ji’a tokkoo fi lamaa barreeffama labsii keessa jira; sadarkaan dhumaa garuu madda lammaffaa irraa dhufe, kanaafuu irratti hirkachuu dura Gaazexaa Nagaarit irraa mirkaneeffadhu.',
          ),
        ],
      },
      {
        id: 'leave',
        title: 'Boqonnaa waliigalteen mulquu hin dandeenye',
        blocks: [
          ul(
            'Boqonnaa waggaa: waggaa tajaajilaa jalqabaaf guyyaa hojii 16, waggaa lamaan dabalatu hundaaf guyyaa hojii tokko dabalataa.',
            'Boqonnaa da’umsaa: da’umsa dura guyyaa 30 walitti aanu, booda guyyaa 90 walitti aanu, kaffaltiidhaan — walumaagala guyyaa 120.',
            'Boqonnaa torbanii: yoo xiqqaate sa’aatii 24 walitti aanu.',
          ),
          p('Sa’aatiin hojii idilee guyyaatti 8, torbanitti 48 dha.'),
        ],
      },
      {
        id: 'wage',
        title: 'Mindaa, fi mindaan xiqqaan hin jiru',
        blocks: [
          p(
            'Itoophiyaa keessatti damee dhuunfaaf mindaan xiqqaan biyyoolessaa hin jiru. Labsiin Lak. 1156/2019 boordii mindaa gamagamaa — mootummaa, hojjechiiftota fi gamtaa hojjettootaa — akka murteessuu fi haaromsu kaa’a, boordiin kun garuu dambii Mana Maree Ministeerotaa kan hin bahin eeggata. Sadarkaan damee mootummaa adda murtaa’a, hojjechiiftota dhuunfaas hin dirqisiisu.',
          ),
        ],
      },
    ],
    watch: [
      p('Labsii Hojjetaa Lak. 377/2003 caqasuu. Lak. 1156/2019n haqameera, kanaafuu waliigalteen isa caqasu seera amma hin hojjetu caqasa. [[app]] sanadoota kanaaf qora.'),
      p('Lakkoofsa tokko mindaa xiqqaa Itoophiyaa jechuun caqasuu. Damee dhuunfaaf hin jiru, boordiin murteessus hin hundeeffamne.'),
      p('Yeroo yaalii ji’a sadii ykn jaha. Daangaan guyyaa hojii 60 dha, yeroo yaaliis waliigalteen barreeffamaan yoo kaa’e qofa jira.'),
      p('Boqonnaa da’umsaa guyyaa 90. Da’umsa dura guyyaa 30, booda guyyaa 90 dha, walumaagala guyyaa 120.'),
    ],
    faqs: [
      {
        q: 'Itoophiyaa keessatti yeroon yaalii hammam ta’uu danda’a?',
        a: 'Guyyaa hojii 60, guyyaa hojii jalqabaa irraa lakkaa’ee, fi gamoonni yeroo yaalii barreeffamaan yoo kaa’an qofa. Ofumaan yeroo yaalii hin jiru, guyyaa hojii 60 caalaas hin dheerachuu danda’u.',
      },
      {
        q: 'Itoophiyaa keessatti hojjechiisaan beeksisa hammam kennuu qaba?',
        a: 'Hojjetaa yaalii xumuree tajaajila hanga waggaa tokkoo qabuuf ji’a tokko, tajaajila waggaa tokkoo ol hanga waggaa sagaliif ji’a lama. Hojjetaan yaalii booda gad dhiisu guyyaa 30 beeksisa.',
      },
      {
        q: 'Itoophiyaa keessatti mindaan xiqqaan jiraa?',
        a: 'Damee dhuunfaaf hin jiru. Labsiin Lak. 1156/2019 boordii mindaa murteessu kaa’a, dambiin boordiin barbaadu garuu hin bahin, kanaafuu mindaan xiqqaan damee dhuunfaa irratti hojjetu hin jiru. Sadarkaan damee mootummaa adda murtaa’a.',
      },
    ],
    sources:
      'Labsii Hojjetaa Lak. 1156/2019 (1156/2011 A.L.I.), kan Labsii Hojjetaa Lak. 377/2003 haqe. Boqonnaan waggaa fi da’umsaa Keewwata 77 fi 88 irraa ti; 88 Sirreeffama Lak. 15/2020n akka foyya’e. Boordiin mindaa Keewwata 55(2) dha.',
  },

  'power-of-attorney': {
    title: 'Itoophiyaa keessatti bakka bu’ummaa maal hojjechiisa',
    pageTitle: 'Bakka bu’ummaa Itoophiyaa: maal fudhatama kenna — {app}',
    description:
      'Bakka bu’ummaan Itoophiyaaf qophaa’e baankii, waajjira lafaa ykn mana murtii dura mirkaneeffamee galmaa’uu qaba; qabeenya gurguruunis aangoo addaa gocha maqaan ibsu barbaada.',
    answer:
      'Bakka bu’ummaan Itoophiyaa keessatti erga mirkaneeffamee galmaa’ee hojjeta — Tajaajila Mirkaneessaa fi Galmeessaa Sanadaa biratti, ykn biyya alaa irraa yoo ta’e biyya itti mallatteeffame keessatti erga seera qabeessa taasifamee booda Imbaasii ykn Konsilaa Itoophiyaa biratti. Waraqaan maxxanfamee mallatteeffame kan hin mirkaneeffamne baankii, waajjira lafaa fi mana murtii biratti hin fudhatamu. Aangoon gurguruu, qabsiisuu, kennuu ykn falmuu addatti ibsamuu qaba: bakka bu’ummaan waliigalaa dhimma abbaa bulchuu dha, qabeenya isaa dabarsuu miti. Bakka bu’ummaan guyyaa ibsu irratti, abbaan yeroo haqu, fi abbaan yeroo du’u xumurama.',
    sections: [
      {
        id: 'authenticate',
        title: 'Mirkaneessuun sirna duwwaa miti',
        blocks: [
          p(
            'Bakka bu’ummaa fi haquun isaa sanadoota Labsiin Lak. 922/2015 mirkaneeffamanii galmaa’uu qabu jedhu keessaa isaanii. Abbaan waraqaa eenyummaa qabatee dhuunfaan dhufa, bakka bu’aanis sanada keessatti adda baafama.',
          ),
          p(
            'Itoophiyaa alaa sanadni biyya itti mallatteeffame keessatti seera qabeessa taasifamee ergasii Imbaasii ykn Konsilaa Itoophiyaan mirkaneeffama. Ebla 2026 irraa eegalee imbaasiiwwan tajaajiloota kana dhuunfaan simachuu irraa sirna dijitaalaa Ministeera Dhimma Alaatti ceesisaniiru, kanaafuu achi deemuu dura adeemsa ammaa imbaasii irraa mirkaneeffadhu.',
          ),
        ],
      },
      {
        id: 'special',
        title: 'Waliigalaa fi addaa sanada tokko miti',
        blocks: [
          p(
            'Bakka bu’ummaan waliigalaa bakka bu’aan akka bulchu hayyama: kiraa sassaabuu, kaffaltii kaffaluu, bulchiinsa idilee raawwachuu. Lafa ykn mana gurguruu, qabsiisuu, kennuu, herrega irraa baasuu ykn dhimma mana murtii irratti dhiyaachuun aangoo gocha maqaan ibsu barbaada — yeroo baay’ees qabeenya, herrega ykn dhimma sana illee.',
          ),
          p('Waajjirri bakka bu’ummaa waliigalaatiin gurgurtaa galmeessuu gaafatame hin fudhatu. Gocha, waan ilaallatu fi yeroo ibsuun sanada foddaa irratti hojjechiisa.'),
        ],
      },
      {
        id: 'ends',
        title: 'Yoom xumurama',
        blocks: [
          ul(
            'Guyyaan kennu yoo ga’e, yoo guyyaa kenne. Bakka bu’ummaan guyyaa xumuraa hin qabne gaaffii waama, kanaafuu guyyaa ibsi.',
            'Abbaan yeroo haqu. Haquun isaas akkuma bakka bu’ummaan mirkaneeffame mirkaneeffamee galmaa’a, waajjironni isa jalqabaa irratti hirkatan akka arganiif.',
            'Abbaan yeroo du’u. Bakka bu’ummaan dhaamsa miti: yeroo du’aa irraa kaasee bakka bu’aan aangoo hin qabu, qabeenyis dhaalaan darba.',
          ),
        ],
      },
    ],
    watch: [
      p('Maxxansa mallatteeffame akka bakka bu’ummaa lakkaa’uu. Mirkaneessaa fi galmee malee baankii, waajjira lafaa ykn mana murtii biratti fudhatama hin qabu.'),
      p('Bakka bu’ummaan waliigalaa qabeenya gurguruu danda’a jedhanii yaaduu. Qabeenya dabarsuun aangoo addaa gocha ibsu barbaada.'),
      p('Abbaan erga du’ee bakka bu’ummaatti fayyadamuu. Maal illee yoo jedhe, yeroo du’aa irraa kaasee faayidaa hin qabu.'),
      p('Aangoo gad dhiisanii barreessuu. “Dhimma koo Itoophiyaa keessa jiru hunda akka bulchu” jechuun sanada deebisiisa; gocha, qabeenya fi yeroon garuu fudhachiisa.'),
    ],
    faqs: [
      {
        q: 'Bakka bu’ummaan Itoophiyaaf qophaa’e mirkaneeffamuu qabaa?',
        a: 'Eeyyee. Labsiin Lak. 922/2015 bakka bu’ummaa fi haquu isaa sanadoota mirkaneeffamanii galmaa’uu qabu keessatti kaa’a, baankiiwwan, waajjiroonni lafaa fi manneen murtiis galmee ilaalu. Sanadni hin mirkaneeffamne hin fudhatamu.',
      },
      {
        q: 'Bakka bu’ummaa waliigalaatiin mana koo Itoophiyaa keessatti gurguruun danda’amaa?',
        a: 'Hin danda’amu. Bakka bu’ummaan waliigalaa dhimma keessan bulchuu dha. Gurguruu, qabsiisuu ykn kennuun aangoo addaa gocha ibsu, yeroo baay’ees qabeenya mataa isaa adda baasu barbaada.',
      },
      {
        q: 'Abbaan erga du’ee bakka bu’ummaan hojjetaa?',
        a: 'Hin hojjetu. Du’aan xumurama. Qabeenyi nama du’e dhaalaan darba, kunis ragaa dhaaltummaa mana murtii irraa barbaada — bakka bu’ummaa miti.',
      },
    ],
    sources:
      'Bakka bu’ummaan Seera Haqaa Hawaasaa (Labsii Lak. 165/1960)n bulfama. Mirkaneessaa fi galmee bakka bu’ummaa fi haquu isaa: Labsii Lak. 922/2015. Adeemsi imbaasii Ebla 2026 jijjiirameera; sadarkaa ammaa imbaasii irraa mirkaneeffadhu.',
  },

  inheritance: {
    title: 'Itoophiyaa keessatti dhaaltuun waa gaafachuu dura maal ta’uu qaba',
    pageTitle: 'Dhaala Itoophiyaa: ragaa dhaaltummaa — {app}',
    description:
      'Itoophiyaa keessatti baankiiwwan fi waajjiroonni lafaa kan hojjetan ragaa dhaaltummaa mana murtii irraa argamuun; waraqaa ragaa du’aatiin miti. Ragaan kun maali, qabeenyi waliinii hiriyaa jiraatu dhaala irraa akkamitti adda baha, dhaamsi gosa kami fudhatama qaba.',
    answer:
      'Itoophiyaa keessatti baankiin, waajjirri lafaa ykn galmeen konkolaataa qabeenya nama du’e waraqaa ragaa du’aa qofaan hin dabarsan. Dhaaltuun mana murtii sadarkaa jalqabaatti ragaa dhaaltummaa gaafata; kunis dhaaltonni eenyu fa’a ta’anii fi tokkoon tokkoon isaanii qooda argatan ibsa (Seera Haqaa Hawaasaa, Keewwata 996–998); waajjironnis kan irratti hojjetan ragaa kana. Dhaalli mataan isaa Seera Haqaa Hawaasaa bara 1960 keessa jira — Seera Maatii Fooyya’e keessa miti; inni gaa’ela fi qabeenya waliinii kan hiriyaan jiraatu walakkaa isaa duraan qabu bulcha.',
    sections: [
      {
        id: 'certificate',
        title: 'Ragaa dhaaltummaa',
        blocks: [
          p(
            'Dhaaltuun mana murtiif iyyata, manni murtiis ragaa du’aa fi firummaa gaafachuu, eenyu biraa dhaaltuu ta’uu danda’a jedhee gaafachuu, wabii illee gaafachuu danda’a. Erga kennamee hin haqamne, ragaan sun nama qabate dhaaltummaa fi qooda argatu mirkaneessa.',
          ),
          p('Hanga kennamutti herregni cufamee, ragaan qabeenyaas maqaa nama du’e irratti turu. Kun sadarkaa maatiin itti ajaa’ibsiifatu, gaddis foddaa baankii irratti kan dhaabbatuuf sababa.'),
        ],
      },
      {
        id: 'spouse',
        title: 'Hiriyaa jiraatu: gaaffii lama, tokko miti',
        blocks: [
          p('Wanti hiriyaan jiraatu argatu gaaffii lama adda addaa ti, yeroo baay’ee garuu akka tokkootti deebi’u.'),
          ul(
            'Qabeenya waliinii. Wanti gaa’ela keessa argame Seera Maatii Fooyya’e (Labsii Lak. 213/2000)n qabeenya waliinii ti. Walakkaan hiriyaa duraan kan isaa ti: hin dhaalamu, qabeenya dhaalaas keessaa miti.',
            'Qabeenya dhaalaa. Wanti hafe — walakkaan qabeenya waliinii nama du’e fi qabeenyi dhuunfaa isaa — Seera Haqaa Hawaasaatiin dhaalaan darba.',
          ),
          p(
            'Lakkoofsonni qooda hiriyaa qabeenya dhaalaa irraa jedhamanii interneetii irra naanna’an, akka harka sadaffaa ykn walakkaa, madda [[app]] ilaale keessatti Seera Haqaa Hawaasaa wajjin walqabsiisuun hin danda’amne, kanaafuu fuulli kun isaan hin irra deebi’u. Qoodni sun murtii gochuuf jirtan irratti yoo murteessu, kun gaaffii abukaatootiif dhiyaatu, sakatta’aa interneetiif miti.',
          ),
        ],
      },
      {
        id: 'will',
        title: 'Dhaamsi yoo jiraate',
        blocks: [
          p(
            'Dhaamsi gosoota Seerri Haqaa Hawaasaa hayyamu keessaa tokko qabaachuu qaba. Dhaamsi harkaan barreeffame (holograafii) guutumaan guutuutti harka dhaamsituutiin barreeffamee dhaamsa ta’uu isaa ibsuu qaba. Dhaamsi ifaa bifa seerri kaa’een, dhuga baatota duratti godhama. Waraqaan barreeffamee maxxanfamee ergasii mallatteeffame lamaanuu miti, dhaamsi kan diigamuuf yeroo baay’ee kunuma.',
          ),
          p('Dhaamsi afaaniin kennamu haala dhiphoo keessa fi dhimma murtaa’eef qofa hayyamama.'),
        ],
      },
      {
        id: 'debts',
        title: 'Liqiinis waliin dhufa',
        blocks: [p('Liqiin qabeenya dhaalaa dhaaltonni waa fudhachuu dura qabeenya irraa kaffalama. Dhaala fudhachuun qabeenya fudhachuu qofa miti.')],
      },
    ],
    watch: [
      p(
        'Hiriyaan jiraatu “walakkaa dhaala” jechuu. Walakkaan qabeenya waliinii Seera Maatii Fooyya’een duraan kan hiriyaa ti. Kun dhaala miti, wanta hiriyaan qabeenya dhaalaa irraa argatu irraas gaaffii adda ti.',
      ),
      p('Gaaffii dhaalaa Seera Maatii Fooyya’e keessaa deebisuu. Inni gaa’ela fi qabeenya waliinii bulcha; tartiibni dhaaltotaa fi ragaan dhaaltummaa Seera Haqaa Hawaasaa bara 1960 keessa jiru.'),
      p('Waraqaa barreeffamee mallatteeffamee dhuga baatonni mirkaneessan akka dhaamsa holograafii lakkaa’uu. Dhaamsi holograafii guutumaan guutuutti harka dhaamsituu barreeffama ta’uu qaba; kan biraa ulaagaa dhaamsa ifaa guutuu qaba.'),
      p('Baankiin waraqaa ragaa du’aatiin akka hojjetu eeguu. Waajjironni kan irratti hojjetan ragaa dhaaltummaa mana murtii irraa argamu.'),
    ],
    faqs: [
      {
        q: 'Itoophiyaa keessatti dhaala gaafachuuf maal barbaachisa?',
        a: 'Ragaa dhaaltummaa mana murtii sadarkaa jalqabaa irraa. Dhaaltotaa fi qooda tokkoon tokkoon isaanii argatan ibsa, baankiiwwan, waajjiroonni lafaa fi galmeen konkolaataas isaan hojjetu. Waraqaan ragaa du’aa qofti hin ga’u.',
      },
      {
        q: 'Itoophiyaa keessatti eenyu dhaalu kan murteessu Seera Maatii Fooyya’ee?',
        a: 'Miti. Seerri Maatii Fooyya’e (Labsii Lak. 213/2000) gaa’ela fi qabeenya waliinii hiriyoota bulcha. Dhaalli — dhaaltonni eenyu fa’a ta’anii fi ragaan dhaaltummaa — Seera Haqaa Hawaasaa bara 1960 Keewwata 996 irraa eegalee jira.',
      },
      {
        q: 'Itoophiyaa keessatti dhaamsi maxxanfame fudhatama qabaa?',
        a: 'Akka dhaamsa holograafii miti; inni guutumaan guutuutti harka dhaamsituutiin barreeffamee dhaamsa ta’uu isaa ibsuu qaba. Dhaamsi maxxanfame kanaa mannaa ulaagaa dhaamsa ifaa Seera Haqaa Hawaasaa guutuu qaba, kunis bifa fi dhuga baatota dabalata.',
      },
    ],
    sources:
      'Seera Haqaa Hawaasaa (Labsii Lak. 165/1960): Keewwata 996–998 ragaa dhaaltummaa irratti, fi Kitaaba dhaalaa. Seera Maatii Fooyya’e (Labsii Lak. 213/2000) gaa’ela fi qabeenya waliinii irratti.',
  },
}
