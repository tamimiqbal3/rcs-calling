import * as fs from 'node:fs';
import * as path from 'node:path';

const url1 = 'https://docs.google.com/spreadsheets/d/13XmvK_dKyg9bQTdH3kJRUUiv2NFo2fjTdg0Vnn5WE3s/export?format=csv&gid=460401987';
const url2 = 'https://docs.google.com/spreadsheets/d/1Cl1YJ0LELSjDWEWnXJZh8I-3Ge-MHDYUOEBqILp-m6Y/export?format=csv';
const url3 = 'https://docs.google.com/spreadsheets/d/1ETvUvEV_BJRVmLuIMH488CFsSetcGakNU9LDzneTcmE/export?format=csv';

interface Record {
  id: string;
  name: string;
  batch: string;
  phone: string;         // display format (e.g. 01712345678)
  phoneNormalized: string; // WhatsApp international format (e.g. 8801712345678)
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^"|"$/g, ''));
  return result;
}

function normalizePhoneNumber(rawPhone: string): { display: string; normalized: string } {
  // Remove non-alphanumeric characters, except we only need digits
  let digits = rawPhone.replace(/\D/g, '');
  
  // If number has country prefix like 880
  if (digits.startsWith('880') && digits.length === 13) {
    return {
      display: '0' + digits.slice(3),
      normalized: digits
    };
  }
  
  // If starts with 0
  if (digits.startsWith('0') && digits.length === 11) {
    return {
      display: digits,
      normalized: '88' + digits
    };
  }
  
  // If template is 10 digits starting with 1 to 9 (missing leading 0)
  if (digits.length === 10 && (digits.startsWith('1') || digits.startsWith('7') || digits.startsWith('5') || digits.startsWith('9') || digits.startsWith('8') || digits.startsWith('6') || digits.startsWith('4') || digits.startsWith('3'))) {
    return {
      display: '0' + digits,
      normalized: '880' + digits
    };
  }

  // Fallback
  return {
    display: rawPhone || 'N/A',
    normalized: digits ? (digits.startsWith('88') ? digits : '88' + digits) : ''
  };
}

async function fetchAndParse(name: string, url: string, mapping: { nameIdx: number, batchIdx: number, phoneIdx: number }, skipHeader = true): Promise<Record[]> {
  console.log(`Fetching ${name}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${name}, status ${res.status}`);
  }
  const text = await res.text();
  const lines = text.split('\n');
  const records: Record[] = [];

  const startIndex = skipHeader ? 1 : 0;
  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = parseCSVLine(line);
    
    const recordName = parts[mapping.nameIdx] || '';
    const recordBatch = parts[mapping.batchIdx] || '';
    const rawPhone = parts[mapping.phoneIdx] || '';

    if (!recordName && !rawPhone) continue; // skip completely empty rows

    const { display, normalized } = normalizePhoneNumber(rawPhone);

    records.push({
      id: `${name.replace(/\s+/g, '_')}_${i}`,
      name: recordName.trim(),
      batch: recordBatch.trim(),
      phone: display,
      phoneNormalized: normalized
    });
  }

  console.log(`Parsed ${records.length} records from ${name}`);
  return records;
}

async function run() {
  try {
    // 200 year mapping: Name at index 0, Batch at index 1, Phone at index 2
    const sheet1 = await fetchAndParse('200 year', url1, { nameIdx: 0, batchIdx: 1, phoneIdx: 2 });

    // rgi-25 mapping: Name at index 1, Batch at index 5, Phone Number at index 2
    const sheet2 = await fetchAndParse('rgi-25', url2, { nameIdx: 1, batchIdx: 5, phoneIdx: 2 });

    // rgi-26 mapping: Name at index 0, Passing year at index 2, Phone at index 1
    const sheet3 = await fetchAndParse('rgi-26', url3, { nameIdx: 0, batchIdx: 2, phoneIdx: 1 });

    const outputData = {
      sheet1, // 200 year
      sheet2, // rgi-25
      sheet3, // rgi-26
      lastUpdated: new Date().toISOString()
    };

    const dir = path.join(process.cwd(), 'src', 'data');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(
      path.join(dir, 'sheets_data.json'),
      JSON.stringify(outputData, null, 2),
      'utf-8'
    );
    console.log('Successfully wrote parsed sheets data to src/data/sheets_data.json!');
  } catch (err: any) {
    console.error('Error during download and save:', err);
    process.exit(1);
  }
}

run();
