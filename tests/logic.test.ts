import assert from 'node:assert/strict';
import { test, beforeEach } from 'node:test';
import * as XLSX from 'xlsx';
import type { AppBackupData, Student, ViolationRecord } from '../src/types';
import { getLastWeekRange, normalizeDob } from '../src/utils/date';
import { parseStudentsFromExcel } from '../src/utils/excel';
import { safeFileName, safeSheetName } from '../src/utils/filename';
import { ImportedStudent, planImport, planRelink } from '../src/utils/students';
import { cleanPhoneNumber, validateVietnamesePhone } from '../src/utils/zalo';
import * as store from '../src/utils/storage';
import * as conduct from '../src/utils/conduct';
import { generateLeaderboard } from '../src/utils/leaderboard';
import { generateCompactPeriodMessage } from '../src/utils/zalo';
import * as sync from '../src/utils/cloudSync';
import * as merge from '../src/utils/syncMerge';

// localStorage tối thiểu cho Node; `limit` giả lập bộ nhớ đầy
class MemoryStorage {
  limit = Infinity;
  getItem(k: string) { return Object.hasOwn(this, k) ? (this as unknown as Record<string, string>)[k] : null; }
  setItem(k: string, v: string) {
    if (v.length > this.limit) throw new Error('QuotaExceededError');
    Object.defineProperty(this, k, { value: String(v), enumerable: true, configurable: true, writable: true });
  }
  removeItem(k: string) { delete (this as unknown as Record<string, string>)[k]; }
}
let ls: MemoryStorage;
beforeEach(() => {
  ls = new MemoryStorage();
  Object.defineProperty(ls, 'limit', { enumerable: false, writable: true, value: Infinity });
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
});

const stu = (id: string, name: string, more: Partial<Student> = {}): Student => ({
  id, stt: 1, name, gender: 'Nữ', dob: '2012-03-15', parentPhone: '0987654321', parentName: 'Mẹ', group: 'Tổ 2', notes: 'ghi chú', ...more,
});
const row = (name: string, more: Partial<ImportedStudent> = {}): ImportedStudent => ({ ...stu('moi_' + name + Math.random(), name), missing: [], ...more });
const rec = (id: string, studentId: string, studentName: string) => ({ id, studentId, studentName, pointsDeducted: 2 }) as ViolationRecord;
const file = (rows: Record<string, unknown>[], name = 'lop.xlsx') => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'A');
  return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], name);
};

test('nhập lại Excel giữ mã học sinh, ô trống không xóa thông tin cũ', () => {
  const cur = [stu('a', 'Nguyễn Văn An'), stu('b', 'Trần Bình')];
  const inc = [row(' nguyễn  văn an ', { parentPhone: '', notes: '', missing: ['parentPhone', 'notes'] }), row('Lê Mới')];
  const p = planImport(cur, inc, 'replace');
  const an = p.students.find(s => s.id === 'a')!;
  assert.equal(an.parentPhone, '0987654321');
  assert.equal(an.notes, 'ghi chú');
  assert.deepEqual([p.matched, p.added, p.absent.map(s => s.id)], [1, 1, ['b']]);
  assert.equal(p.students.length, 2);
  assert.equal(planImport(cur, inc, 'append').students.length, 3);
});

test('hai em trùng tên không bị gộp hay tráo', () => {
  const cur = [stu('a', 'An', { dob: '2012-01-01', stt: 1 }), stu('b', 'An', { dob: '2012-02-02', stt: 2 })];
  const p = planImport(cur, [row('An', { dob: '2012-02-02', stt: 1 }), row('An', { dob: '2012-01-01', stt: 2 })], 'replace');
  assert.deepEqual(p.students.map(s => [s.id, s.dob]), [['b', '2012-02-02'], ['a', '2012-01-01']]);
  // Khác ngày sinh: là em khác
  const q = planImport([cur[0]], [row('An', { dob: '2011-09-09' })], 'append');
  assert.deepEqual([q.matched, q.added, q.students.length], [0, 1, 2]);
  // Không có gì để phân biệt: không đoán
  const blank = { dob: '', parentPhone: '', missing: ['dob', 'parentPhone', 'stt', 'group'] as (keyof Student)[] };
  assert.equal(planImport(cur, [row('An', blank)], 'append').matched, 0);
});

