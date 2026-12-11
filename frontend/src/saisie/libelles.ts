import { ApiError } from '../api/client'
import type { Action, Equipe, Evenement, Match, Poste, Resultat } from '../api/types'

export const LIBELLE_ACTION: Record<Action, string> = {
  S: 'Service',
  R: 'Réception',
  P: 'Passe',
  A: 'Attaque',
  B: 'Bloc',
  D: 'Défense',
}

/**
 * Les actions proposées à la saisie ; la lettre sert aussi de raccourci clavier.
 * - La défense n'est plus saisie (trop subjective).
 * - L'attaque non plus : elle se note avec la passe (joueur servi + efficacité).
 * Les anciennes restent lisibles dans le journal grâce à LIBELLE_ACTION.
 */
export const ACTIONS: readonly { code: Action; libelle: string }[] = (['S', 'R', 'P', 'B'] as const).map(
  (code) => ({ code, libelle: LIBELLE_ACTION[code] }),
)

export const POSTES: readonly { code: Exclude<Poste, ''>; libelle: string }[] = [
  { code: 'PAS', libelle: 'Passeur' },
  { code: 'R4', libelle: 'Réceptionneur-attaquant' },
  { code: 'CEN', libelle: 'Central' },
  { code: 'POI', libelle: 'Pointu' },
  { code: 'LIB', libelle: 'Libéro' },
]

/**
 * Résultats proposés pour chaque action, dans l'ordre d'affichage : la touche
 * 1, 2, 3… choisit le premier, le deuxième… Pour la passe, c'est l'efficacité
 * de l'attaque du joueur servi, de 1 (faute directe) à 3 (point direct).
 */
export const RESULTATS: Record<Action, readonly { code: Resultat; libelle: string }[]> = {
  S: [
    { code: 'SA', libelle: 'Ace' },
    { code: 'SP', libelle: 'Service passé' },
    { code: 'SF', libelle: 'Faute directe' },
  ],
  // De la zipette (renvoyée directement chez l'adversaire) à la zone C, la plus
  // loin du passeur.
  R: [
    { code: 'RZ', libelle: 'Zipette' },
    { code: 'RA', libelle: 'Zone A' },
    { code: 'RB', libelle: 'Zone B' },
    { code: 'RC', libelle: 'Zone C' },
  ],
  P: [
    { code: 'P1', libelle: 'Faute directe' },
    { code: 'P2', libelle: 'Passée sans faute' },
    { code: 'P3', libelle: 'Point direct' },
  ],
  // Plus saisie, gardée pour nommer les anciennes attaques.
  A: [
    { code: 'AP', libelle: 'Point direct' },
    { code: 'AF', libelle: 'Faute directe' },
    { code: 'AC', libelle: 'Ni point ni faute' },
  ],
  B: [
    { code: 'BD', libelle: 'Bloc défensif' },
    { code: 'BO', libelle: 'Bloc offensif' },
  ],
  D: [],
}

export const LIBELLE_RESULTAT = Object.fromEntries(
  Object.values(RESULTATS)
    .flat()
    .map((r) => [r.code, r.libelle]),
) as Record<Resultat, string>

/** « Ace », « → #9 Zoé · Point direct »… ou « — » si rien n'est renseigné. */
export function detailEvenement(
  ev: Pick<Evenement, 'resultat' | 'cible' | 'zone' | 'qualite'>,
  nomJoueur: (id: number) => string = (id) => `joueur ${id}`,
): string {
  const morceaux = [
    ev.cible !== null ? `→ ${nomJoueur(ev.cible)}` : null,
    ev.resultat ? LIBELLE_RESULTAT[ev.resultat] : null,
    ev.zone !== null ? `Zone ${ev.zone}` : null,
    ev.qualite !== null ? `Qualité ${ev.qualite}` : null,
  ].filter(Boolean)
  return morceaux.length ? morceaux.join(' · ') : '—'
}

export const SETS = [1, 2, 3, 4, 5] as const

/** Transforme une erreur d'API en phrases lisibles. */
export function messagesErreur(erreur: unknown): string[] {
  if (erreur instanceof ApiError) {
    if (erreur.status === 400 && erreur.details && typeof erreur.details === 'object') {
      return Object.entries(erreur.details as Record<string, unknown>).map(
        ([champ, msg]) => `${champ} : ${Array.isArray(msg) ? msg.join(' ') : String(msg)}`,
      )
    }
    if (erreur.status === 401 || erreur.status === 403) return ['Session expirée : reconnectez-vous.']
    return [`Le serveur a répondu avec une erreur (${erreur.status}).`]
  }
  return ["Impossible de joindre l'API. Le serveur Django est-il lancé ?"]
}

/** « 2026-11-23 · Évry – Saint-Ouen » */
export function nomMatch(match: Match, equipes: Equipe[]): string {
  const nom = (id: number) => equipes.find((e) => e.id === id)?.nom ?? `Équipe ${id}`
  return `${match.date} · ${nom(match.equipe_dom)} – ${nom(match.equipe_ext)}`
}
