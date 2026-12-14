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
  { dayIdx: 6, dayName: 'እሑድ', start: 1, end: 150, label: 'መዝሙረ ዳዊት እና መኃልየ ነቢያት' }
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
  const weekdayIdx = jdn % 7; // 0=Mon..6=Sun
  const dayName = ET_DAYS[weekdayIdx];
  const evangelist = EVANGELISTS[(year + 5500) % 4];
  return {
    year, month, day, dayOfYear, weekdayIdx, dayName, evangelist,
    monthName: ET_MONTHS[month - 1] || 'መስከረም',
    formatted: dayName + '፣ ' + ET_MONTHS[month - 1] + ' ' + day + ' ቀን ' + year + ' ዓ.ም.',
    shortDate: ET_MONTHS[month - 1] + ' ' + day + '፣ ' + year,
    gitsaweKey: String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
  };
}

function doyFromMD(month, day) { return (month - 1) * 30 + day; }

function mdFromDoy(doy) {
  let t = doy;
  while (t > 365) t -= 365;
  const m = Math.floor((t - 1) / 30) + 1;
  const d = ((t - 1) % 30) + 1;
  return { month: m, day: d, label: ET_MONTHS[m - 1] + ' ' + d, doy: t };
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
  const metkiDoy = doyFromMD(metkiMonth, metki);
  const metkiDowIdx = (meskerem1Idx + metkiDoy - 1) % 7;
  const tewsakMap = [6, 5, 4, 3, 2, 8, 7];
  const tewsak = tewsakMap[metkiDowIdx];
  let mebaja = metki + tewsak;
  let neneweMonth = metkiMonth === 1 ? 5 : 6;
  if (mebaja > 30) { mebaja -= 30; neneweMonth += 1; }
  const neneweDoy = doyFromMD(neneweMonth, mebaja);

  const offsets = [
    ['ጾመ ነነዌ', 0, 'ሰኞ'],
    ['ዓቢይ ጾም (መግቢያ)', 14, 'ሰኞ'],
    ['ደብረ ዘይት', 41, 'እሑድ'],
    ['ሆሣዕና', 62, 'እሑድ'],
    ['ስቅለት', 67, 'ዓርብ'],
    ['ትንሣኤ (ፋሲካ)', 69, 'እሑድ'],
    ['ርክበ ካህናት', 93, 'ረቡዕ'],
    ['ዕርገት', 108, 'ሐሙስ'],
    ['ጰራቅሊጦስ', 118, 'እሑድ'],
    ['ጾመ ሐዋርያት', 119, 'ሰኞ'],
    ['ጾመ ድኅነት', 121, 'ረቡዕ']
  ];

  return {
    year: y, ameteAlem, evangelist, meskerem1Day, wenber, abekte,
    metki: ET_MONTHS[metkiMonth - 1] + ' ' + metki + ' (' + ET_DAYS[metkiDowIdx] + ')',
    mebajaHamer: ET_MONTHS[neneweMonth - 1] + ' ' + mebaja,
    neneweDoy,
    abiyTsomStart: neneweDoy + 14,
    fasikaDoy: neneweDoy + 69,
    pentecostDoy: neneweDoy + 118,
    feasts: offsets.map(([name, off, note]) => {
      const x = mdFromDoy(neneweDoy + off);
      return { name, date: x.label, note, doy: x.doy };
    })
  };
}

export function getLiturgicalStatus(etDate) {
  const bh = calculateBahireHasab(etDate.year);
  const doy = etDate.dayOfYear;
  const key = etDate.gitsaweKey;

  // Major fixed feasts
  const fixedFeasts = {
    '01-01': 'እንቁጣጣሽ (ቅዱስ ዮሐንስ)',
    '01-17': 'በዓለ መስቀል',
    '04-29': 'በዓለ ልደት (ገና)',
    '05-11': 'በዓለ ጥምቀት',
    '07-29': 'በዓለ ትስብእት',
    '12-16': 'በዓለ ፍልሰታ'
  };
  if (fixedFeasts[key]) return { label: fixedFeasts[key], isFast: false, kind: 'feast' };
  if (doy === bh.fasikaDoy) return { label: 'በዓለ ትንሣኤ (ፋሲካ)', isFast: false, kind: 'feast' };

  // Major fasting seasons
  if (doy >= bh.neneweDoy && doy <= bh.neneweDoy + 2) return { label: 'ጾመ ነነዌ', isFast: true, kind: 'fast' };
  if (doy >= bh.abiyTsomStart && doy < bh.fasikaDoy) return { label: 'ዓቢይ ጾም', isFast: true, kind: 'fast' };
  if (doy >= bh.pentecostDoy + 1 && doy <= doyFromMD(11, 4)) return { label: 'ጾመ ሐዋርያት', isFast: true, kind: 'fast' };
  if (doy >= doyFromMD(12, 1) && doy <= doyFromMD(12, 15)) return { label: 'ጾመ ፍልሰታ', isFast: true, kind: 'fast' };
  if (doy >= doyFromMD(3, 15) && doy <= doyFromMD(4, 28)) return { label: 'ጾመ ነቢያት', isFast: true, kind: 'fast' };
  if (key === '05-10') return { label: 'ገሃድ (ጾመ ድራር)', isFast: true, kind: 'fast' };

  // 50 days of Pascha (no Wednesday/Friday fast)
  if (doy >= bh.fasikaDoy && doy <= bh.pentecostDoy) return { label: 'ዘመነ ትንሣኤ (ፍስክ)', isFast: false, kind: 'feast' };

  // Weekly Wednesday (2) & Friday (4) fast
  if (etDate.weekdayIdx === 2 || etDate.weekdayIdx === 4) {
    return { label: 'ጾመ ድኅነት (' + etDate.dayName + ')', isFast: true, kind: 'fast' };
  }
  return { label: 'የፍስክ ቀን', isFast: false, kind: 'ordinary' };
}
