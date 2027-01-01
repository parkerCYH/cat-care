const zh = {
  visit: {
    newTitle: "記一次就醫",
    addButton: "記就醫",
    date: "看診日期",
    hospital: "醫院",
    reason: "看診原因",
    advice: "獸醫說的話和調整",
    medication: "用藥",
    nextVisit: "下次回診日",
    bloodworkLink: "連到驗血紀錄",
    noBloodworkLink: "不連結",
    optional: "選填,之後可以再補",
    editTitle: "編輯就醫紀錄",
    loadFailed: "就醫紀錄載入失敗",
    backToHistory: "回歷史紀錄",
    recordedBy: "記錄者",
    empty: "未填",
    rowFallback: "就醫",
    cardTitle: "就醫紀錄",
    lastVisit: "上次看診",
    noVisit: "還沒有就醫紀錄",
    deleteTitle: "刪除這筆就醫紀錄?",
    notFound: "找不到這筆就醫紀錄",
    errors: { dateRequired: "請選擇看診日期", dateInFuture: "看診日期不能晚於今天", nextBeforeDate: "下次回診日不能早於看診日期" },
  },
};

const en: typeof zh = {
  visit: {
    newTitle: "Log a vet visit",
    addButton: "Vet visit",
    date: "Visit date",
    hospital: "Clinic",
    reason: "Reason",
    advice: "Vet's notes and changes",
    medication: "Medication",
    nextVisit: "Next visit",
    bloodworkLink: "Link a blood test",
    noBloodworkLink: "None",
    optional: "Optional, you can add it later",
    editTitle: "Edit vet visit",
    loadFailed: "Could not load vet visits",
    backToHistory: "Back to history",
    recordedBy: "Recorded by",
    empty: "Not filled in",
    rowFallback: "Vet visit",
    cardTitle: "Vet visits",
    lastVisit: "Last visit",
    noVisit: "No vet visits yet",
    deleteTitle: "Delete this vet visit?",
    notFound: "Vet visit not found",
    errors: { dateRequired: "Please choose the visit date", dateInFuture: "The visit date cannot be in the future", nextBeforeDate: "The next visit cannot be before the visit date" },
  },
};

export type VisitError = keyof typeof zh.visit.errors;

export const visit = { zh, en };
