const IN_APP_BROWSER = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram/;

function isIphone() {
  return navigator.userAgent.includes('iPhone');
}

function isOpenedFromHomeScreen() {
  const { standalone } = navigator as Navigator & { standalone?: boolean };
  return standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function canAddToHomeScreen() {
  return isIphone() && !isOpenedFromHomeScreen();
}

export function isInAppBrowser() {
  return IN_APP_BROWSER.test(navigator.userAgent);
}

export function homePageUrl() {
  return `${window.location.origin}/`;
}
