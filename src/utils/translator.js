/**
 * Google Translate helper utility for CityFix LK
 * Seamlessly hooks up EN, SI, and TA buttons to Google Translate Element
 */

export const SUPPORTED_LANGS = {
  en: 'en',
  si: 'si',
  ta: 'ta',
}

// Trigger Google Translate programmatically without showing the default ugly Google widget
export function changeLanguage(langCode) {
  // Save preference in localStorage & cookie (Google Translate reads 'googtrans')
  const formattedCode = SUPPORTED_LANGS[langCode] || 'en'
  localStorage.setItem('cityfix_lang', formattedCode)
  
  // Set google translate cookie for current domain and root path
  const cookieVal = `/en/${formattedCode}`
  document.cookie = `googtrans=${cookieVal}; path=/;`
  document.cookie = `googtrans=${cookieVal}; path=/; domain=${window.location.hostname};`

  // 1. Try to find the Google Translate combo box if already rendered
  const selectEl = document.querySelector('.goog-te-combo')
  if (selectEl) {
    selectEl.value = formattedCode
    selectEl.dispatchEvent(new Event('change'))
    return
  }

  // 2. If select isn't ready yet or needs reload to apply cookie, reload location
  // Check if current google translation matches
  const currentCookie = document.cookie
    .split('; ')
    .find((row) => row.startsWith('googtrans='))
    ?.split('=')[1]

  if (currentCookie !== cookieVal) {
    window.location.reload()
  }
}

// Helper to initialize Google Translate element once
export function initGoogleTranslate() {
  if (window.googleTranslateElementInit) return

  window.googleTranslateElementInit = function () {
    if (window.google?.translate?.TranslateElement) {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: 'en',
          includedLanguages: 'en,si,ta',
          autoDisplay: false,
        },
        'google_translate_element'
      )
    }
  }

  // Dynamically load the Google Translate script if not present
  if (!document.getElementById('google-translate-script')) {
    const script = document.createElement('script')
    script.id = 'google-translate-script'
    script.type = 'text/javascript'
    script.src = '//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
    document.body.appendChild(script)
  }
}