test('nối lại lịch sử chỉ khi tên là duy nhất', () => {
  const p = planRelink([stu('a', 'An'), stu('b', 'Bình'), stu('c', 'Bình')], [rec('1', 'cu', 'an'), rec('2', 'cu', 'Bình'), rec('3', 'a', 'An'), rec('4', 'cu', 'Đã Chuyển')], []);
  assert.deepEqual(p.violations.map(r => r.studentId), ['a', 'cu', 'a', 'cu']);
  assert.deepEqual([p.fixed, p.leftover], [1, 2]);
});

test('đọc Excel: số 0 đầu, ngày sinh, tên phụ huynh, giới tính', async () => {
  const [a, b] = await parseStudentsFromExcel(file([
    { STT: 1, 'Họ và tên': 'An', 'Ngày sinh': 40983, 'SĐT Phụ huynh': 987654321, Tổ: 3 },
    { STT: 2, 'Họ và tên': 'Bình', 'Ngày sinh': '5/3/2012', 'SĐT Phụ huynh': '0912 345 678 / 0900000000', Tổ: 'Tổ 1' },
  ]));
  assert.deepEqual([a.parentPhone, a.dob, a.group, a.parentName], ['0987654321', '2012-03-15', 'Tổ 3', '']);
  assert.ok(a.missing.includes('gender') && a.missing.includes('parentName'));
  assert.deepEqual([b.parentPhone, b.dob], ['0912345678', '2012-03-05']);
  const [c] = await parseStudentsFromExcel(new File(['Họ tên phụ huynh,Họ và tên,Ngày sinh,Số điện thoại\nCô Lan,Chi,05/03/2012,0987654321'], 'x.csv'));
  assert.deepEqual([c.name, c.parentName, c.dob, c.parentPhone], ['Chi', 'Cô Lan', '2012-03-05', '0987654321']);
});

test('tiện ích nhỏ', () => {
  assert.equal(cleanPhoneNumber('+84 987 654 321'), '0987654321');
  assert.equal(cleanPhoneNumber('0987654321'), '0987654321');
  assert.ok(validateVietnamesePhone('0521234567').valid);
  assert.deepEqual(['2012', '15-3-2012', '2012-03-15T00:00', ''].map(normalizeDob), ['2012', '2012-03-15', '2012-03-15', '']);
  assert.equal(safeFileName('9/1'), '9-1');
  assert.ok(safeSheetName('Lop_' + 'a/'.repeat(40)).length <= 31);
  assert.match(getLastWeekRange().start, /^\d{4}-\d\d-\d\d$/);
});

const backup = (more: object = {}) => ({ classInfo: { className: '9/1' }, students: [stu('a', 'An')], violationRecords: [], ...more }) as unknown as AppBackupData;

test('phục hồi bản cũ không xóa phần bản đó không có', () => {
  store.saveBonusRecords([{ id: 'b1' }] as never);
  store.saveRecords([rec('1', 'a', 'An')]);
  assert.ok(store.restoreBackupPayload(backup()).success);
  assert.equal(store.getStoredBonusRecords().length, 1);
  assert.ok(store.getStoredCategories().length > 0);
  assert.equal(store.getStoredRecords().length, 0); // có trong file và rỗng
  assert.equal(store.restoreBackupPayload({ classInfo: {}, students: 'x' } as never).success, false);
});

