import type { LotEntry, LotLibraryData } from '../types/jiaobei';

// 唯一底本：北港朝天宫签诗索引 https://www.matsu.org.tw/?act=jieqianyuandi&cmd=list
// 仅整理收录每支签的签号、干支与四句传统原文分行，不复制现代解说，不混用其他版本。
export const BUILTIN_JIAZI_SOURCE_LABEL = '北港朝天宫签诗索引';
export const BUILTIN_JIAZI_SOURCE_URL =
  'https://www.matsu.org.tw/?act=jieqianyuandi&cmd=list';

export const BUILTIN_JIAZI_ITEMS: readonly LotEntry[] = [
  {
    number: '1',
    ganzhi: '甲子',
    text: '日出便見風雲散\n光明清靜照世間\n一向前途通大道\n萬事清吉保平安',
  },
  {
    number: '2',
    ganzhi: '甲寅',
    text: '於今此景正當時\n看看欲吐百花魁\n若能遇得春色到\n一洒清吉脫塵埃',
  },
  {
    number: '3',
    ganzhi: '甲辰',
    text: '勸君把定心莫虛\n天註衣祿自有餘\n和合重重常吉慶\n時來終遇得明珠',
  },
  {
    number: '4',
    ganzhi: '甲午',
    text: '風恬浪靜可行舟\n恰是中秋月一輪\n凡事不須多憂慮\n福祿自有慶家門',
  },
  {
    number: '5',
    ganzhi: '甲申',
    text: '只恐前途命有變\n勸君作急可宜先\n且守長江無大事\n命逢太白守身邊',
  },
  {
    number: '6',
    ganzhi: '甲戌',
    text: '風雲致雨落洋洋\n天災時氣必有傷\n命內此事難和合\n更逢一足出外鄉',
  },
  {
    number: '7',
    ganzhi: '乙丑',
    text: '雲開月出見分明\n不須進退問前途\n婚姻皆由天註定\n和合清吉萬事成',
  },
  {
    number: '8',
    ganzhi: '乙卯',
    text: '禾稻看看結成完\n此事必定兩相全\n回到家中寬心坐\n妻兒鼓舞樂團圓',
  },
  {
    number: '9',
    ganzhi: '乙巳',
    text: '龍虎相隨在深山\n君爾何須背後看\n不知此去相愛悞\n他日與我却無干',
  },
  {
    number: '10',
    ganzhi: '乙未',
    text: '花開結子一半枯\n可惜今年爾虛度\n漸漸日落西山去\n勸君不用向前途',
  },
  {
    number: '11',
    ganzhi: '乙酉',
    text: '靈雞漸漸見分明\n凡事且看子丑寅\n雲開月出照天下\n郎君即便見太平',
  },
  {
    number: '12',
    ganzhi: '乙亥',
    text: '長江風浪漸漸靜\n于今得進可安寧\n必有貴人相扶助\n凶事脫出見太平',
  },
  {
    number: '13',
    ganzhi: '丙子',
    text: '命內正逢羅孛關\n用盡心機總未休\n作福問神難得過\n恰是行舟上高灘',
  },
  {
    number: '14',
    ganzhi: '丙寅',
    text: '財中漸漸見分明\n花開花謝結子成\n寬心且看月中桂\n郎君即便見太平',
  },
  {
    number: '15',
    ganzhi: '丙辰',
    text: '八十原來是太公\n看看晚景遇文王\n目下緊事休相問\n勸君且守待運通',
  },
  {
    number: '16',
    ganzhi: '丙午',
    text: '不須作福不須求\n用盡心機總未休\n陽世不知陰世事\n官法如爐不自由',
  },
  {
    number: '17',
    ganzhi: '丙申',
    text: '舊恨重重未改為\n家中禍患不臨身\n須當謹防宜作福\n龍蛇交會得和合',
  },
  {
    number: '18',
    ganzhi: '丙戌',
    text: '君問中間此言因\n看看祿馬拱前程\n求得貴人多得利\n和合自有兩分明',
  },
  {
    number: '19',
    ganzhi: '丁丑',
    text: '富貴由命天註定\n心高必然誤君期\n不然且回依舊路\n雲開月出兩分明',
  },
  {
    number: '20',
    ganzhi: '丁卯',
    text: '前途功名未得意\n只恐命內有交加\n兩家必定防損失\n勸君且退莫咨嗟',
  },
  {
    number: '21',
    ganzhi: '丁巳',
    text: '十方佛法有靈通\n大難禍患不相同\n紅日當空常照耀\n還有貴人到家堂',
  },
  {
    number: '22',
    ganzhi: '丁未',
    text: '太公家業八十成\n月出光輝四海明\n命內自然逢大吉\n茅屋中間百事亨',
  },
  {
    number: '23',
    ganzhi: '丁酉',
    text: '欲去長江水闊茫\n前途未遂運未通\n如今絲綸常在手\n只恐魚水不相逢',
  },
  {
    number: '24',
    ganzhi: '丁亥',
    text: '月出光輝四海明\n前途祿位見太平\n浮雲掃退終無事\n可保禍患不臨身',
  },
  {
    number: '25',
    ganzhi: '戊子',
    text: '總是前途莫心勞\n求神問聖枉是多\n但看雞犬日過後\n不須作福事如何',
  },
  {
    number: '26',
    ganzhi: '戊寅',
    text: '選出牡丹第一枝\n勸君折取莫遲疑\n世間若問相知處\n萬事逢春正及時',
  },
  {
    number: '27',
    ganzhi: '戊辰',
    text: '君爾寬心且自由\n門庭清吉家無憂\n財寶自然終吉利\n凡事無傷不用求',
  },
  {
    number: '28',
    ganzhi: '戊午',
    text: '於今莫作此當時\n虎落平陽被犬欺\n世間凡事何難定\n千山萬水也遲疑',
  },
  {
    number: '29',
    ganzhi: '戊申',
    text: '枯木可惜未逢春\n如今還在暗中藏\n寬心且守風霜退\n還君依舊作乾坤',
  },
  {
    number: '30',
    ganzhi: '戊戌',
    text: '漸漸看此月中和\n過後須妨未得高\n改變顏色前途去\n凡事必定見重勞',
  },
  {
    number: '31',
    ganzhi: '己丑',
    text: '綠柳蒼蒼正當時\n任君此去作乾坤\n花菓結實無殘謝\n福祿自有慶家門',
  },
  {
    number: '32',
    ganzhi: '己卯',
    text: '龍虎相交在門前\n此事必定兩相連\n黃金忽然變成鐵\n何用作福問神仙',
  },
  {
    number: '33',
    ganzhi: '己巳',
    text: '欲去長江水闊茫\n行舟把定未遭風\n戶內用心再作福\n看看魚水得相逢',
  },
  {
    number: '34',
    ganzhi: '己未',
    text: '危險高山行過盡\n莫嫌此路有重重\n若見蘭桂漸漸發\n去蛇反轉變成龍',
  },
  {
    number: '35',
    ganzhi: '己酉',
    text: '此事何須用心機\n前途變怪自然知\n看看此去得和合\n漸漸脫出見太平',
  },
  {
    number: '36',
    ganzhi: '己亥',
    text: '福如東海壽如山\n君爾何須嘆苦難\n命內自然逢大吉\n祈保分明得自安',
  },
  {
    number: '37',
    ganzhi: '庚子',
    text: '運逢得意身顯變\n君爾身中皆有益\n一向前途無難事\n決意之中保清吉',
  },
  {
    number: '38',
    ganzhi: '庚寅',
    text: '名顯有意在中間\n不須祈禱心自安\n看看早晚日過後\n即時得意在中間',
  },
  {
    number: '39',
    ganzhi: '庚辰',
    text: '意中若問神仙路\n勸爾且退望高樓\n寬心且守寬心坐\n必然遇得貴人扶',
  },
  {
    number: '40',
    ganzhi: '庚午',
    text: '平生富貴成祿位\n君家門戶定光輝\n此中必定無損失\n夫妻百歲喜相隨',
  },
  {
    number: '41',
    ganzhi: '庚申',
    text: '今行到手實難推\n歌歌暢飲自徘徊\n雞犬相聞消息近\n婚姻夙世結成雙',
  },
  {
    number: '42',
    ganzhi: '庚戌',
    text: '一重江水一重山\n誰知此去路又難\n任他改求終不過\n是非終久未得安',
  },
  {
    number: '43',
    ganzhi: '辛丑',
    text: '一年作事急如飛\n君爾寬心莫遲疑\n貴人還在千里外\n音信月中漸漸知',
  },
  {
    number: '44',
    ganzhi: '辛卯',
    text: '客到前途多得利\n君爾何故兩相疑\n雖是中間逢進退\n月出光輝得運時',
  },
  {
    number: '45',
    ganzhi: '辛巳',
    text: '花開今已結成果\n富貴榮華終到老\n君子小人結會合\n萬事清吉莫煩惱',
  },
  {
    number: '46',
    ganzhi: '辛未',
    text: '功名得位與君顯\n前途富貴喜安然\n若遇一輪明月照\n十五團圓照滿天',
  },
  {
    number: '47',
    ganzhi: '辛酉',
    text: '君爾何須問聖跡\n自己心中皆有益\n于今且看月中旬\n凶事脫出化成吉',
  },
  {
    number: '48',
    ganzhi: '辛亥',
    text: '陰世作事未和同\n雲遮月色正朦朧\n心中意欲前途去\n只恐前途運未通',
  },
  {
    number: '49',
    ganzhi: '壬子',
    text: '言語雖多不可從\n風雲靜處未行龍\n暗中終得明消息\n君爾何須問重重',
  },
  {
    number: '50',
    ganzhi: '壬寅',
    text: '佛前發誓無異心\n且看前途得好音\n此物原來本是鐵\n也能變化得成金',
  },
  {
    number: '51',
    ganzhi: '壬辰',
    text: '東西南北不堪行\n前途此事正可當\n勸君把定莫煩惱\n家門自有保安康',
  },
  {
    number: '52',
    ganzhi: '壬午',
    text: '功名事業本由天\n不須介念意懸懸\n若問中間遲與速\n風雲際會在眼前',
  },
  {
    number: '53',
    ganzhi: '壬申',
    text: '看君來問心中事\n積善之家慶有餘\n運亨財子雙雙至\n指日喜氣溢門閭',
  },
  {
    number: '54',
    ganzhi: '壬戌',
    text: '孤燈寂寂夜沉沉\n萬事清吉萬事成\n若逢陰中有善果\n燒得好香達神明',
  },
  {
    number: '55',
    ganzhi: '癸丑',
    text: '須知進退總虛言\n看看發暗未必全\n珠玉深藏還未變\n心中但得枉徒然',
  },
  {
    number: '56',
    ganzhi: '癸卯',
    text: '病中若得苦心勞\n到底完全總未遭\n去後不須回頭問\n心中事務盡消磨',
  },
  {
    number: '57',
    ganzhi: '癸巳',
    text: '勸君把定心莫虛\n前途富貴喜安然\n到底中間無大事\n又遇神仙守安居',
  },
  {
    number: '58',
    ganzhi: '癸未',
    text: '蛇身意欲變成龍\n只恐命內運未通\n久病且作寬心坐\n言語雖多不可從',
  },
  {
    number: '59',
    ganzhi: '癸酉',
    text: '有心作福莫遲疑\n求名清吉正當時\n此事必能成會合\n財寶自然喜相隨',
  },
  {
    number: '60',
    ganzhi: '癸亥',
    text: '月出光輝本清吉\n浮雲總是蔽陰色\n內外用心再作福\n當官分理便有益',
  },
];

export const BUILTIN_JIAZI_LIBRARY: LotLibraryData = {
  id: 'builtin-jiazi',
  name: '内置《六十甲子签》',
  source: BUILTIN_JIAZI_SOURCE_LABEL,
  readOnly: true,
  items: [...BUILTIN_JIAZI_ITEMS],
};
