// Written by music/levels.py from the finished tracks. Change the scores in music/ and run it again.

import type { PlayerKind } from './roster.ts';

export interface Score {
  title: string;
  bpm: number;
  len: number;
  sections: readonly (readonly [name: string, t: number, end: number])[];
  lyrics: readonly (readonly [t: number, end: number, text: string])[];
  level: Record<PlayerKind, string>;
}

export const SCORES: Record<'ballroom' | 'festival', Score> = {
  ballroom: {
    title: "Nobody Carried Me", bpm: 74, len: 124.84,
    sections: [
      ["Intro", 0.0, 6.49],
      ["Verse", 6.49, 19.46],
      ["Verse", 19.46, 32.43],
      ["Chorus", 32.43, 45.41],
      ["Verse", 45.41, 58.38],
      ["Chorus", 58.38, 71.35],
      ["Solo", 71.35, 84.32],
      ["Break", 84.32, 90.81],
      ["Chorus", 90.81, 116.76],
      ["End", 116.76, 123.24],
    ],
    lyrics: [
      [6.89, 12.61, "I walked alone through every town"],
      [13.38, 18.7, "My bags came up the stairs alone"],
      [19.86, 25.18, "Somebody put my teacup down"],
      [26.35, 31.87, "And I was there all on my own"],
      [32.43, 38.36, "Nobody carried me"],
      [38.92, 44.44, "Nobody held my hand"],
      [45.81, 51.53, "My shoes were tied when I awoke"],
      [52.3, 57.82, "The sandwich made itself again"],
      [58.38, 64.3, "Nobody carried me"],
      [64.86, 70.39, "Nobody held my hand"],
      [84.32, 89.03, "There is a shape behind the drums"],
      [89.19, 90.86, "It waved"],
      [90.81, 96.74, "Nobody carried me"],
      [97.3, 102.82, "Nobody held my hand"],
      [103.78, 109.71, "Nobody carried me"],
      [110.27, 115.79, "Who put me here?"],
    ],
    level: {
      drums: '00000000000000000000000000000000000000000000000000000000000000000000000fbbkkoz5107101dc621k2108101fa721j2107101j5611j212710ej8kktw865f556m5g55o65cc536m5f56n66db437m5g45p6ckci6prulgll2164101j2711k1163101i2711k1174101i1611l3dj8j4uuukjhn76e8537m4g54o55f8546m5h66p46g7656m5g54o5di9jhnvrikgl23b4333j2d32m33c4333k2e43m34c4333j2d43m33c4333i2d431110000000000b96j4klntulggo77g6555mad65o44g6554mbd54o44g5565mcb65p56h6554mda43o65g4764md953p44g4466me964o55g5565me943pd7lgbloxshgfo43211lpqutpum5322111100000000000',
      bass: 'sha87753tpngbqfca9874ntrqmticb9873rnngfvkecba84rwrpnrhda8773ssrnpzwsupkfavukgrolda876gnpf9mrjecb989uusmqohda877hourmpqjeca98fnusmvxvwvtoiitujfqojeca98jpvtovmkc9876jlmhctkhca987lkvrmvngb8765mmwrlxwvvvsohlsrgbuolgeba8miod8vmjfc986nnyslywvvvsngortjdulfca986mmxsmwlic9875niqkdumhda976plwrkvjfca876olxrlxvstsmheqqsjdukeba875ohnfbumgdba97kgxqj30000000000000000000000000vmhdb985liyrlxlda8664pjxphwoieba95wvwohwkeba875qnkb7wmfcba95rsurizkda7663qqspizpjeca95wwupixjeb9874srspgxohdba876654443333222220000000000',
      guitar: '0000000000000000000000000000000000000000000000000000000000000000000000000000047a9ecdhfgdcbab98cbad9caaaabcacbbeceb899aa9ccdfbdcaaenga664nke95ninica76pke85spuoifa6zungamijgfdb7tpg97sf999ccaecdb8a9998997da9a8988baddcjgeeacb99abdcfbab8ajkda763nhda9qnmgd863nhb8bonlfc975rmhdgzttmfbbarnhdejb00000000000000000000000000000000000000000000000000000000000000000000000000000qnfb86isie8hqkjige9htnhdintnha87enjf9lslfd966fnfc9mouokca7gmea6nonlhca8jpid9lmlhd976kqgbamonjfca8jroidlmnifb54443443332211111000000000000',
      piano: 'pmjiekmhihilinhemffkgmfehinkghgjmgiihlhniemffkelfehgkljmjlkemkknihlhomjojpmijlmmhhhimhhjgmjmhcmgelflgeihjmimkkkfkljnilhcngelgkfdioqrispnsnnsnrpomhrplskjqmpqlnjoqkpmirknqprlqtpupmtnqd000000000000000000000000000000000000000000000000000qopooslroltonqmonmqkslhrmmrkmnkqlplgsnitnsrmupsrjuplihljilighgljjigljimhllimgimgmgbjikiekhijffhgfejjefdgiikljmjlnjohjnigkgghikfgfgsmlpjronnfsnjvrqslwsprhxtnunloispkojtniqjmpionnokomjsnlqjrqmmjrpiwqmslvtosostluokpjspjomrogwrlsmstnqpsrjzmje86543322211111111111000000000',
      vocals: '000000000000000000000000000eijhmimghhjljmmikhggffh000oilsekiilmghhjhghghgi20000hkijkkjnhjjofjiijhigf10000jiikihggkkkkklikijhigh00kijnljkrlmlkmzqpqqqqssqk10pllkkjmoomlnnomnmmlnmj000008pohjkiighf1jlijjjggggm6002hkjmnkiillkjijniijiihb00qkmhmknoknikjwrqurrtruse00mjmklknnntlnmonmnlnmnf00000000000000000000000000000000000000000000000000000000kjmkikhgjmimljiigk2bkjjigdullkjjtjmmjknupqrppuqqp50bqkkjjjnmpoknmmnlmnmnn8000eqkmmkkqlmohjnvrqsqruoro20gnlfljkpjjnpnkonmnmmmob0000000000000000000000000000000000000',
      other: 'optqrqmuuvsujrstuuskrtuuuj000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000007utupttpvul100000000000000btuspttpvuk00ampsqqsssj000bmqsqrvrti000dututuuvtg000crqtuuuuui0000000000000000fuvptrsrvuf000000000000000guuptrrtvumqrsqpqtvxvwunvwqpsqnrurrqqtuquttvvwvurquurwuststtvu700000000000000000000000000000000000000000mvzpusquus2000000000000000ovypusqvur2000000000000000ovyqvrqvuq1000000000000000pwyquspvuqsttsuvuttwutttoprj000000000000000',
    },
  },
  festival: {
    title: "I Am the Weather", bpm: 168, len: 113.03,
    sections: [
      ["Intro", 0.0, 11.43],
      ["Verse", 11.43, 22.86],
      ["Build", 22.86, 28.57],
      ["Chorus", 28.57, 40.0],
      ["Verse", 40.0, 51.43],
      ["Build", 51.43, 57.14],
      ["Chorus", 57.14, 68.57],
      ["Solo", 68.57, 80.0],
      ["Break", 80.0, 85.71],
      ["Chorus", 85.71, 108.57],
      ["End", 108.57, 111.43],
    ],
    lyrics: [
      [11.61, 13.82, "I told the clouds to gather round"],
      [14.46, 16.5, "I told the wind to blow"],
      [17.32, 19.45, "I put the water in the ground"],
      [20.18, 22.21, "I made the turnips grow"],
      [22.86, 25.7, "If your socks are wet, you\u2019re welcome"],
      [25.71, 28.55, "The thunder works for me"],
      [28.57, 31.14, "I am the weather"],
      [31.43, 34.0, "I am the weather"],
      [34.29, 37.12, "Nobody else could do it better"],
      [37.14, 39.89, "I am the weather"],
      [40.18, 42.39, "I shook the sun, I dimmed the moon"],
      [43.04, 45.07, "I switched the lightning on"],
      [45.89, 48.02, "There\u2019s something crawling through the mud"],
      [48.75, 50.96, "Look again, it\u2019s gone"],
      [51.43, 54.27, "If your socks are wet, you\u2019re welcome"],
      [54.29, 57.12, "The thunder works for me"],
      [57.14, 59.71, "I am the weather"],
      [60.0, 62.57, "I am the weather"],
      [62.86, 65.7, "Nobody else could do it better"],
      [65.71, 68.46, "I am the weather"],
      [80.0, 81.05, "Who made it rain? I did!"],
      [81.43, 82.48, "Who made it pour? I did!"],
      [82.86, 83.91, "Who brought a coat? Not me!"],
      [84.29, 85.79, "Me! Me!"],
      [85.71, 88.29, "I am the weather"],
      [88.57, 91.14, "I am the weather"],
      [91.43, 94.27, "Nobody else could do it better"],
      [94.29, 97.04, "I am the weather"],
      [97.14, 99.71, "I am the weather"],
      [100.0, 102.57, "I am the weather"],
      [102.86, 105.7, "Nobody else could do it better"],
      [105.71, 108.46, "I am the weather"],
    ],
    level: {
      drums: 'mcvnan3ommbmammn4mbmvbk6bumam3pmo5nbmub3mbumbm2pmmelbnmp5memvdm4dvmdm2qmp7mcmvd3mcvmdm3pmnrsl4kk2ml2lll8mncnlgrtujldnue8mdunem5qlmemcnmp7memudm6fvmem6plo8nlnzpjjeumdl2plmdmcmlp5mdmudm5cvmdm4pmo6ndmvd3ndvnnu8ll2lml5ll3mmbnmofnsrqn6plo8mdmve5mdunen5plncmdnmp6memvem6evmemctsvkkemvd4mevnem4qmnencomp6menwem5dvnem3qlq7ojoytik7o47o36o27o64o72o71o7m8eumdm6qmp8mdnue6meumdl7plncmdnmp7menudl6evnel6pno9mdnue5meulfm5pmmelcnkp7mdntem6evmenbssvkk5illplrs9432111100',
      bass: 'vvtquvpxwpxtpprsnuynvvstuwtutozvsvrsnsumyuqupupuwpxstwruqrtnttqvstssupxvtrvuuvupusrqpxqutuvtpqrpnvynxtsprvnotkvuoptrotslyustvutxwpwurpqsnsslsvqtuvrsvozvrurtpsqmvwtruwrwxqwtqqrtjuwnywrswsqwurwvusstpsnnwurutsnsuprtvpuxpusotntprvooumtqppsyouuovwutswmttkrsmprwmuvmywpqvsrvtnutposuswurussokvnuqntuvptxqvvtquvoqunoslssrquxouxptpurpwqssrtqqoornvupwuqrsrlwssutworvtsupvrtokuotplvuurvyqvwtuvuotuortnttsosxotxosytttyntsmprrpqsnwvnxustxvstvovspprkeba98766300000000',
      guitar: 'jdfghggeicjhdgeghhcjdhcifjeljggjdlidjdhepajdiehemckkdgdihigicmdjbkcjggfhcgffiegemfgekihbg9kgjeca6lkeb89jd975dhb777jijhhkkilmkljfkgikihljnhgjilnlgkijihejejjfjkjkjdfhfggdjdilbefihjciehchaiffhffhdjhfkdjhjahehgojeb8fjea88omgc89ke875dnikfkkkghkolhkgoqtnphpomgihjklkkllnglhllkimfnppuxtuzpssuoyxvrozxyvmhvxutsuyxupuvyzutvywmda810000000000000000000klgkdifklmhkhojhhigipioijjlhmfmjijqmplimliknfpirmihiismkijlnienmihnkriolhihgnlimplmlfkhmmpjpkmjhb8654433200000000',
      piano: '000000000000upjupmrsonuplvroqspmuqjuqnqrnotpkvrnstpouqkvrmrsnotpkvrnrspouqlwrmssojqnhrrnrtpuklpmhxpkxrmlpniqpirqlosttvtqwruruspturutstrtrttsutrvrvtvuqutqturrrupmouqkvrortpntpkuqnrtpnuqkvrortpnuqlroknpnouqjzioohpunrvonqnhqnmoqnkroswvpvuqsttrvrtqsvpsrnvsstutrvttutursursuowpspprrsqpunpprqrpspsrrsqpsrpqsptrmrnsporqqqqpsoqps4o8mmmcm5orhoimmtandllwrvpvtsvtstsstsrpupvqtrttvpvstussvtrrurtspvnuspvuovusuusttsvsruqttpxsssttrvsttttrrvstvowptqwohgd97554300000000',
      vocals: '0000000000000000000000000000000000000000000000kruppmmp900bppntllk6000lpnmtoni100fprotonm200ouuonnsooqohqqnjpoknlmdosstuooonj1fsuuqrnpop6gynsxsrspopjjsrvspppnpk1erqprrpnn100nqroonmg000jttqqqpp200nkspnvkmm20etpprntnsnqapoqiorjmlmgjssttpooon23rturqnoopg0vqpyrtrpnomestussknloo3000000000000000000000000000000000000000000000lpqpnrxrspoqyotprotdpmmhssrrqnpopa0psutuompol1wroswqtukpoapswsunonoobktrvtpooon32rtxsqonqph0wsqzpqqqmoldrrsrulomno30000000000000000000',
      other: '0000000000000000000000bpppengqppdkporoiesqqmo300000hppmeh00000cropin100000jpqjhf00000grmqfnkqsussotxxunpxuyvnsxyzv200000tqqno300000kqrnei00000csoqko100000lrrlienqofmdpnpammnnrfhppqmmdnppdmfpoockipqjgfroplnerstsvlswxxqmvwvxnpxyyxh00000qprpjf00000eqpqbm100000rprnn800000iroqdk10000000000000000000000nrsimcrppgnlposelpprpke0000000000000000000000000000mqorfn100000qrpgm200000nqqrfj00000bqppfm200000qprpke00000erpqcn100000qprnn900000irppclntwxxxxxywq10000000',
    },
  },
};

