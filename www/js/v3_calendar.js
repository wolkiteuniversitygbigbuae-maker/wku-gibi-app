export const ET_MONTHS = [
  'መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት',
  'መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'
];
export const ET_DAYS = ['ሰኞ','ማክሰኞ','ረቡዕ','ሐሙስ','ዓርብ','ቅዳሜ','እሑድ'];
export const EVANGELISTS = ['ዘመነ ዮሐንስ','ዘመነ ማቴዎስ','ዘመነ ማርቆስ','ዘመነ ሉቃስ'];

export const PSALM_WEEKDAY_SCHEDULE = [
  { dayIdx: 0, dayName: 'ሰኞ', start: 1, end: 30, label: 'መዝሙር 1 – 30' },
  { dayIdx: 1, dayName: 'ማክሰኞ', start: 31, end: 60, label: 'መዝሙር 31 – 60' },
  { dayIdx: 2, dayName: 'ረቡዕ', start: 61, end: 80, label: 'መዝሙር 61 – 80' },
  { dayIdx: 3, dayName: 'ሐሙስ', start: 81, end: 110, label: 'መዝሙር 81 – 110' },
  { dayIdx: 4, dayName: 'ዓርብ', start: 111, end: 130, label: 'መዝሙር 111 – 130' },
  { dayIdx: 5, dayName: 'ቅዳሜ', start: 131, end: 150, label: 'መዝሙር 131 – 150' },
  { dayIdx: 6, dayName: 'እሑድ', start: 1, end: 150, label: 'ምርጫ እና መኃልየ ነቢያት' }
];

export function gregorianToEthiopian(date = new Date()) {
  const gy = date.getFullYear(), gm = date.getMonth() + 1, gd = date.getDate();
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  const jdn = gd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year = 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  const dayOfYear = (month - 1) * 30 + day;
  const weekdayIdx = jdn % 7; // 0 = Monday .. 6 = Sunday
  const dayName = ET_DAYS[weekdayIdx];
  const ameteAlem = year + 5500;
  const evangelist = EVANGELISTS[ameteAlem % 4];
  return {
    year, month, day, dayOfYear, weekdayIdx, dayName, evangelist,
    monthName: ET_MONTHS[month - 1] || 'መስከረም',
    formatted: dayName + '፣ ' + ET_MONTHS[month - 1] + ' ' + day + ' ቀን ' + year + ' ዓ.ም.',
    gitsaweKey: String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
  };
}

function addEtDays(month, day, offset) {
  let total = (month - 1) * 30 + day + offset;
  while (total > 365) total -= 365;
  const m = Math.floor((total - 1) / 30) + 1;
  const d = ((total - 1) % 30) + 1;
  return ET_MONTHS[m - 1] + ' ' + d;
}

export function calculateBahireHasab(year) {
  const y = Math.max(1, Number(year) || gregorianToEthiopian().year);
  const ameteAlem = y + 5500;
  const evangelist = EVANGELISTS[ameteAlem % 4];
  const rabit = Math.floor(ameteAlem / 4);
  const meskerem1Idx = (ameteAlem + rabit) % 7;
  const meskerem1Day = ET_DAYS[meskerem1Idx];
  const wenber = ((ameteAlem % 19) + 18) % 19;
  const abekte = (wenber * 11) % 30;
  const metki = (wenber * 19) % 30 || 30;
  const metkiMonth = metki > 14 ? 1 : 2;
  const metkiDoy = (metkiMonth - 1) * 30 + metki;
  const metkiDowIdx = (meskerem1Idx + metkiDoy - 1) % 7;
  const tewsakMap = [6, 5, 4, 3, 2, 8, 7];
  const tewsak = tewsakMap[metkiDowIdx];
  let mebaja = metki + tewsak;
  let neneweMonth = metkiMonth === 1 ? 5 : 6;
  if (mebaja > 30) { mebaja -= 30; neneweMonth += 1; }
  const neneweDay = mebaja;

  return {
    year: y, ameteAlem, evangelist, meskerem1Day, wenber, abekte,
    metki: ET_MONTHS[metkiMonth - 1] + ' ' + metki + ' (' + ET_DAYS[metkiDowIdx] + ')',
    mebajaHamer: ET_MONTHS[neneweMonth - 1] + ' ' + neneweDay,
    feasts: [
      { name: 'ጾመ ነነዌ', date: addEtDays(neneweMonth, neneweDay, 0), note: 'ሰኞ' },
      { name: 'ዓቢይ ጾም (መግቢያ)', date: addEtDays(neneweMonth, neneweDay, 14), note: 'ሰኞ' },
      { name: 'ደብረ ዘይት', date: addEtDays(neneweMonth, neneweDay, 41), note: 'እሑድ' },
      { name: 'ሆሣዕና', date: addEtDays(neneweMonth, neneweDay, 62), note: 'እሑድ' },
      { name: 'ስቅለት', date: addEtDays(neneweMonth, neneweDay, 67), note: 'ዓርብ' },
      { name: 'ትንሣኤ (ፋሲካ)', date: addEtDays(neneweMonth, neneweDay, 69), note: 'እሑድ' },
      { name: 'ርክበ ካህናት', date: addEtDays(neneweMonth, neneweDay, 93), note: 'ረቡዕ' },
      { name: 'ዕርገት', date: addEtDays(neneweMonth, neneweDay, 108), note: 'ሐሙስ' },
      { name: 'ጰራቅሊጦስ', date: addEtDays(neneweMonth, neneweDay, 118), note: 'እሑድ' },
      { name: 'ጾመ ሐዋርያት', date: addEtDays(neneweMonth, neneweDay, 119), note: 'ሰኞ' },
      { name: 'ጾመ ድኅነት', date: addEtDays(neneweMonth, neneweDay, 121), note: 'ረቡዕ' }
    ]
  };
}
