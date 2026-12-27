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
import * as sync from '../src/utils/cloudSync';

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

test('đồng bộ: gửi đi đã mã hóa, không kèm khóa API, nhận về đúng', async () => {
  const sent: { url: string; body: string }[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      sent.push({ url, body: String(init.body) });
      return new Response('{}');
    }
    return new Response(sent.filter(s => url.startsWith(s.url)).map(s => JSON.stringify({ message: s.body })).join('\n'));
  }) as typeof fetch;
  const code = sync.generateSyncCode();
  assert.equal(code.length, 12);
  assert.ok((await sync.uploadToCloudSync(backup({ gatewayConfig: { apiKey: 'BIMAT' } }), code)).success);
  const wire = sent[0].url + sent[0].body;
  for (const secret of ['0987654321', '"An"', 'BIMAT', code]) assert.ok(!wire.includes(secret));
  const got = await sync.downloadFromCloudSync(sync.formatSyncCode(code).toLowerCase());
  assert.equal(got.data?.students[0].name, 'An');
  assert.equal(got.data?.gatewayConfig, undefined);
  assert.equal((await sync.downloadFromCloudSync('AAAABBBBCCCC')).success, false);
});