test('hết bộ nhớ khi phục hồi: dữ liệu cũ y nguyên', () => {
  store.saveStudents([stu('a', 'An')]);
  store.saveClassInfo({ className: '8B' } as never);
  const before = JSON.stringify(store.dumpRaw());
  let warned = 0;
  window.addEventListener(store.SAVE_ERROR_EVENT, () => warned++);
  ls.limit = 5000;
  const many = Array.from({ length: 200 }, (_, i) => stu('x' + i, 'Em ' + i));
  assert.equal(store.restoreBackupPayload(backup({ students: many })).success, false);
  assert.equal(JSON.stringify(store.dumpRaw()), before);
  assert.equal(warned, 1);
});

test('dữ liệu hỏng được cất riêng, không bị mẫu ghi đè', () => {
  for (const bad of ['null', '{"a":1}', '[{"id":"a"']) {
    store.dumpRaw();
    localStorage.setItem('sochunhiem_students_v1', bad);
    assert.deepEqual(store.getStoredStudents(), []);
    assert.ok(Object.entries(store.dumpRaw()).some(([k, v]) => k.includes('__hong_') && v === bad));
    assert.ok(store.hasUnseenBrokenData());
  }
});

test('chỉ đọc thì không thay đổi dữ liệu đang lưu', () => {
  localStorage.setItem('sochunhiem_students_v1', JSON.stringify([stu('a', 'An', { parentPhone: '987654321', dob: '40983' })]));
  localStorage.setItem('sochunhiem_class_info_v1', '{"className":"9/1"}');
  const before = JSON.stringify(store.dumpRaw());
  store.createBackupPayload();
  assert.equal(store.isSampleOnly(), false);
  assert.equal(JSON.stringify(store.dumpRaw()), before);
});

test('đồng bộ: gửi đi đã mã hóa, không kèm khóa API, mã sai không đọc được', async () => {
  const code = sync.generateSyncCode();
  assert.equal(code.length, 12);
  const k = await sync.deriveKey(sync.normalizeSyncCode(sync.formatSyncCode(code).toLowerCase()));
  const data = merge.toSyncData(backup({ gatewayConfig: { apiKey: 'BIMAT' } }));
  assert.ok(!JSON.stringify(data).includes('BIMAT'));
  const box = await sync.seal(data, k.key);
  const wire = Buffer.from(box.data).toString('latin1') + k.id;
  for (const secret of ['0987654321', '"An"', code]) assert.ok(!wire.includes(secret));
  assert.deepEqual(await sync.unseal(box, k.key), data);
  await assert.rejects(sync.unseal(box, (await sync.deriveKey('AAAABBBBCCCC')).key));
});

const sd = (over: object) => ({ classInfo: { className: '9/1' }, students: [], violationRecords: [], bonusRecords: [], violationCategories: [], ...over }) as unknown as merge.SyncData;

test('gộp hai máy: thêm, sửa, xóa ở mỗi bên đều được giữ', () => {
  const base = sd({ students: [stu('a', 'An'), stu('b', 'Bình')], violationRecords: [vio('a', '2026-09-08', 2), vio('b', '2026-09-08', 3)] });
  const mine = sd({ students: [{ ...stu('a', 'An'), notes: 'lớp trưởng' }, stu('b', 'Bình')], violationRecords: [...base.violationRecords, vio('a', '2026-09-09', 5)] });
  const theirs = sd({ students: [{ ...stu('a', 'An'), parentPhone: '09' }, stu('b', 'Bình')], violationRecords: [vio('b', '2026-09-08', 3), vio('b', '2026-09-10', 1)] });
  const { data, conflicts } = merge.mergeSync(base, mine, theirs);
  assert.equal(conflicts, 0);
  assert.deepEqual([data.students[0].notes, data.students[0].parentPhone], ['lớp trưởng', '09']);
  assert.deepEqual(data.violationRecords.map(r => r.pointsDeducted).sort(), [1, 3, 5]); // lượt 2đ máy kia đã xóa
  assert.equal(merge.describeChange(base, theirs), 'thêm 1 lượt lỗi, xóa 1 lượt lỗi, sửa 1 học sinh');
});

