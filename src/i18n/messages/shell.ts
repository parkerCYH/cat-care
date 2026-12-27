const zh = {
  nav: {
    home: "首頁",
    history: "歷史紀錄",
    chat: "聊天",
    cats: "貓咪管理",
  },
  layout: {
    openMenu: "開啟選單",
    switchCat: "切換貓咪",
    closeMenu: "關閉選單",
    signOut: "登出",
    signOutFailed: "登出失敗,請再試一次",
    guestNotice: "示範模式,紀錄只存在這個瀏覽器",
    guestBackToLogin: "回到登入",
  },
  settings: {
    title: "系統設定",
    language: "語言",
    close: "關閉",
    restoreDemo: "恢復成原本的示範資料",
    restoreDemoDescription: "目前的示範紀錄與貓咪會全部換回原本的內容。",
  },
  loginRequired: {
    title: "登入後才能用",
    close: "知道了",
  },
  confirmDialog: {
    confirm: "確定",
    cancel: "取消",
  },
  retry: {
    clickToRetry: "點擊重試",
    retry: "重試",
    retrying: "重試中…",
  },
  pwaUpdate: {
    title: "有新版本可以更新",
    description: "重新整理即可套用最新版本",
    update: "立即更新",
    updating: "更新中…",
    later: "稍後",
  },
  notFound: {
    message: "找不到頁面",
  },
};

const en: typeof zh = {
  nav: {
    home: "Home",
    history: "History",
    chat: "Chat",
    cats: "Cats",
  },
  layout: {
    openMenu: "Open menu",
    switchCat: "Switch cat",
    closeMenu: "Close menu",
    signOut: "Sign out",
    signOutFailed: "Sign-out failed. Please try again.",
    guestNotice: "Demo mode. Records stay in this browser only.",
    guestBackToLogin: "Back to sign in",
  },
  settings: {
    title: "Settings",
    language: "Language",
    close: "Close",
    restoreDemo: "Restore original demo data",
    restoreDemoDescription: "All demo records and cats will go back to the original content.",
  },
  loginRequired: {
    title: "Sign in to use this",
    close: "Got it",
  },
  confirmDialog: {
    confirm: "OK",
    cancel: "Cancel",
  },
  retry: {
    clickToRetry: "Tap to retry",
    retry: "Retry",
    retrying: "Retrying…",
  },
  pwaUpdate: {
    title: "A new version is available",
    description: "Reload to get the latest version",
    update: "Update now",
    updating: "Updating…",
    later: "Later",
  },
  notFound: {
    message: "Page not found",
  },
};

export const shell = { zh, en };