export const CELLAR_LEVEL: Record<PlayerKind, string> = {
  drums: 'ndon3o3n2hu7n6m2fnnhfm4eonmntndpn3n4o2fmnm7m3eomifn7enmei2o2qo4n4o2fmnl9m3foojfamdongssnklsmlklllllltmmlmllllouonooqmnd4wd8nnc4nndlpc7mnc4nmcnnipvnd5no9nob5mod4uf8nmc4nnkrvrip6fmnkcn4eooif2ocon3n4o2enmn7m3enmifm9donhg3o4qo4n5o3ennrqumlllklksnlklmllklsmmmlooooptpod5noc4np9noc5mmdbuc8mnc4oooxpc7nnd4nnbmob5nnd4npanoiivznjvc6nod3onbmpb5mnb3oobnob5opouoo9nob4noc3wd6nod4nocnqijpzrjn1no3o3o2o1ol9o3o2p1o4qpiqvtjlmdkpb7nnc5nndloc6nnc4npaooitrnc4vb7nnc4nockob7nnc5oonpruipbjmmpnp73221111000000',
  bass: 'wtrvppouottsppvmpnsmqtuvrsspuuqqsqrntqqstrptpqntopsuwqotrvsqquqspumsoumsussrtqortrrunopzrwvvwwutrsrtutzwtvtvtwwwuvwttnsqttnrmtnuntzrtqwqutxqypvsqsnuqstrsqslsotszvuvrwrsotorwptpoowptsrpptqoptkttppousunqvrumrouoquusptnopupsqqrpvnmpvqtuwzvtvtwutttsstrxuxxzxvxwxsvyxqrouptlspssqttumvstvuxqypwrtqrspvnsntltprvsyqyoxtwrptotltnwrtwoutypsrwwtsptqrotprtotltttttwoutxqyovsssospsnsppspsosov7cr000sd0s700so0wi008u0nk000unsustorotoupuxrsrumvsuqtqutpsnuqtsqtpvkskuxvsrtrwqtovqqtotjeb987655443200000000',
  guitar: 'kijqioljjfsrkmgjglulhdkheligelhkqmoljienpjlhlgeqpreniejiiejghosmmgjhmpkphklknkkhnhhpnkgefcfegfecdbabbeheefghcefiihgdlohmhnqklejhmnimfgnllijganilhjidrmpphidhilnjiddkhkhkidnhlomhhnokkjhiinjijmjfoljikociqhlfljhqlihliiliokmiisnmojjijliofeffddgfdddeedccfdggjjhhffeefirhhkmrlkdcmiojkheihmjhjcgfljeqkjpmqolgcokmkiidlikmhjejklngtqosqqptrpqlpptuvoopnlwoonnmjwyusrssyvtrtrpuzwquuqjyqh85421100000000000000000000000cke9opjsnsnlkdkhmmkifhhimikielgllmkfpkponofiijphkffjiollkckipnlqgdca9665433100000000',
  piano: '00000000000000lmhc975gsnjfca70wkonlrgtcv8vmnkhocq7qenjkmgpcveslnpisev7vjpljngpcsbogllgnkekfkijigjflenillkpkqiokpmonnxvryttytsutuqvtxuwxsxvwrxwvtxxsrwtszstsvtquqwuuvwvvurtuwtrirgtavdtlnpisdu8qdnjimeparaqfnpiseu7vkoolrgtbsdpjlmhncp7qepghhjglfkfjiikhminkpmnmmnlpkrqztvtrysuruutsrxvvwwxvuvtuutwwzsvvrxvuruvvttuttutpyuususrurwsrussqrqqstrstsmsqlxproornrnvpstqsrrqqsqpttqnsonvnspppmro800lsmi5000woja000pnke000knidzpsyvvyssstvqwvwuxwsxwvsywttwxvsxuswstttsqutxwwvrvqupvvtttzqnke98765433300000000',
  vocals: '000000000000000000000000000000vqmprsplnpi000gsmrpvulnlo1000rpprtqmoln3000gsonmsrnnmn900srotmllzrrrqg0guqprqoqppqook1ntttypusttk000cvqsnssrsqq5000ztpxum1ssrwtw22wtusvtstrusn100inmsnvpmpmp3000stslllpmlln000lurqyspntlo6000rtoqslolkkl00gsqpqmpvrtqtp21qtssppmtoqmpm6dttsoyssvsr4000ntruvrtsrpm000qvpuuscawsrrrj0mtuoxnutrqqr600000000000000000000000000000000000000000000000000000000000fvsnlroksusmqqoqtrqlpposslorqmsuuvtrrvsrj000ctsuqttrrqv6000xtruum0uqoxrw1busvoutstttrrokoursrssqurss5000000000',
  other: '00000000000000ltuvpuwqxyyrvws200000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ouuuvt200000000uswuyi00000000lvtvvu200000000trvuyoorsqqujnrtrrsnqsuvuutlrtuvuvjorsqqtknqtqrsopuwuwwukqtvvuvg0000000000000000000000000000000000000btuvvxf00000000ptvuvt200000007tsvuyi00000000nuuvwt20000000000000000000000000000oqtsstsjqtttutlwvvvwwnttvwvvs10000000000000000000000000000000000000qtvuwr10000000bttvvxf00000000otuuvt100000000uswuyswwyvyzzwxyxwo10000000',
};
