import React, { useEffect, useState } from 'react';
import {
  ClassInfo,
  Student,
  ViolationCategory,
  ViolationRecord,
  BonusCategory,
  BonusRecord,
  StudentViolationSummary,
  GatewayConfig,
  FailedDispatchRecord,
  ConductData
} from './types';
import {
  getStoredClassInfo,
  saveClassInfo,
  getStoredStudents,
  saveStudents,
  getStoredCategories,
  saveCategories,
  getStoredRecords,
  saveRecords,
  getStoredBonusCategories,
  saveBonusCategories,
  getStoredBonusRecords,
  saveBonusRecords,
  getStoredGatewayConfig,
  saveGatewayConfig,
  getStoredFailedDispatches,
  addFailedDispatches,
  clearFailedDispatches,
  isSampleOnly,
  hasUnseenBrokenData,
  markBrokenDataSeen,
  SAVE_ERROR_EVENT,
  getStoredConduct,
  saveConduct
} from './utils/storage';
import { daysSinceFileBackup, downloadBackupFile, protectBefore, takeSnapshot } from './utils/safety';
import { getPeriod } from './utils/conduct';
import { ImportedStudent, planImport, planRelink } from './utils/students';
import { getSemester2Range, getTodayDateString } from './utils/date';

import { Navbar } from './components/Navbar';
import { BottomNav, TabType } from './components/BottomNav';
import { Toast, ToastMessage } from './components/Toast';
import { SafetyBanner } from './components/SafetyBanner';

import { StudentModal } from './components/StudentModal';
import { ExcelImportModal } from './components/ExcelImportModal';
import { ViolationCategoryModal } from './components/ViolationCategoryModal';
import { BonusCategoryModal } from './components/BonusCategoryModal';
import { SendZaloModal } from './components/SendZaloModal';
import { BulkSendModal, BulkSendTarget } from './components/BulkSendModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { SyncBanner } from './components/SyncBanner';
import { useSync } from './utils/useSync';
import { PullMode } from './utils/syncEngine';

import { OverviewView } from './views/OverviewView';
import { CheckinView } from './views/CheckinView';
import { StudentsView } from './views/StudentsView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';

