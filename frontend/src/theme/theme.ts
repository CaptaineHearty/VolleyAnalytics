import { useCallback, useState } from 'react'

export type Theme = 'sombre' | 'clair'

const CLE = 'volleyanalytics.theme'

/** Thème mémorisé par le navigateur ; sombre par défaut, comme la maquette. */
export function lireTheme(): Theme {
  try {
    return localStorage.getItem(CLE) === 'clair' ? 'clair' : 'sombre'
  } catch {
    return 'sombre'
  }
}

/** Pose le thème sur <html> : les variables CSS de index.css font le reste. */
export function appliquerTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(lireTheme)

  const basculer = useCallback(() => {
    setTheme((actuel) => {
      const suivant: Theme = actuel === 'sombre' ? 'clair' : 'sombre'
      appliquerTheme(suivant)
      try {
        localStorage.setItem(CLE, suivant)
      } catch {
        // Stockage indisponible (navigation privée…) : le choix vaut pour la session.
      }
      return suivant
    })
  }, [])

  return { theme, basculer }
}
