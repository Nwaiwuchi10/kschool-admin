import { SchoolClass, Subject } from '@/types/curriculum.types';

export interface GroupedSubjectSection {
  groupLabel: string;
  subjects: Subject[];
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
 * Filters subjects by selectedClasses and returns them in a clean, uniform,
 * curriculum-ordered grouping (A-Z within each class group, no duplicates, no scatter).
 */
export function buildGroupedSubjectsForClasses(
  allSubjects: Subject[],
  selectedClasses: string[],
  availableClasses: SchoolClass[],
): {
  groups: GroupedSubjectSection[];
  filteredSubjects: Subject[];
} {
  // Build deterministic curriculum order map from availableClasses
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
    // Fallback sensible curriculum sorting if a class isn't in availableClasses
    const m = norm.match(/^(PRIMARY|JSS|SS)\s+(\d+)/);
    if (m) {
      const base = m[1] === 'PRIMARY' ? 0 : m[1] === 'JSS' ? 10 : 20;
      return base + Number(m[2]);
    }
    return 999;
  };

  const hasFilter = selectedClasses.length > 0;
  const selectedNormSet = new Set(selectedClasses.map(normalizeClassName));

  // Filter subjects to only those linked to at least one selected class
  const filtered = hasFilter
    ? allSubjects.filter((s) => doesSubjectMatchSelectedClasses(s, selectedClasses))
    : [...allSubjects];

  const buckets = new Map<string, { sortOrder: number; label: string; subjects: Subject[] }>();
  const sharedBucket: Subject[] = [];
  const generalBucket: Subject[] = [];

  for (const subj of filtered) {
    const subjClasses = getSubjectClasses(subj);
    const matchedClasses = hasFilter
      ? subjClasses.filter((c) => selectedNormSet.has(normalizeClassName(c)))
      : subjClasses;

    // Deduplicate normalized class names
    const uniqueMatched: string[] = [];
    const seenNorm = new Set<string>();
    for (const c of matchedClasses) {
      const norm = normalizeClassName(c);
      if (!seenNorm.has(norm)) {
        seenNorm.add(norm);
        uniqueMatched.push(canonicalNameMap.get(norm) || c);
      }
    }

    if (uniqueMatched.length === 0) {
      generalBucket.push(subj);
    } else if (hasFilter && selectedClasses.length > 1 && uniqueMatched.length > 1) {
      // Belongs to multiple selected classes — place cleanly in shared section so no duplicate options occur
      sharedBucket.push(subj);
    } else {
      // Single class group (sorted by curriculum class order)
      uniqueMatched.sort((a, b) => getOrder(a) - getOrder(b));
      const primaryClass = uniqueMatched[0];
      const normKey = normalizeClassName(primaryClass);
      if (!buckets.has(normKey)) {
        buckets.set(normKey, {
          sortOrder: getOrder(primaryClass),
          label: primaryClass,
          subjects: [],
        });
      }
      buckets.get(normKey)!.subjects.push(subj);
    }
  }

  const sortAlpha = (list: Subject[]) =>
    [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

  const groups: GroupedSubjectSection[] = [];

  // 1. Ordered class groups (Primary 1 -> SS 3)
  const orderedBuckets = Array.from(buckets.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label),
  );
  for (const b of orderedBuckets) {
    groups.push({
      groupLabel: `${b.label} (${b.subjects.length})`,
      subjects: sortAlpha(b.subjects),
    });
  }

  // 2. Shared across multiple selected classes (if any)
  if (sharedBucket.length > 0) {
    groups.push({
      groupLabel: `Shared Across Multiple Selected Classes (${sharedBucket.length})`,
      subjects: sortAlpha(sharedBucket),
    });
  }

  // 3. General / unassigned subjects (only when no class filter is active)
  if (generalBucket.length > 0) {
    groups.push({
      groupLabel: `General Subjects (${generalBucket.length})`,
      subjects: sortAlpha(generalBucket),
    });
  }

  return {
    groups,
    filteredSubjects: groups.flatMap((g) => g.subjects),
  };
}
