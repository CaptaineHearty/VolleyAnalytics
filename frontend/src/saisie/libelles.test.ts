import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { ACTIONS, LIBELLE_ACTION, RESULTATS, detailEvenement, messagesErreur, nomMatch } from './libelles'

describe('messagesErreur', () => {
  it("détaille les erreurs de validation (400) champ par champ", () => {
    const erreur = new ApiError(400, { zone: ['Trop grand.'], equipe: 'Hors match.' })
    expect(messagesErreur(erreur)).toEqual(['zone : Trop grand.', 'equipe : Hors match.'])
  })

  it.each([401, 403])('signale une session expirée (%i)', (status) => {
    expect(messagesErreur(new ApiError(status, null))).toEqual(['Session expirée : reconnectez-vous.'])
  })

  it('signale une erreur serveur', () => {
    expect(messagesErreur(new ApiError(500, null))[0]).toContain('(500)')
  })

  it('signale un serveur injoignable', () => {
    expect(messagesErreur(new TypeError('Failed to fetch'))[0]).toContain('Django est-il lancé')
  })
})

describe('ACTIONS', () => {
  it('ne propose plus la défense ni l’attaque, mais sait encore les nommer', () => {
    expect(ACTIONS.map((a) => a.code)).toEqual(['S', 'R', 'P', 'B'])
    expect(LIBELLE_ACTION.D).toBe('Défense')
    expect(LIBELLE_ACTION.A).toBe('Attaque')
  })
})

describe('nomMatch', () => {
  it('assemble la date et les noms des équipes', () => {
    const equipes = [
      { id: 1, nom: 'Évry', club: '' },
      { id: 2, nom: 'Ivry', club: '' },
    ]
    const match = {
      id: 5,
      equipe_dom: 1,
      equipe_ext: 2,
      date: '2026-11-23',
      competition: '',
      video_nom: '',
      video_taille: 0,
      video_youtube: '',
      cree_par: null,
      cree_le: '',
    }
    expect(nomMatch(match, equipes)).toBe('2026-11-23 · Évry – Ivry')
  })
})

describe('RESULTATS', () => {
  it('chaque code commence par la lettre de son action', () => {
    for (const [action, resultats] of Object.entries(RESULTATS)) {
      for (const r of resultats) expect(r.code[0]).toBe(action)
    }
  })
})

describe('detailEvenement', () => {
  it('donne le résultat', () => {
    expect(detailEvenement({ resultat: 'RZ', cible: null, zone: null, qualite: null })).toBe('Zipette')
  })

  it('donne la zone et la qualité d’une passe', () => {
    expect(detailEvenement({ resultat: '', cible: null, zone: 4, qualite: 0 })).toBe('Zone 4 · Qualité 0')
  })

  it('donne le joueur servi d’une passe', () => {
    const nom = (id: number) => (id === 9 ? '#9 Zoé' : '?')
    expect(detailEvenement({ resultat: '', cible: 9, zone: null, qualite: 2 }, nom)).toBe('→ #9 Zoé · Qualité 2')
  })

  it('donne le joueur servi puis l’efficacité', () => {
    const nom = () => '#9 Zoé'
    expect(detailEvenement({ resultat: 'P3', cible: 9, zone: null, qualite: null }, nom)).toBe('→ #9 Zoé · Point direct')
  })

  it('affiche un tiret quand rien n’est renseigné', () => {
    expect(detailEvenement({ resultat: '', cible: null, zone: null, qualite: null })).toBe('—')
  })
})