export const App: React.FC = () => {
  // Master State
  const [classInfo, setClassInfo] = useState<ClassInfo>(getStoredClassInfo);
  const [students, setStudents] = useState<Student[]>(getStoredStudents);
  const [categories, setCategories] = useState<ViolationCategory[]>(getStoredCategories);
  const [records, setRecords] = useState<ViolationRecord[]>(getStoredRecords);
  const [bonusCategories, setBonusCategories] = useState<BonusCategory[]>(getStoredBonusCategories);
  const [bonusRecords, setBonusRecords] = useState<BonusRecord[]>(getStoredBonusRecords);
  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfig>(getStoredGatewayConfig);
  const [failedDispatches, setFailedDispatches] = useState<FailedDispatchRecord[]>(getStoredFailedDispatches);

  const [conduct, setConduct] = useState<ConductData>(getStoredConduct);
  const conductContext = { classInfo, categories, records, bonusRecords, conduct };
  const handleConductChange = (next: ConductData) => {
    if (saveConduct(next)) setConduct(next);
  };

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const [isExcelImportOpen, setIsExcelImportOpen] = useState(false);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ViolationCategory | null>(null);

  const [isBonusCategoryModalOpen, setIsBonusCategoryModalOpen] = useState(false);
  const [editingBonusCategory, setEditingBonusCategory] = useState<BonusCategory | null>(null);

  const [isSendZaloOpen, setIsSendZaloOpen] = useState(false);
  const [selectedSummaryForZalo, setSelectedSummaryForZalo] = useState<StudentViolationSummary | null>(null);
  const [timePeriodLabelForZalo, setTimePeriodLabelForZalo] = useState<string>('');

  // Bulk Send Modal state
  const [isBulkSendOpen, setIsBulkSendOpen] = useState(false);
  const [bulkSendTargets, setBulkSendTargets] = useState<BulkSendTarget[]>([]);
  const [bulkSendTitle, setBulkSendTitle] = useState('');
  const [bulkSendSubtitle, setBulkSendSubtitle] = useState('');
  const [bulkSendType, setBulkSendType] = useState<'daily' | 'period'>('daily');
  const [bulkSendPeriodLabel, setBulkSendPeriodLabel] = useState<string>('');
  const [bulkSendInitialMode, setBulkSendInitialMode] = useState<'group' | 'individual' | 'zaloweb'>('group');

  // Cloud Sync Modal state
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState(false);

  // Toast Helper
  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type }]);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const [daysSinceBackup, setDaysSinceBackup] = useState<number | null>(daysSinceFileBackup);

  const [hasBrokenData, setHasBrokenData] = useState(hasUnseenBrokenData);

  const handleDownloadBackup = () => {
    downloadBackupFile();
    setDaysSinceBackup(daysSinceFileBackup());
    addToast('Đã tạo file sao lưu (.json). Hãy gửi file vào Zalo "Cloud của tôi" hoặc Google Drive để giữ lâu dài.', 'success');
  };

  useEffect(() => {
    // Không lưu được thì phải biết ngay, vì tắt app là mất
    const onSaveError = () =>
      alert('⚠️ CHƯA LƯU ĐƯỢC! Bộ nhớ trình duyệt đã đầy.\n\nHãy vào Cài đặt ➔ Sao lưu dữ liệu ra file ngay, và chưa đóng ứng dụng.');
    // App đang mở ở tab khác vừa lưu: nạp lại, kẻo tab này ghi đè bằng dữ liệu cũ
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith('sochunhiem_')) handleReloadAllData();
    };
    window.addEventListener(SAVE_ERROR_EVENT, onSaveError);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SAVE_ERROR_EVENT, onSaveError);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Student Actions
  const handleSaveStudent = (savedStudent: Student) => {
    setStudents(prev => {
      let updated: Student[];
      const exists = prev.some(s => s.id === savedStudent.id);
      if (exists) {
        updated = prev.map(s => s.id === savedStudent.id ? savedStudent : s);
        addToast(`Đã cập nhật thông tin học sinh ${savedStudent.name}!`, 'success');
      } else {
        updated = [...prev, savedStudent];
        addToast(`Đã thêm học sinh ${savedStudent.name} vào lớp!`, 'success');
      }
      updated.sort((a, b) => a.stt - b.stt);
      saveStudents(updated);
      return updated;
    });
  };

  const handleDeleteStudent = async (id: string) => {
    if (!(await takeSnapshot('Trước khi xóa một học sinh'))) {
      addToast('Không tạo được bản sao lưu nên chưa xóa. Hãy tải file sao lưu trước!', 'error');
      return;
    }
    setStudents(prev => {
      const updated = prev.filter(s => s.id !== id);
      saveStudents(updated);
      return updated;
    });
    addToast('Đã xóa học sinh khỏi lớp', 'info');
  };

  const handleImportStudents = async (newStudents: ImportedStudent[], mode: 'replace' | 'append') => {
    if (!(await protectBefore('Trước khi nhập Excel'))) return;
    setDaysSinceBackup(daysSinceFileBackup());
    const plan = planImport(getStoredStudents(), newStudents, mode);
    if (!saveStudents(plan.students)) return;
    setStudents(plan.students);
    addToast(`Đã nhập: ${plan.matched} em cập nhật (giữ nguyên lịch sử), ${plan.added} em mới. Lớp có ${plan.students.length} em.`, 'success');
  };

  // Nối lại các lượt chấm bị mất liên kết do nhập Excel ở bản cũ
  const relink = planRelink(students, records, bonusRecords);
  const handleRelink = async () => {
    const shown = relink.names.slice(0, 15).join(', ') + (relink.names.length > 15 ? ` và ${relink.names.length - 15} em khác` : '');
    if (
      !confirm(
        `Nối ${relink.fixed} lượt chấm về cho ${relink.names.length} em theo đúng họ tên:\n${shown}\n\n` +
          (relink.leftover > 0 ? `${relink.leftover} lượt khác của em không còn trong lớp hoặc trùng tên sẽ được giữ nguyên.\n\n` : '') +
          'Ứng dụng sẽ sao lưu trước. Điểm của các em này sẽ thay đổi vì lỗi cũ được tính lại. Tiếp tục?'
      )
    ) {
      return;
    }
    if (!(await protectBefore('Trước khi nối lại lịch sử'))) return;
    setDaysSinceBackup(daysSinceFileBackup());
    const plan = planRelink(getStoredStudents(), getStoredRecords(), getStoredBonusRecords());
    if (!saveRecords(plan.violations) || !saveBonusRecords(plan.bonuses)) return;
    setRecords(plan.violations);
    setBonusRecords(plan.bonuses);
    addToast(`Đã nối lại ${plan.fixed} lượt chấm!`, 'success');
  };

  // Category Actions
  const handleSaveCategory = (savedCategory: ViolationCategory) => {
    setCategories(prev => {
      let updated: ViolationCategory[];
      const exists = prev.some(c => c.id === savedCategory.id);
      if (exists) {
        updated = prev.map(c => c.id === savedCategory.id ? savedCategory : c);
        addToast(`Đã cập nhật lỗi "${savedCategory.name}"!`, 'success');
      } else {
        updated = [...prev, savedCategory];
        addToast(`Đã thêm lỗi mới "${savedCategory.name}" (-${savedCategory.pointsDeducted}đ)!`, 'success');
      }
      saveCategories(updated);
      return updated;
    });
  };

  const handleDeleteCategory = (id: string) => {
    setCategories(prev => {
      const updated = prev.filter(c => c.id !== id);
      saveCategories(updated);
      return updated;
    });
  };

  // Bonus Category Actions
  const handleSaveBonusCategory = (savedCategory: BonusCategory) => {
    setBonusCategories(prev => {
      let updated: BonusCategory[];
      const exists = prev.some(c => c.id === savedCategory.id);
      if (exists) {
        updated = prev.map(c => c.id === savedCategory.id ? savedCategory : c);
        addToast(`Đã cập nhật hạng mục điểm cộng "${savedCategory.name}"!`, 'success');
      } else {
        updated = [...prev, savedCategory];
        addToast(`Đã thêm hạng mục điểm cộng mới "${savedCategory.name}" (+${savedCategory.pointsAdded}đ)!`, 'success');
      }
      saveBonusCategories(updated);
      return updated;
    });
  };

  const handleDeleteBonusCategory = (id: string) => {
    setBonusCategories(prev => {
      const updated = prev.filter(c => c.id !== id);
      saveBonusCategories(updated);
      return updated;
    });
  };

  // Violation Records Actions
  const handleSaveRecords = (newRecords: ViolationRecord[]) => {
    setRecords(prev => {
      const updated = [...prev, ...newRecords];
      saveRecords(updated);
      return updated;
    });
  };

  const handleDeleteRecord = (id: string) => {
    setRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveRecords(updated);
      return updated;
    });
  };

  // Bonus Records Actions
  const handleSaveBonusRecords = (newRecords: BonusRecord[]) => {
    setBonusRecords(prev => {
      const updated = [...prev, ...newRecords];
      saveBonusRecords(updated);
      return updated;
    });
  };

  const handleDeleteBonusRecord = (id: string) => {
    setBonusRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveBonusRecords(updated);
      return updated;
    });
  };

  // Class Info Actions
  const handleSaveClassInfo = (newInfo: ClassInfo) => {
    setClassInfo(newInfo);
    saveClassInfo(newInfo);
  };

  // Gateway Config Actions
  const handleSaveGatewayConfig = (config: GatewayConfig) => {
    setGatewayConfig(config);
    saveGatewayConfig(config);
  };

  // Failed Dispatches Actions
  const handleSaveFailedRecords = (failedList: FailedDispatchRecord[]) => {
    addFailedDispatches(failedList);
    setFailedDispatches(getStoredFailedDispatches());
  };

  const handleClearFailedDispatches = () => {
    clearFailedDispatches();
    setFailedDispatches([]);
  };

  // Reload all from storage
  const handleReloadAllData = () => {
    setClassInfo(getStoredClassInfo());
    setStudents(getStoredStudents());
    setCategories(getStoredCategories());
    setRecords(getStoredRecords());
    setBonusCategories(getStoredBonusCategories());
    setBonusRecords(getStoredBonusRecords());
    setGatewayConfig(getStoredGatewayConfig());
    setConduct(getStoredConduct());
    setFailedDispatches(getStoredFailedDispatches());
  };

  const sync = useSync(handleReloadAllData);
  const handleSyncUpdate = async (mode: PullMode = 'merge') => {
    const res = await sync.update(mode);
    if (!res.ok) {
      addToast(res.message, 'error');
      return;
    }
    addToast(
      `Đã cập nhật: ${res.summary || 'không có gì khác'}.` +
        (res.conflicts ? ` Có ${res.conflicts} chỗ hai máy cùng sửa, đã giữ theo máy này.` : ''),
      'success'
    );
  };

  // Open Zalo Modal for single student
  const handleOpenSendZalo = (summary: StudentViolationSummary, timePeriodLabel: string) => {
    setSelectedSummaryForZalo(summary);
    setTimePeriodLabelForZalo(timePeriodLabel);
    setIsSendZaloOpen(true);
  };

  // Open Bulk Send Modal
  const handleOpenBulkSend = (
    targets: BulkSendTarget[],
    title: string,
    subtitle: string,
    sendType: 'daily' | 'period' = 'daily',
    periodLabel: string = '',
    initialMode: 'group' | 'individual' | 'zaloweb' = 'group'
  ) => {
    setBulkSendTargets(targets);
    setBulkSendTitle(title);
    setBulkSendSubtitle(subtitle);
    setBulkSendType(sendType);
    setBulkSendPeriodLabel(periodLabel);
    setBulkSendInitialMode(initialMode);
    setIsBulkSendOpen(true);
  };

  // Calculate today's violations count for badge on BottomNav
  const todayStr = getTodayDateString();
  const todayViolationCount = records.filter(r => r.date === todayStr).length;
  const todayBonusCount = bonusRecords.filter(r => r.date === todayStr).length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col antialiased selection:bg-blue-200">
      {/* Top Mobile Navbar */}
      <Navbar
        classInfo={classInfo}
        activeTab={activeTab}
        onOpenCloudSync={() => setIsCloudSyncOpen(true)}
        syncStatus={sync.status}
      />
      <SyncBanner status={sync.status} busy={sync.busy} onUpdate={() => handleSyncUpdate()} onOpen={() => setIsCloudSyncOpen(true)} />

      {/* Main View Container */}
      <main className="flex-1 w-full max-w-md mx-auto">
        {activeTab === 'overview' && (
          <SafetyBanner
            hasBrokenData={hasBrokenData}
            onBrokenSeen={() => {
              markBrokenDataSeen();
              setHasBrokenData(false);
            }}
            needBackup={!isSampleOnly() && (daysSinceBackup === null || daysSinceBackup >= 14)}
            daysSinceBackup={daysSinceBackup}
            relinkCount={relink.fixed}
            onBackup={handleDownloadBackup}
            onRelink={handleRelink}
          />
        )}

        {activeTab === 'overview' && (
          <OverviewView
            students={students}
            records={records}
            bonusRecords={bonusRecords}
            categories={categories}
            classInfo={classInfo}
            onChangeTab={setActiveTab}
          />
        )}

        {activeTab === 'checkin' && (
          <CheckinView
            students={students}
            categories={categories}
            records={records}
            bonusCategories={bonusCategories}
            bonusRecords={bonusRecords}
            classInfo={classInfo}
            onSaveRecords={handleSaveRecords}
            onDeleteRecord={handleDeleteRecord}
            onSaveBonusRecords={handleSaveBonusRecords}
            onDeleteBonusRecord={handleDeleteBonusRecord}
            onOpenCategoryModal={() => {
              setEditingCategory(null);
              setIsCategoryModalOpen(true);
            }}
            onOpenBonusCategoryModal={() => {
              setEditingBonusCategory(null);
              setIsBonusCategoryModalOpen(true);
            }}
            onOpenBulkSend={handleOpenBulkSend}
            onToast={addToast}
          />
        )}

        {activeTab === 'students' && (
          <StudentsView
            students={students}
            records={records}
            bonusRecords={bonusRecords}
            classInfo={classInfo}
            conductContext={conductContext}
            termPeriod={getPeriod(getTodayDateString() >= getSemester2Range().start ? 'hk2' : 'hk1')}
            onOpenAddModal={() => {
              setEditingStudent(null);
              setIsStudentModalOpen(true);
            }}
            onOpenEditModal={(student) => {
              setEditingStudent(student);
              setIsStudentModalOpen(true);
            }}
            onDeleteStudent={handleDeleteStudent}
            onOpenExcelImportModal={() => setIsExcelImportOpen(true)}
            onToast={addToast}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            students={students}
            classInfo={classInfo}
            conductContext={conductContext}
            onConductChange={handleConductChange}
            onOpenSendZalo={handleOpenSendZalo}
            onOpenBulkSend={handleOpenBulkSend}
            onToast={addToast}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            classInfo={classInfo}
            categories={categories}
            bonusCategories={bonusCategories}
            gatewayConfig={gatewayConfig}
            failedDispatches={failedDispatches}
            onSaveClassInfo={handleSaveClassInfo}
            onSaveGatewayConfig={handleSaveGatewayConfig}
            onClearFailedDispatches={handleClearFailedDispatches}
            onOpenAddCategory={() => {
              setEditingCategory(null);
              setIsCategoryModalOpen(true);
            }}
            onOpenEditCategory={(cat) => {
              setEditingCategory(cat);
              setIsCategoryModalOpen(true);
            }}
            onDeleteCategory={handleDeleteCategory}
            onOpenAddBonusCategory={() => {
              setEditingBonusCategory(null);
              setIsBonusCategoryModalOpen(true);
            }}
            onOpenEditBonusCategory={(cat) => {
              setEditingBonusCategory(cat);
              setIsBonusCategoryModalOpen(true);
            }}
            onDeleteBonusCategory={handleDeleteBonusCategory}
            onReloadAllData={handleReloadAllData}
            onDownloadBackup={handleDownloadBackup}
            onOpenCloudSync={() => setIsCloudSyncOpen(true)}
            onToast={addToast}
          />
        )}
      </main>

      {/* Bottom Mobile Tab Bar */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        todayViolationCount={todayViolationCount}
        todayBonusCount={todayBonusCount}
      />

      {/* Modals & Dialogs */}
      <StudentModal
        isOpen={isStudentModalOpen}
        onClose={() => setIsStudentModalOpen(false)}
        onSave={handleSaveStudent}
        editingStudent={editingStudent}
        nextStt={students.reduce((max, s) => Math.max(max, s.stt), 0) + 1}
      />

      <ExcelImportModal
        isOpen={isExcelImportOpen}
        onClose={() => setIsExcelImportOpen(false)}
        onImport={handleImportStudents}
        currentStudents={students}
        records={records}
        bonusRecords={bonusRecords}
      />

      <ViolationCategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onSave={handleSaveCategory}
        onDelete={handleDeleteCategory}
        editingCategory={editingCategory}
      />

      <BonusCategoryModal
        isOpen={isBonusCategoryModalOpen}
        onClose={() => setIsBonusCategoryModalOpen(false)}
        onSave={handleSaveBonusCategory}
        onDelete={handleDeleteBonusCategory}
        editingCategory={editingBonusCategory}
      />

      <SendZaloModal
        isOpen={isSendZaloOpen}
        onClose={() => setIsSendZaloOpen(false)}
        summary={selectedSummaryForZalo}
        classInfo={classInfo}
        timePeriodLabel={timePeriodLabelForZalo}
        onToast={addToast}
      />

      <BulkSendModal
        isOpen={isBulkSendOpen}
        onClose={() => setIsBulkSendOpen(false)}
        title={bulkSendTitle}
        subtitle={bulkSendSubtitle}
        targets={bulkSendTargets}
        className={classInfo.className}
        sendType={bulkSendType}
        periodLabel={bulkSendPeriodLabel}
        initialMode={bulkSendInitialMode}
        gatewayConfig={gatewayConfig}
        onSaveFailedRecords={handleSaveFailedRecords}
        onToast={addToast}
      />

      <CloudSyncModal
        isOpen={isCloudSyncOpen}
        onClose={() => setIsCloudSyncOpen(false)}
        sync={sync}
        onUpdate={handleSyncUpdate}
        onReload={handleReloadAllData}
        onDownloadBackup={handleDownloadBackup}
        onToast={addToast}
      />

      {/* Floating Notifications */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