test('gộp hai máy: một bên xóa một bên sửa thì giữ; cùng sửa một ô thì theo máy đang bấm', () => {
  const base = sd({ students: [stu('a', 'An'), stu('b', 'B')] });
  const r = merge.mergeSync(base, sd({ students: [stu('a', 'An 1')] }), sd({ students: [stu('a', 'An 2'), stu('b', 'B sửa')] }));
  assert.deepEqual([r.data.students.map(s => s.name), r.conflicts], [['An 1', 'B sửa'], 1]);
});

test('gộp hai máy: cả hai cùng chốt mức thì giữ đủ lịch sử theo thời gian', () => {
  const d = (level: string, decidedAt: string) => ({ level, decidedAt });
  const c = (...x: object[]) => sd({ conduct: { thresholds: {}, weekOverrides: {}, decisions: { k: x } } });
  const r = merge.mergeSync(c(d('Khá', '1')), c(d('Khá', '1'), d('Tốt', '3')), c(d('Khá', '1'), d('Đạt', '2')));
  assert.deepEqual(r.data.conduct!.decisions.k.map(x => x.level), ['Khá', 'Đạt', 'Tốt']);
  const first = merge.mergeSync(sd({}), c(d('Tốt', '3')), c(d('Đạt', '2')));
  assert.equal(first.data.conduct!.decisions.k.length, 2);
});

test('gộp ngẫu nhiên 3 máy 300 lượt: mọi máy ra cùng kết quả, không mất hay sống lại lượt nào', () => {
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let cloud = sd({});
  const alive = new Set<string>();
  const dev = [0, 1, 2].map(() => ({ base: cloud, data: cloud }));
  for (let i = 0; i < 300; i++) {
    const m = dev[rnd(3)];
    const list = m.data.violationRecords;
    const gone = list.length && rnd(3) === 0 ? list[rnd(list.length)].id : '';
    if (gone) alive.delete(gone);
    else alive.add('r' + i);
    m.data = { ...m.data, violationRecords: gone ? list.filter(r => r.id !== gone) : [...list, { ...vio('a', '2026-09-08', 1), id: 'r' + i }] };
    if (rnd(4) === 0) {
      m.data = merge.mergeSync(m.base, m.data, cloud).data;
      m.base = cloud = m.data;
    }
  }
  for (const m of [...dev, ...dev]) m.base = m.data = cloud = merge.mergeSync(m.base, m.data, cloud).data;
  for (const m of dev) assert.deepEqual(m.data.violationRecords.map(r => r.id).sort(), [...alive].sort());
});

test('xóa quá nhiều thì phải hỏi lại, xóa lẻ thì không', () => {
  const rs = (n: number) => Array.from({ length: n }, (_, i) => vio('s' + i, '2026-09-08', 1));
  const from = sd({ students: [1, 2, 3, 4].map(i => stu('s' + i, 'x')), violationRecords: rs(100) });
  assert.equal(merge.massDeletion(from, { ...from, violationRecords: rs(95), students: from.students.slice(1) }), null);
  assert.match(merge.massDeletion(from, { ...from, violationRecords: [] })!, /100 lượt/);
  assert.match(merge.massDeletion(from, sd({}))!, /4 học sinh/);
});

// ---- Xếp loại: trung bình các tuần
const NOW = new Date(2027, 0, 10); // Chủ nhật 10/01/2027
const hk1 = () => conduct.getPeriod('hk1', { now: NOW });
const vio = (studentId: string, date: string, points: number, categoryId = 'cat_1') =>
  ({ id: studentId + date + points, studentId, studentName: '', categoryId, categoryName: categoryId, pointsDeducted: points, date }) as ViolationRecord;
const bon = (studentId: string, date: string, points: number) => ({ id: 'b' + studentId + date, studentId, studentName: '', pointsAdded: points, date }) as never;
const ctx = (records: ViolationRecord[], bonusRecords: never[] = [], c = store.DEFAULT_CONDUCT) =>
  ({ classInfo: { ...store.DEFAULT_CLASS_INFO, initialScore: 100 }, categories: store.DEFAULT_VIOLATION_CATEGORIES, records, bonusRecords, conduct: c });
