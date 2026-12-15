export interface RecipeSuggestion {
  name: string;
  dosage: string;
  quantity: string;
  frequency: string;
  time: string;
  instructions: string;
}

const dosagePattern = /\b\d+(?:[,.]\d+)?\s*(?:mg\/ml|mg|g|mcg|µg|ml)\b/i;

export function parseRecipeText(text: string): RecipeSuggestion[] {
  const lines = text.split(/\r?\n/)
    .flatMap(line => line.split(/(?=\s+\d{1,2}[.)-]\s+[A-Za-zÀ-ÖØ-öø-ÿ])/))
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const groups: string[][] = [];

  for (const line of lines) {
    const itemStart = line.match(/^\s*\d{1,2}[.)-]\s*(.+)$/);
    if (itemStart) {
      groups.push([itemStart[1]]);
    } else if (groups.length) {
      groups[groups.length - 1].push(line);
    }
  }

  if (groups.length === 0) {
    let currentGroup: string[] | undefined;
    for (const line of lines) {
      if (dosagePattern.test(line) && !/\b(?:tomar|usar|ingerir)\b/i.test(line)) {
        currentGroup = [line];
        groups.push(currentGroup);
      } else if (currentGroup) {
        currentGroup.push(line);
      }
    }
  }

  return groups
    .map(parseRecipeItem)
    .filter((item): item is RecipeSuggestion => item !== null);
}

function parseRecipeItem(lines: string[]): RecipeSuggestion | null {
  const fullText = lines.join(' ').replace(/\s+/g, ' ').trim();
  const instructionStart = fullText.search(/\b(?:tomar|usar|ingerir)\b/i);
  const header = instructionStart >= 0 ? fullText.slice(0, instructionStart).trim() : lines[0];
  const instructions = instructionStart >= 0
    ? fullText.slice(instructionStart).trim()
    : lines.slice(1).join(' ').trim();
  const dosage = header.match(dosagePattern);
  const nameEnd = dosage?.index ?? header.search(/[,;]/);
  const name = (nameEnd >= 0 ? header.slice(0, nameEnd) : header)
    .replace(/^\s*\d+[\s.)-]*/, '')
    .replace(/^\s*(?:medicamento|nome(?: do medicamento)?)\s*[:\-]?\s*/i, '')
    .replace(/^\s*(?:uso\s+(?:oral|externo|tópico))\s*[:\-]?\s*/i, '')
    .replace(/[\s,:;.-]+$/, '')
    .trim();

  if (!name || /^(?:receita|prescrição|prescricao)$/i.test(name)) return null;

  const quantityMatch = instructions.match(
    /\b(?:tomar|usar|ingerir)\s+(\d+(?:[,.]\d+)?(?:\s*\/\s*\d+)?)\s*(comprimidos?|cápsulas?|capsulas?|gotas?|ml)\b/i
  );
  const quantity = quantityMatch
    ? `${quantityMatch[1].replace(/\s*\/\s*/g, '/')} ${quantityMatch[2]}`
    : '';
  const interval = instructions.match(
    /\b(?:a cada|de)\s*(\d+)\s*(?:\/\s*\d+\s*)?(?:h(?:oras?)?|horas?)\b/i
  );
  const dosesPerDay = instructions.match(/\b(\d+)\s*(?:vezes?|x)\s+(?:ao|por)\s+dia\b/i);
  const morning = /manh[ãa]/i.test(instructions);
  const evening = /noite|noturno/i.test(instructions);
  const frequency = interval
    ? `A cada ${interval[1]} horas`
    : dosesPerDay
      ? `${dosesPerDay[1]} ${Number(dosesPerDay[1]) === 1 ? 'vez' : 'vezes'} ao dia`
      : morning && evening
        ? '2 vezes ao dia (manhã e noite)'
        : morning
          ? '1 vez ao dia (manhã)'
          : evening
            ? '1 vez ao dia (noite)'
            : '';

  const exactTime = instructions.match(/\b(?:[01]?\d|2[0-3])[:h][0-5]\d\b/i);
  const hourOnly = instructions.match(/\b(?:às?|horário às?)\s*([01]?\d|2[0-3])h\b/i);
  const time = exactTime
    ? exactTime[0].replace('h', ':').padStart(5, '0')
    : hourOnly
      ? `${hourOnly[1].padStart(2, '0')}:00`
      : morning
        ? '08:00'
        : evening
          ? '20:00'
          : '';

  return {
    name,
    dosage: dosage?.[0] ?? '',
    quantity,
    frequency,
    time,
    instructions
  };
}
