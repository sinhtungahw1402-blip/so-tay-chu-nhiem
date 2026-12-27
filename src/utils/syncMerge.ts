import { AppBackupData } from '../types';

/** Phần dữ liệu được đồng bộ. Khóa cổng gửi tin và nhật ký gửi lỗi là của riêng từng máy. */
export type SyncData = Omit<AppBackupData, 'gatewayConfig' | 'failedDispatches' | 'exportedAt'>;

type Json = unknown;
type Obj = Record<string, Json>;
const isObj = (x: Json): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const isIdList = (x: Json): x is Array<Obj & { id: string }> =>
  Array.isArray(x) && x.every(i => isObj(i) && typeof i.id === 'string');

export function toSyncData(payload: AppBackupData): SyncData {
  const rest: Partial<AppBackupData> = { ...payload };
  delete rest.gatewayConfig;
  delete rest.failedDispatches;
  delete rest.exportedAt;
  return JSON.parse(JSON.stringify(rest));
}

/** Dạng chuẩn để so sánh: không phụ thuộc thứ tự khóa và thứ tự các mục có mã. */
export function canon(x: Json): string {
  if (Array.isArray(x)) {
    const items = isIdList(x) ? [...x].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) : x;
    return `[${items.map(canon).join(',')}]`;
  }
  if (isObj(x)) {
    return `{${Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',')}}`;
  }
  return JSON.stringify(x) ?? 'null';
}
export const same = (a: Json, b: Json): boolean => a === b || canon(a) === canon(b);

/**
 * Gộp ba chiều: so từng mục với bản đồng bộ gần nhất (base).
 * - Chỉ một máy đổi: lấy phía đã đổi (thêm, sửa hay xóa).
 * - Một máy xóa, máy kia sửa: giữ bản đã sửa, thà thừa còn hơn mất.
 * - Hai máy sửa cùng một ô: lấy máy đang bấm cập nhật (mine) và đếm vào conflicts.
 */
function merge(base: Json, mine: Json, theirs: Json, hit: () => void): Json {
  if (same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  if (mine === undefined) return theirs;
  if (theirs === undefined) return mine;

  if (isIdList(mine) && isIdList(theirs) && (mine.length > 0 || theirs.length > 0)) {
    const index = (x: Json) => new Map((isIdList(x) ? x : []).map(i => [i.id, i]));
    const [b, m, t] = [index(base), index(mine), index(theirs)];
    return [...new Set([...t.keys(), ...m.keys()])]
      .map(id => merge(b.get(id), m.get(id), t.get(id), hit))
      .filter(x => x !== undefined);
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    // Lịch sử chốt mức: chỉ thêm vào cuối nên giữ cả hai phía
    const had = new Set((Array.isArray(base) ? base : []).map(canon));
    const kept = (Array.isArray(base) ? base : []).filter(x => [mine, theirs].every(l => l.some(y => same(x, y))));
    const added = [...theirs, ...mine].filter((x, i, all) => !had.has(canon(x)) && all.findIndex(y => same(x, y)) === i);
    const when = (x: Json) => (isObj(x) ? String(x.decidedAt ?? '') : '');
    return [...kept, ...added.sort((x, y) => when(x).localeCompare(when(y)))];
  }
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out: Obj = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge(b[k], mine[k], theirs[k], hit);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  hit();
  return mine;
}

export function mergeSync(base: SyncData, mine: SyncData, theirs: SyncData): { data: SyncData; conflicts: number } {
  let conflicts = 0;
  const data = merge(base, mine, theirs, () => conflicts++) as SyncData;
  data.students = [...data.students].sort((a, b) => a.stt - b.stt);
  return { data, conflicts };
}

const LISTS = [
  ['violationRecords', 'lượt lỗi'],
  ['bonusRecords', 'lượt cộng điểm'],
  ['students', 'học sinh'],
  ['violationCategories', 'mục lỗi'],
  ['bonusCategories', 'mục điểm cộng'],
] as const;

/** Mô tả ngắn những gì khác đi từ a sang b, ví dụ "thêm 3 lượt lỗi, xóa 1 học sinh". */
export function describeChange(a: SyncData, b: SyncData): string {
  const parts: string[] = [];
  for (const [key, label] of LISTS) {
    const from = new Map((a[key] || []).map(x => [x.id, x as unknown]));
    const to = new Map((b[key] || []).map(x => [x.id, x as unknown]));
    const added = [...to.keys()].filter(id => !from.has(id)).length;
    const removed = [...from.keys()].filter(id => !to.has(id)).length;
    const edited = [...to.keys()].filter(id => from.has(id) && !same(from.get(id), to.get(id))).length;
    if (added) parts.push(`thêm ${added} ${label}`);
    if (edited) parts.push(`sửa ${edited} ${label}`);
    if (removed) parts.push(`xóa ${removed} ${label}`);
  }
  if (!same(a.classInfo, b.classInfo)) parts.push('sửa thông tin lớp');
  if (!same(a.conduct, b.conduct)) parts.push('sửa xếp loại');
  return parts.join(', ');
}

/** Xóa quá nhiều so với lần trước (bấm nhầm "xóa hết", quay về bản cũ...): phải hỏi lại trước khi lan sang máy khác. */
export function massDeletion(from: SyncData, to: SyncData): string | null {
  const lost = (key: 'students' | 'violationRecords' | 'bonusRecords') => {
    const left = new Set((to[key] || []).map(x => x.id));
    return (from[key] || []).filter(x => !left.has(x.id)).length;
  };
  const students = lost('students');
  const before = (from.violationRecords || []).length + (from.bonusRecords || []).length;
  const records = lost('violationRecords') + lost('bonusRecords');
  if (students < 3 && !(records >= 10 && records * 10 >= before)) return null;
  return `${students} học sinh và ${records} lượt chấm`;
}
