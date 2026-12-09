import { useTheme } from '../theme/theme'

/** Ballon en trois coutures, trait épais : le logo de la maquette. */
export function Logo({ taille = 28 }: { taille?: number }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 32 32"
      fill="none"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="13" />
      <path d="M16 3c4 5 5 11 3 17" />
      <path d="M29 17c-6 1-12-1-16-6" />
      <path d="M6 25c2-6 7-10 13-11" />
    </svg>
  )
}

export function EnTete() {
  const { theme, basculer } = useTheme()
  const versClair = theme === 'sombre'

  return (
    <header className="entete">
      <h1 className="logo">
        <Logo />
        <span>
          Volley<span className="logo-accent">Analytics</span>
        </span>
      </h1>
      <div className="espace" />
      <button type="button" className="bouton" onClick={basculer} aria-pressed={!versClair}>
        {versClair ? 'Thème clair' : 'Thème sombre'}
      </button>
    </header>
  )
}
