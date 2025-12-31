import tr from './locales/tr.json'
import de from './locales/de.json'

const translations = {
  tr,
  de,
}

let currentLanguage = 'tr'

// Browser'dan dil tercihini al
if (typeof window !== 'undefined') {
  const saved = localStorage.getItem('language')
  if (saved && (saved === 'tr' || saved === 'de')) {
    currentLanguage = saved
  } else {
    // Browser dil tercihini kontrol et
    const browserLang = navigator.language || navigator.userLanguage
    if (browserLang.startsWith('de')) {
      currentLanguage = 'de'
    }
  }
}

export const setLanguage = (lang) => {
  if (translations[lang]) {
    currentLanguage = lang
    if (typeof window !== 'undefined') {
      localStorage.setItem('language', lang)
    }
  }
}

export const getLanguage = () => currentLanguage

// Nested key'lere erişim için (örn: "algorithms.CANNY")
const getNestedValue = (obj, path) => {
  if (!obj || !path) return undefined
  if (!path.includes('.')) {
    return obj[path]
  }
  return path.split('.').reduce((current, key) => current?.[key], obj)
}

export const t = (key, defaultValue = '') => {
  if (!key) return defaultValue || ''
  const current = translations[currentLanguage]
  let translation = getNestedValue(current, key)
  if (!translation && currentLanguage !== 'tr') {
    // Fallback to Turkish if translation not found
    translation = getNestedValue(translations.tr, key)
  }
  return translation || defaultValue || key
}

export default {
  t,
  setLanguage,
  getLanguage,
  languages: ['tr', 'de'],
  languageNames: {
    tr: 'Türkçe',
    de: 'Deutsch',
  },
}

