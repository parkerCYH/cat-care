const zh = {
  nav: {
    home: "首頁",
    history: "歷史紀錄",
    healthChecks: "健康檢查",
    fluid: "點滴",
    vomit: "嘔吐",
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
  homeScreen: {
    add: "加到主畫面",
    stepShare: "按 Safari 的分享按鈕(方框加向上箭頭)。看不到的話，先按「⋯」，再按「分享」。",
    stepAddItem: "往下滑，按「加入主畫面」。",
    stepConfirm: "按「加入」。",
    signInAfter: "先加到主畫面，再從主畫面打開登入。",
    openInSafari: "請先用 Safari 打開",
    copyLink: "複製連結",
    copied: "已複製",
    copyFailed: "複製失敗，請自己選取下面的網址",
    hide: "收起步驟",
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
    healthChecks: "Health checks",
    fluid: "Fluids",
    vomit: "Vomiting",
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
  homeScreen: {
    add: "Add to Home Screen",
    stepShare: "Tap the Share button in Safari (a square with an arrow pointing up). If you do not see it, tap \"⋯\" first, then tap \"Share\".",
    stepAddItem: "Scroll down and tap \"Add to Home Screen\".",
    stepConfirm: "Tap \"Add\".",
    signInAfter: "Add it to your Home Screen first, then open it from there to sign in.",
    openInSafari: "Please open this page in Safari first",
    copyLink: "Copy link",
    copied: "Copied",
    copyFailed: "Could not copy. Select the address below yourself.",
    hide: "Hide steps",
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