const weeks = () => hk1().weeks!;

test('chia tuần theo ngày thứ Năm, không trùng, không sót', () => {
  assert.equal(conduct.mondayOf('2027-01-10'), '2027-01-04');
  assert.equal(weeks()[0], '2026-08-31');
  assert.equal(weeks().at(-1), '2027-01-04'); // không tính tuần chưa tới
  const months = [-4, -3, -2, -1, 0].flatMap(monthOffset => conduct.getPeriod('month', { now: NOW, monthOffset }).weeks!);
  assert.deepEqual(months, weeks());
  const year = conduct.getPeriod('year', { now: new Date(2027, 5, 1) }).weeks!;
  assert.deepEqual(year, [...conduct.getPeriod('hk1', { now: new Date(2027, 5, 1) }).weeks!, ...conduct.getPeriod('hk2', { now: new Date(2027, 5, 1) }).weeks!]);
});

test('học kì lấy trung bình tuần, tháng/tuần không cộng dồn lỗi vào một thang 100', () => {
  const rs = weeks().map(w => vio('a', w, 2));
  const [a, b] = conduct.summarizeClass([stu('a', 'A'), stu('b', 'B')], hk1(), ctx(rs, [bon('a', weeks()[0], 1), bon('b', weeks()[1], 5)]));
  assert.equal(a.period!.weeks.length, 19);
  assert.equal(a.period!.total, 19 * 98 + 1);
  assert.equal(a.currentScore, conduct.round2((19 * 98 + 1) / 19));
  assert.deepEqual([a.rank, b.rank, b.currentScore], ['Tốt', 'Tốt', 100]);
  assert.equal(b.period!.total, 19 * 100 + 5); // tổng cộng dồn vượt 100 mỗi tuần, trung bình thì không
  // Tuần: như cũ
  const [w] = conduct.summarizeClass([stu('a', 'A')], conduct.getPeriod('week', { now: NOW }), ctx(rs));
  assert.deepEqual([w.currentScore, w.rank, w.period], [98, 'Tốt', undefined]);
});

test('tuần nghỉ không tính, giáo viên bật/tắt được, em vào muộn không thiệt', () => {
  const [w0, w1, w2] = weeks();
  const rs = [vio('a', w0, 10, 'x'), vio('a', w2, 4)];
  const run = (c = store.DEFAULT_CONDUCT) => conduct.summarizeClass([stu('a', 'A'), stu('m', 'Muộn', { joinedDate: w2 })], hk1(), ctx(rs, [], c));
  assert.equal(run()[0].currentScore, 93);
  assert.deepEqual([run()[1].currentScore, run()[1].period!.weeks.length], [100, 1]);
  assert.equal(run({ ...store.DEFAULT_CONDUCT, weekOverrides: { [w1]: true, [w0]: false } })[0].currentScore, 98);
  const [none] = conduct.summarizeClass([stu('a', 'A')], hk1(), ctx([]));
  assert.deepEqual([none.rank, none.period!.suggested], [conduct.NO_DATA, null]);
});

test('lỗi nặng và thiếu minh chứng: không gợi ý Tốt, có cảnh báo', () => {
  const ws = weeks();
  const others = ws.map(w => vio('z', w, 1));
  const both = conduct.summarizeClass([stu('a', 'A'), stu('b', 'B')], hk1(), ctx([...others, vio('a', ws[9], 20, 'cat_14'), vio('a', ws[9], 20, 'cat_14')], [bon('a', ws[0], 2)]));
  assert.ok(both[0].currentScore > 97);
  assert.equal(both[0].rank, 'Khá');
  assert.equal(both[0].period!.reasons.length, 2);
  assert.match(both[1].period!.reasons[0], /minh chứng/);
  assert.equal(both[1].rank, 'Khá');
  const off = { ...store.DEFAULT_CONDUCT, thresholds: { ...store.DEFAULT_CONDUCT.thresholds, goodNeedsBonus: false } };
  assert.equal(conduct.summarizeClass([stu('b', 'B')], hk1(), ctx(others, [], off))[0].rank, 'Tốt');
});

