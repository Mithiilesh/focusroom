export interface BrowserCapabilities {
  browserName: 'Chrome' | 'Edge' | 'Firefox' | 'Safari' | 'Other';
  hasGetUserMedia: boolean;
  hasWebAssembly: boolean;
  hasWebGL: boolean;
  hasWebWorker: boolean;
  hasIndexedDB: boolean;
  hasNotifications: boolean;
  hasSpeechSynthesis: boolean;
  isSecureContext: boolean;
  recommendedPerformanceMode: 'low' | 'balanced' | 'high';
  cameraSupported: boolean;
  unsupportedReasons: string[];
}

function detectBrowserName(ua: string): BrowserCapabilities['browserName'] {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Other';
}

function checkWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function detectBrowserCapabilities(): BrowserCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      browserName: 'Other',
      hasGetUserMedia: false,
      hasWebAssembly: false,
      hasWebGL: false,
      hasWebWorker: false,
      hasIndexedDB: false,
      hasNotifications: false,
      hasSpeechSynthesis: false,
      isSecureContext: false,
      recommendedPerformanceMode: 'balanced',
      cameraSupported: false,
      unsupportedReasons: ['Running outside a browser environment.'],
    };
  }

  const ua = navigator.userAgent || '';
  const browserName = detectBrowserName(ua);
  const hasGetUserMedia = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
  const hasWebAssembly = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
  const hasWebGL = checkWebGL();
  const hasWebWorker = typeof Worker !== 'undefined';
  const hasIndexedDB = typeof indexedDB !== 'undefined';
  const hasNotifications = typeof Notification !== 'undefined';
  const hasSpeechSynthesis = 'speechSynthesis' in window;
  const isSecureContext = Boolean(window.isSecureContext);

  const unsupportedReasons: string[] = [];
  if (!isSecureContext) {
    unsupportedReasons.push('Webcam access requires HTTPS or localhost.');
  }
  if (!hasGetUserMedia) {
    unsupportedReasons.push('This browser does not support webcam access (getUserMedia).');
  }
  if (!hasWebAssembly) {
    unsupportedReasons.push('WebAssembly is required for local AI vision models.');
  }

  // Heuristic for recommended default performance tier
  const cores = navigator.hardwareConcurrency ?? 4;
  const memoryGB = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  let recommendedPerformanceMode: 'low' | 'balanced' | 'high' = 'balanced';
  if (!hasWebGL || cores <= 2 || memoryGB <= 4) {
    recommendedPerformanceMode = 'low';
  } else if (cores >= 8 && memoryGB >= 8 && hasWebGL) {
    recommendedPerformanceMode = 'high';
  }

  return {
    browserName,
    hasGetUserMedia,
    hasWebAssembly,
    hasWebGL,
    hasWebWorker,
    hasIndexedDB,
    hasNotifications,
    hasSpeechSynthesis,
    isSecureContext,
    recommendedPerformanceMode,
    cameraSupported: isSecureContext && hasGetUserMedia && hasWebAssembly,
    unsupportedReasons,
  };
}
