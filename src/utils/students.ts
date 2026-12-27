import { BonusRecord, Student, ViolationRecord } from '../types';
import { normalizeDob } from './date';
import { cleanPhoneNumber } from './zalo';

/** Học sinh đọc từ Excel; `missing` là các cột file không có hoặc để trống. */
export interface ImportedStudent extends Student {
  missing: (keyof Student)[];
}

export function normalizeName(name: string): string {
  return (name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface ImportPlan {
  students: Student[]; // danh sách sau khi nhập
  matched: number; // em đã có trong lớp: giữ nguyên mã nên giữ nguyên lịch sử
  added: number;
  absent: Student[]; // em đang có trong lớp nhưng không có trong file
}

/** Hai bản ghi cùng tên có phải một em không: số càng lớn càng giống, -1 = chắc chắn khác em. */
function similarity(a: Student, b: ImportedStudent): number {
  const dobA = normalizeDob(a.dob || '');
  const dobB = normalizeDob(b.dob || '');
  if (dobA.length === 10 && dobB.length === 10 && dobA !== dobB) return -1;
  const phoneA = cleanPhoneNumber(a.parentPhone);
  const phoneB = cleanPhoneNumber(b.parentPhone);
  return (
    (dobA && dobA === dobB ? 8 : 0) +
    (phoneA && phoneA === phoneB ? 4 : 0) +
    (!b.missing.includes('stt') && a.stt === b.stt ? 2 : 0) +
    (!b.missing.includes('group') && a.group === b.group ? 1 : 0)
  );
}

/**
 * Ghép danh sách Excel vào lớp. Em nào đã có thì GIỮ NGUYÊN MÃ (id) để lỗi và điểm cộng cũ
 * vẫn thuộc về em đó; ô trống trong file không xóa thông tin đang có.
 */
export function planImport(current: Student[], incoming: ImportedStudent[], mode: 'replace' | 'append'): ImportPlan {
  const pairOf = new Map<number, Student>(); // vị trí trong file -> học sinh đang có
  const names = new Set(incoming.map(s => normalizeName(s.name)));
  for (const name of names) {
    const news = incoming.map((s, i) => ({ s, i })).filter(x => normalizeName(x.s.name) === name);
    const olds = current.filter(s => normalizeName(s.name) === name);
    const pairs = news
      .flatMap(n => olds.map(o => ({ n, o, score: similarity(o, n.s) })))
      .filter(p => p.score >= 0)
      .sort((a, b) => b.score - a.score);
    const used = new Set<string>();
    for (const p of pairs) {
      if (pairOf.has(p.n.i) || used.has(p.o.id)) continue;
      // Không có gì để so ngoài họ tên: chỉ ghép khi mỗi bên có đúng một em tên này
      if (p.score === 0 && (news.length > 1 || olds.length > 1)) continue;
      pairOf.set(p.n.i, p.o);
      used.add(p.o.id);
    }
  }

  const merged: Student[] = incoming.map((row, i) => {
    const { missing, ...fresh } = row;
    const old = pairOf.get(i);
    if (!old) return fresh;
    const out: Student = { ...old, ...fresh, id: old.id };
    for (const k of missing) (out as unknown as Record<string, unknown>)[k] = old[k];
    return out;
  });
  const usedIds = new Set(Array.from(pairOf.values()).map(s => s.id));
  const absent = current.filter(s => !usedIds.has(s.id));
  const students = mode === 'replace' ? merged : [...absent, ...merged];
  students.sort((a, b) => a.stt - b.stt);
  return { students, matched: pairOf.size, added: incoming.length - pairOf.size, absent };
}

export interface RelinkPlan {
  violations: ViolationRecord[];
  bonuses: BonusRecord[];
  fixed: number; // số lượt nối lại được
  names: string[]; // các em được nối lại
  leftover: number; // lượt của em không còn trong lớp, hoặc trùng tên nên không đoán
}

/**
 * Các lượt chấm bị mất liên kết (do bản cũ cấp mã mới mỗi lần nhập Excel) được nối lại theo họ tên,
 * chỉ khi trong lớp có ĐÚNG MỘT em mang tên đó.
 */
export function planRelink(students: Student[], violations: ViolationRecord[], bonuses: BonusRecord[]): RelinkPlan {
  const ids = new Set(students.map(s => s.id));
  const byName = new Map<string, Student[]>();
  students.forEach(s => byName.set(normalizeName(s.name), [...(byName.get(normalizeName(s.name)) || []), s]));
  const names = new Set<string>();
  let fixed = 0;
  let leftover = 0;
  const fix = <T extends { studentId: string; studentName: string }>(r: T): T => {
    if (ids.has(r.studentId)) return r;
    const found = byName.get(normalizeName(r.studentName)) || [];
    if (found.length !== 1) {
      leftover++;
      return r;
    }
    fixed++;
    names.add(found[0].name);
    return { ...r, studentId: found[0].id };
  };
  return { violations: violations.map(fix), bonuses: bonuses.map(fix), fixed, names: Array.from(names), leftover };
}