test('mức giáo viên chốt được ưu tiên; tin cho phụ huynh ghi rõ dự kiến', () => {
  const rs = weeks().map(w => vio('a', w, 2));
  const c = { ...store.DEFAULT_CONDUCT, decisions: { '2026-2027|HK1|a': [{ level: 'Đạt', decidedAt: '' }, { level: 'Khá', decidedAt: '' }] } } as typeof store.DEFAULT_CONDUCT;
  const [before] = conduct.summarizeClass([stu('a', 'A')], hk1(), ctx(rs));
  const [after] = conduct.summarizeClass([stu('a', 'A')], hk1(), ctx(rs, [], c));
  assert.deepEqual([after.rank, after.period!.isFinal], ['Khá', true]);
  const info = ctx([]).classInfo;
  assert.match(generateCompactPeriodMessage(before, info, 'HK1'), /trung bình: 98\/100 \(19 tuần\) - Xếp loại: Khá \(dự kiến\)/);
  assert.ok(!generateCompactPeriodMessage(after, info, 'HK1').includes('dự kiến'));
});

test('cả năm ghép hai học kì theo Điều 8', () => {
  const L = conduct.CONDUCT_LEVELS;
  assert.deepEqual(L.map(h2 => L.map(h1 => conduct.combineYear(h1, h2))), [
    ['Tốt', 'Tốt', 'Khá', 'Khá'],
    ['Khá', 'Khá', 'Khá', 'Đạt'],
    ['Khá', 'Đạt', 'Đạt', 'Đạt'],
    ['Chưa đạt', 'Chưa đạt', 'Chưa đạt', 'Chưa đạt'],
  ]);
  const now = new Date(2027, 5, 1);
  const list = conduct.summarizeClass([stu('a', 'A')], conduct.getPeriod('year', { now }), ctx([vio('a', '2026-10-06', 2), vio('a', '2027-03-02', 20, 'x')], [bon('a', '2026-10-06', 1)]), now);
  assert.deepEqual([list[0].period!.terms, list[0].rank], [{ hk1: 'Tốt', hk2: 'Đạt' }, 'Khá']);
});

test('xếp hạng kỳ dài theo tổng cộng dồn, được vượt 100 mỗi tuần', () => {
  const w0 = weeks()[0];
  const rs = weeks().slice(0, 5).map(w => vio('z', w, 1)); // 5 tuần có chấm
  const list = conduct.summarizeClass([stu('thu', 'Thư'), stu('hong', 'Hồng'), stu('quynh', 'Quỳnh')], hk1(),
    ctx([...rs, vio('hong', w0, 2), vio('quynh', w0, 3)], [bon('thu', w0, 6), bon('hong', weeks()[1], 12), bon('quynh', weeks()[1], 11)]));
  assert.deepEqual(generateLeaderboard(list).entries.map(e => [e.summary.student.id, e.totalScore]), [['hong', 510], ['quynh', 508], ['thu', 506]]);
  assert.equal(list[1].currentScore, 99.6); // trung bình để xếp loại vẫn tối đa 100 mỗi tuần
});

test('mức đã chốt nằm trong bản sao lưu; bản cũ không có thì giữ nguyên', () => {
  const c = { ...store.DEFAULT_CONDUCT, decisions: { k: [{ level: 'Tốt' as const, decidedAt: '' }] } };
  store.saveConduct(c);
  const file = store.createBackupPayload();
  assert.ok(store.restoreBackupPayload(backup()).success);
  assert.deepEqual(store.getStoredConduct(), c);
  store.saveConduct(store.DEFAULT_CONDUCT);
  store.restoreBackupPayload(file);
  assert.deepEqual(store.getStoredConduct(), c);
});
