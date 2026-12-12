import { SchoolClass, Subject } from '@/types/curriculum.types';

export interface OrderedSubjectOption {
  subject: Subject;
  displayLabel: string;
}

export function normalizeClassName(cls?: string): string {
  if (!cls) return '';
  return cls
    .trim()
    .toUpperCase()
    .replace(/^SSS\s+/i, 'SS ')
    .replace(/\s+/g, ' ');
}

export function getSubjectClasses(subject: Subject): string[] {
  const list: string[] = [];
  if (Array.isArray(subject.classes) && subject.classes.length > 0) {
    subject.classes.forEach((c) => {
      if (c && c.trim()) list.push(c.trim());
    });
  }
  if (subject.classLevel && subject.classLevel.trim()) {
    const norm = normalizeClassName(subject.classLevel);
    if (!list.some((existing) => normalizeClassName(existing) === norm)) {
      list.push(subject.classLevel.trim());
    }
  }
  return list;
}

export function doesSubjectMatchSelectedClasses(
  subject: Subject,
  selectedClasses: string[],
): boolean {
  if (!selectedClasses || selectedClasses.length === 0) return true;
  const selectedNormSet = new Set(selectedClasses.map(normalizeClassName));
  const subjClasses = getSubjectClasses(subject);
  return subjClasses.some((c) => selectedNormSet.has(normalizeClassName(c)));
}

/**
 * Returns a clean, flat, uniformly ordered list of subject options filtered by selectedClasses:
 * - Sorted by curriculum class order (Primary 1 -> Primary 6 -> JSS 1 -> JSS 3 -> SS 1 -> SS 3)
 * - Sorted alphabetically (A -> Z) within each class
 * - Every row formatted consistently as: "Subject Name (Class Name)"
 */
export function getFilteredOrderedSubjects(
  allSubjects: Subject[],
  selectedClasses: string[],
  availableClasses: SchoolClass[],
): OrderedSubjectOption[] {
  const classOrderMap = new Map<string, number>();
  const canonicalNameMap = new Map<string, string>();

  availableClasses.forEach((cls, idx) => {
    const norm = normalizeClassName(cls.name);
    classOrderMap.set(norm, cls.order ?? idx + 1);
    canonicalNameMap.set(norm, cls.name);
  });

  const getOrder = (className: string): number => {
    const norm = normalizeClassName(className);
    if (classOrderMap.has(norm)) return classOrderMap.get(norm)!;
    const m = norm.match(/^(PRIMARY|JSS|SS)\s+(\d+)/);
    if (m) {
      const base = m[1] === 'PRIMARY' ? 0 : m[1] === 'JSS' ? 10 : 20;
      return base + Number(m[2]);
    }
    return 999;
  };

  const hasFilter = selectedClasses.length > 0;
  const selectedNormSet = new Set(selectedClasses.map(normalizeClassName));

  const filtered = hasFilter
    ? allSubjects.filter((s) => doesSubjectMatchSelectedClasses(s, selectedClasses))
    : [...allSubjects];

  const enriched = filtered.map((subject) => {
    const rawClasses = getSubjectClasses(subject);
    const relevantClasses = hasFilter
      ? rawClasses.filter((c) => selectedNormSet.has(normalizeClassName(c)))
      : rawClasses;

    // Deduplicate and sort the subject's class labels in curriculum order
    const seen = new Set<string>();
    const orderedClasses: string[] = [];
    for (const c of relevantClasses) {
      const norm = normalizeClassName(c);
      if (!seen.has(norm)) {
        seen.add(norm);
        orderedClasses.push(canonicalNameMap.get(norm) || c);
      }
    }
    orderedClasses.sort((a, b) => getOrder(a) - getOrder(b));

    const primaryOrder = orderedClasses.length > 0 ? getOrder(orderedClasses[0]) : 9999;
    const classTag = orderedClasses.length > 0 ? ` (${orderedClasses.join(', ')})` : '';

    return {
      subject,
      primaryOrder,
      primaryClassLabel: orderedClasses[0] || '',
      displayLabel: `${subject.name}${classTag}`,
    };
  });

  // Sort strictly by class order first (Primary 1 together, then Primary 2 together, ...), then A-Z by subject name
  enriched.sort((a, b) => {
    if (a.primaryOrder !== b.primaryOrder) return a.primaryOrder - b.primaryOrder;
    const clsCmp = a.primaryClassLabel.localeCompare(b.primaryClassLabel, undefined, { sensitivity: 'base' });
    if (clsCmp !== 0) return clsCmp;
    return a.subject.name.localeCompare(b.subject.name, undefined, { sensitivity: 'base' });
  });

  return enriched.map(({ subject, displayLabel }) => ({ subject, displayLabel }));
}
