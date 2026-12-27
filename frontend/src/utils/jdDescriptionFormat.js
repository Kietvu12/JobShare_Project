const SECTION_HEADERS = [
  'Các công việc chính',
  'Sản phẩm và thiết bị phụ trách',
  'Hình thức thực hiện công việc',
  'Đào tạo sau khi gia nhập công ty',
  'Môi trường và đặc điểm công việc',
  'Định hướng phát triển nghề nghiệp',
  'Phạm vi thay đổi công việc',
  'Main duties',
  'Products and equipment in charge',
  'Work style',
  'Training after joining',
  'Work environment and job characteristics',
  'Career development',
  'Scope of job change',
  '主な業務',
  '担当する製品・設備・工事',
  '仕事の進め方',
  '入社後の研修',
  '職場環境・仕事の特徴',
  'キャリアパス',
  '業務の変更の範囲',
].sort((a, b) => b.length - a.length);

function splitListMarkers(text) {
  const items = [];
  let buf = '';
  let depth = 0;
  for (const char of String(text || '')) {
    if (char === '（' || char === '(') {
      depth += 1;
      buf += char;
      continue;
    }
    if (char === '）' || char === ')') {
      depth = Math.max(0, depth - 1);
      buf += char;
      continue;
    }
    if (char === '・' && depth === 0) {
      const item = buf.trim().replace(/^・/, '').trim();
      if (item) items.push(item);
      buf = '';
      continue;
    }
    buf += char;
  }
  const item = buf.trim().replace(/^・/, '').trim();
  if (item) items.push(item);
  return items;
}

const LOCALIZED_TERM_REPLACEMENTS = {
  vi: [
    ['土木建築工事', 'công trình dân dụng và kiến trúc'],
    ['土木技術者', 'kỹ sư dân dụng'],
    ['建築技術者', 'kỹ sư kiến trúc'],
    ['機械技術者', 'kỹ sư cơ khí'],
    ['電気技術者', 'kỹ sư điện'],
    ['圧縮空気潜函工法', 'phương pháp thi công giếng chìm khí nén'],
    ['水力発電', 'thủy điện'],
    ['設計・監理', 'thiết kế và giám sát'],
    ['コンサルティング', 'tư vấn'],
    ['土木工事', 'công trình dân dụng'],
    ['建築工事', 'công trình kiến trúc'],
    ['施工管理', 'quản lý thi công'],
    ['土木', 'dân dụng'],
    ['建築', 'kiến trúc'],
  ],
  en: [
    ['土木建築工事', 'civil engineering and architectural works'],
    ['土木技術者', 'civil engineer'],
    ['建築技術者', 'architectural engineer'],
    ['機械技術者', 'mechanical engineer'],
    ['電気技術者', 'electrical engineer'],
    ['圧縮空気潜函工法', 'pneumatic caisson method'],
    ['水力発電', 'hydropower'],
    ['設計・監理', 'design and supervision'],
    ['コンサルティング', 'consulting'],
    ['土木工事', 'civil engineering works'],
    ['建築工事', 'architectural works'],
    ['施工管理', 'construction management'],
    ['土木', 'civil engineering'],
    ['建築', 'architecture'],
  ],
};

function translateJapaneseTerms(text, lang) {
  let next = String(text || '');
  (LOCALIZED_TERM_REPLACEMENTS[lang] || LOCALIZED_TERM_REPLACEMENTS.vi).forEach(([source, target]) => {
    next = next.split(source).join(target);
  });
  return next;
}

function stripJapaneseChars(text) {
  return String(text || '').replace(/[\u3040-\u30fa\u30fc-\u30ff\u3400-\u9fff]+/g, '');
}

function stripJapaneseFromLocalizedDescription(text, lang) {
  if (lang === 'jp' || lang === 'ja' || !text) return text || '';
  let next = String(text).replace(/\s*[(（]([^）)]+)[)）]/g, (full, inner) => {
    if (!/[\u3040-\u30fa\u30fc-\u30ff\u3400-\u9fff]/.test(inner)) return full;
    if (!/[A-Za-zÀ-ỹ0-9]/.test(inner)) return '';
    const translated = stripJapaneseChars(translateJapaneseTerms(inner, lang)).replace(/\s{2,}/g, ' ').trim();
    return translated ? ` (${translated})` : '';
  });
  next = stripJapaneseChars(translateJapaneseTerms(next, lang));
  next = next.replace(/\(\s*\)/g, '').replace(/（\s*）/g, '');
  next = next.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;:])/g, '$1').replace(/ +\n/g, '\n');
  return next.trim();
}

/** Tách mô tả công việc thành từng ý một dòng. Tab Việt/Anh không giữ chú thích tiếng Nhật. */
export function formatJdDescriptionText(value, lang = 'vi') {
  const source = String(value || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!source) return '';

  let next = source;
  SECTION_HEADERS.forEach((header) => {
    const escaped = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    next = next.replace(new RegExp(`(?<!\\n)\\s*(${escaped}\\s*[:：])`, 'g'), '\n\n$1');
  });

  const formatted = [];
  next.split('\n').forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      if (formatted.length && formatted[formatted.length - 1] !== '') formatted.push('');
      return;
    }

    const matched = SECTION_HEADERS.find((header) => line.startsWith(`${header}:`) || line.startsWith(`${header}：`));
    if (matched) {
      const rest = line.slice(matched.length).replace(/^[:：]\s*/, '').trim();
      if (formatted.length && formatted[formatted.length - 1] !== '') formatted.push('');
      formatted.push(`${matched}:`);
      if (rest) {
        const items = rest.startsWith('・') ? splitListMarkers(rest) : [rest];
        items.forEach((item) => formatted.push(`・${item}`));
      }
      return;
    }

    formatted.push(line);
  });

  return stripJapaneseFromLocalizedDescription(
    formatted.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    lang,
  );
}
