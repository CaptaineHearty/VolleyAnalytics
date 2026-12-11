import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Evenement } from '../api/types'
import { creerApiFactice, type BaseFactice } from '../test/apiFactice'
import { simulerMedia, simulerUrlsBlob } from '../test/media'
import { retirerYoutube, simulerYoutube } from '../test/youtubeFactice'
import { EcranSaisie } from './EcranSaisie'

const TAILLE = 3 * 1024 * 1024

function base(evenements: Evenement[] = []): BaseFactice {
  return {
    equipes: [
      { id: 1, nom: 'Évry', club: '' },
      { id: 2, nom: 'Ivry', club: '' },
    ],
    joueurs: [
      { id: 10, equipe: 1, nom: 'Martin', prenom: 'Éloïse', numero: 10, poste: '' },
      { id: 11, equipe: 1, nom: 'Petit', prenom: 'Léa', numero: 4, poste: '' },
      { id: 12, equipe: 1, nom: 'Roux', prenom: 'Inès', numero: 12, poste: 'R4' },
      { id: 13, equipe: 1, nom: 'Blanc', prenom: 'Lou', numero: 1, poste: 'LIB' },
      { id: 20, equipe: 2, nom: 'Durand', prenom: 'Zoé', numero: 7, poste: '' },
    ],
    matchs: [
      {
        id: 5,
        equipe_dom: 1,
        equipe_ext: 2,
        date: '2026-11-23',
        competition: '',
        video_nom: 'match.mp4',
        video_taille: TAILLE,
        video_youtube: '',
        cree_par: 'scout',
        cree_le: '2026-11-23T10:00:00Z',
      },
    ],
    evenements,
  }
}

function evenement(partiel: Partial<Evenement>): Evenement {
  return {
    id: 1,
    match: 5,
    t_video: 33.5,
    set_num: 1,
    equipe: 1,
    joueur: 10,
    action: 'A',
    cible: null,
    zone: null,
    qualite: null,
    resultat: 'AP',
    note: '',
    saisi_par: 'scout',
    cree_le: '2026-11-23T10:00:00Z',
    ...partiel,
  }
}

const video = () => document.querySelector('video') as HTMLVideoElement
const groupe = (nom: string) => within(screen.getByRole('group', { name: nom }))
const lignesJournal = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)
const regler = (secondes: number) =>
  act(() => {
    video().currentTime = secondes
  })

async function chargerVideo(user: ReturnType<typeof userEvent.setup>, nom = 'match.mp4') {
  const champ = document.querySelector('input[type="file"]') as HTMLInputElement
  await user.upload(champ, new File([new Uint8Array(TAILLE)], nom, { type: 'video/mp4' }))
}

async function ouvrirFeuille(options: { evenements?: Evenement[]; video?: boolean } = {}) {
  const api = creerApiFactice(base(options.evenements))
  const user = userEvent.setup()
  render(<EcranSaisie />)
  if (options.video ?? true) await chargerVideo(user)
  await screen.findByRole('option', { name: /Évry – Ivry/ })
  await user.selectOptions(screen.getByLabelText('Match'), '5')
  await screen.findByRole('form', { name: "Saisie d'une action" })
  return { api, user }
}

beforeEach(() => {
  simulerUrlsBlob()
  simulerMedia(600)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('feuille du match', () => {
  it("affiche les équipes et l'effectif de l'équipe choisie, trié par numéro", async () => {
    const { user } = await ouvrirFeuille()
    expect(screen.getByRole('heading', { name: 'Évry – Ivry' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Joueur' })).not.toBeInTheDocument()
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    const noms = groupe('Serveur')
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
    expect(noms).toEqual(['Serveur #4 Léa Petit', 'Serveur #10 Éloïse Martin', 'Serveur #12 Inès Roux'])
  })

  it("changer d'équipe montre l'effectif adverse et retire le joueur choisi", async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    await user.click(groupe('Serveur').getByRole('button', { name: 'Serveur #10 Éloïse Martin' }))
    await user.click(groupe('Équipe').getByRole('button', { name: 'Ivry' }))
    expect(groupe('Serveur').getByRole('button', { name: 'Serveur #7 Zoé Durand' })).toHaveAttribute('aria-pressed', 'false')
    expect(groupe('Serveur').queryByRole('button', { name: /Martin/ })).toBeNull()
  })

  it('propose un lien CSV pour exporter le match', async () => {
    await ouvrirFeuille()
    expect(screen.getByRole('link', { name: 'Exporter en CSV' })).toHaveAttribute('href', '/api/matchs/5/export/')
  })

  it('reprend au set de la dernière action saisie', async () => {
    await ouvrirFeuille({ evenements: [evenement({ id: 1, t_video: 10, set_num: 2 }), evenement({ id: 2, t_video: 50, set_num: 3 })] })
    expect(groupe('Set').getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('saisie à la souris', () => {
  it("horodate l'action au premier clic, pas à la validation", async () => {
    const { api, user } = await ouvrirFeuille()
    regler(12.48)
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    expect(screen.getByLabelText("Moment de l'action")).toHaveTextContent('Moment : 0:12.48')
    regler(15) // la vidéo continue pendant qu'on remplit
    await user.click(groupe('Serveur').getByRole('button', { name: 'Serveur #10 Éloïse Martin' }))
    await user.click(groupe('Résultat').getByRole('button', { name: 'Ace' }))
    await user.type(screen.getByLabelText('Note'), 'flottant')
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))

    const [post] = api.appels('POST', '/api/evenements/')
    expect(post.corps).toEqual({
      match: 5,
      t_video: 12.48,
      set_num: 1,
      equipe: 1,
      joueur: 10,
      action: 'S',
      cible: null,
      resultat: 'SA',
      note: 'flottant',
    })
    const ligne = await screen.findByRole('row', { name: /0:12.48/ })
    expect(ligne).toHaveTextContent('#10 Éloïse Martin')
    expect(ligne).toHaveTextContent('Service')
    expect(ligne).toHaveTextContent('Ace')
    expect(ligne).toHaveTextContent('flottant')
  })

  it('remet la feuille à blanc après validation, en gardant le set et l’équipe', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Set').getByRole('button', { name: '2' }))
    await user.click(groupe('Équipe').getByRole('button', { name: 'Ivry' }))
    await user.click(groupe('Action').getByRole('button', { name: 'Réception' }))
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    await screen.findByRole('row', { name: /Réception/ })
    expect(groupe('Action').getByRole('button', { name: 'Réception' })).toHaveAttribute('aria-pressed', 'false')
    expect(groupe('Set').getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true')
    expect(groupe('Équipe').getByRole('button', { name: 'Ivry' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText("Moment de l'action")).toHaveTextContent('Moment relevé au premier clic')
  })

  it('un second clic sur un choix le retire', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    const efficacite = groupe('Efficacité').getByRole('button', { name: 'Passée sans faute' })
    await user.click(efficacite)
    expect(efficacite).toHaveAttribute('aria-pressed', 'true')
    await user.click(efficacite)
    expect(efficacite).toHaveAttribute('aria-pressed', 'false')
  })

  it('« Reprendre le temps actuel » corrige le moment relevé', async () => {
    const { user } = await ouvrirFeuille()
    regler(5)
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    regler(7.2)
    await user.click(screen.getByRole('button', { name: 'Reprendre le temps actuel' }))
    expect(screen.getByLabelText("Moment de l'action")).toHaveTextContent('Moment : 0:07.20')
  })

  it("refuse de valider sans action", async () => {
    const { api, user } = await ouvrirFeuille()
    await user.click(groupe('Équipe').getByRole('button', { name: 'Ivry' }))
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choisissez une action.')
    expect(api.appels('POST', '/api/evenements/')).toHaveLength(0)
  })

  it('demande la vidéo si elle n’est pas chargée', async () => {
    const { api, user } = await ouvrirFeuille({ video: false })
    await user.click(groupe('Action').getByRole('button', { name: 'Bloc' }))
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Chargez la vidéo du match')
    expect(api.appels('POST', '/api/evenements/')).toHaveLength(0)
  })

  it("affiche les erreurs renvoyées par l'API", async () => {
    const api = creerApiFactice(base(), (a) =>
      a.methode === 'POST' && a.chemin === '/api/evenements/'
        ? { status: 400, corps: { resultat: ["Ce résultat ne correspond pas à l'action."] } }
        : undefined,
    )
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await chargerVideo(user)
    await user.selectOptions(await screen.findByLabelText('Match'), '5')
    await screen.findByRole('form', { name: "Saisie d'une action" })
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('resultat : Ce résultat')
    expect(api.base.evenements).toHaveLength(0)
  })
})

describe('résultat selon l’action', () => {
  const resultatsAffiches = () =>
    screen.queryByRole('group', { name: 'Résultat' })
      ? groupe('Résultat')
          .getAllByRole('button')
          .map((b) => b.getAttribute('aria-label'))
      : []

  it.each([
    ['Service', ['Ace', 'Service passé', 'Faute directe']],
    ['Réception', ['Zipette', 'Zone A', 'Zone B', 'Zone C']],
    ['Bloc', ['Bloc défensif', 'Bloc offensif']],
    ['Passe', []],
  ])('%s propose : %j', async (action, attendus) => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: action }))
    expect(resultatsAffiches()).toEqual(attendus)
  })

  it('la défense et l’attaque ne sont plus proposées', async () => {
    await ouvrirFeuille()
    expect(groupe('Action').queryByRole('button', { name: 'Défense' })).not.toBeInTheDocument()
    expect(groupe('Action').queryByRole('button', { name: 'Attaque' })).not.toBeInTheDocument()
  })

  it('la passe note l’efficacité de l’attaque, de 1 à 3', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    const boutons = groupe('Efficacité').getAllByRole('button')
    expect(boutons.map((b) => b.textContent)).toEqual(['1 Faute directe', '2 Passée sans faute', '3 Point direct'])
  })

  it('seule la passe montre le joueur servi et l’efficacité', async () => {
    const { user } = await ouvrirFeuille()
    expect(screen.queryByRole('group', { name: 'Passe vers' })).not.toBeInTheDocument()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    expect(screen.getByRole('group', { name: 'Passe vers' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Efficacité' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Qualité' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Zone' })).not.toBeInTheDocument()
    await user.click(groupe('Action').getByRole('button', { name: 'Bloc' }))
    expect(screen.queryByRole('group', { name: 'Passe vers' })).not.toBeInTheDocument()
  })

  it('le joueur servi exclut les libéros', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    const noms = groupe('Passe vers')
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
    expect(noms).toEqual(['Passe vers #4 Léa Petit', 'Passe vers #10 Éloïse Martin', 'Passe vers #12 Inès Roux'])
  })

  it('le joueur choisi comme serveur reste disponible pour la passe', async () => {
    // Régression : il disparaissait de « Passe vers », pris pour le passeur.
    const b = base()
    b.joueurs = [{ id: 99, equipe: 1, nom: '', prenom: 'Alan', numero: 99, poste: '' }]
    creerApiFactice(b)
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '5')
    await screen.findByRole('form', { name: "Saisie d'une action" })
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    await user.click(groupe('Serveur').getByRole('button', { name: 'Serveur #99 Alan' }))
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    expect(groupe('Passe vers').getByRole('button', { name: 'Passe vers #99 Alan' })).toBeInTheDocument()
  })

  it('le serveur est effacé quand on passe à une autre action', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.keyboard('s2')
    await user.keyboard('r1{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'R', joueur: null, resultat: 'RZ' })
  })

  it('une passe envoie le joueur servi et l’efficacité', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    await user.click(groupe('Passe vers').getByRole('button', { name: 'Passe vers #12 Inès Roux' }))
    await user.click(groupe('Efficacité').getByRole('button', { name: 'Point direct' }))
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    const corps = api.appels('POST', '/api/evenements/')[0].corps
    expect(corps).toMatchObject({ action: 'P', cible: 12, resultat: 'P3' })
    expect(corps).not.toHaveProperty('zone')
    expect(corps).not.toHaveProperty('qualite')
    expect(await screen.findByRole('row', { name: /Passe/ })).toHaveTextContent('→ #12 Inès Roux · Point direct')
  })

  it('changer d’action efface le résultat et le joueur servi', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    await user.click(groupe('Passe vers').getByRole('button', { name: 'Passe vers #10 Éloïse Martin' }))
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    await user.click(groupe('Résultat').getByRole('button', { name: 'Ace' }))
    await user.click(groupe('Action').getByRole('button', { name: 'Bloc' }))
    expect(groupe('Résultat').getByRole('button', { name: 'Bloc défensif' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({
      action: 'B',
      cible: null,
      resultat: '',
    })
  })

})

describe('saisie au clavier', () => {
  it('chiffre = résultat de l’action choisie', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.keyboard('r')
    await user.keyboard('3')
    expect(groupe('Résultat').getByRole('button', { name: 'Zone B' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'R', resultat: 'RB' })
  })

  it('passe : premier chiffre = joueur servi, second = efficacité', async () => {
    const { api, user } = await ouvrirFeuille()
    // Liste : #4 Léa, #10 Éloïse, #12 Inès (le libéro #1 n'y est pas).
    await user.keyboard('p23')
    expect(groupe('Passe vers').getByRole('button', { name: 'Passe vers #10 Éloïse Martin' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(groupe('Efficacité').getByRole('button', { name: 'Point direct' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'P', cible: 10, resultat: 'P3' })
  })

  it('passe : chiffre sans joueur et efficacité hors échelle ignorés', async () => {
    const { user } = await ouvrirFeuille()
    const aucun = (nom: string) => groupe(nom).getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')
    await user.keyboard('p0')
    expect(aucun('Passe vers')).toBe(true)
    await user.keyboard('7')
    expect(aucun('Passe vers')).toBe(true)
    await user.keyboard('35')
    expect(groupe('Passe vers').getByRole('button', { name: 'Passe vers #12 Inès Roux' })).toHaveAttribute('aria-pressed', 'true')
    expect(aucun('Efficacité')).toBe(true)
    await user.keyboard('0')
    expect(aucun('Efficacité')).toBe(true)
    await user.keyboard('1')
    expect(groupe('Efficacité').getByRole('button', { name: 'Faute directe' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('service : premier chiffre = serveur, second = résultat', async () => {
    const { api, user } = await ouvrirFeuille()
    // Serveurs : #4 Léa, #10 Éloïse, #12 Inès (le libéro #1 ne sert pas).
    await user.keyboard('s31')
    expect(groupe('Serveur').getByRole('button', { name: 'Serveur #12 Inès Roux' })).toHaveAttribute('aria-pressed', 'true')
    expect(groupe('Résultat').getByRole('button', { name: 'Ace' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'S', joueur: 12, resultat: 'SA' })
  })

  it('service : une fois le serveur choisi, le chiffre donne le résultat', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('s')
    await user.click(groupe('Serveur').getByRole('button', { name: 'Serveur #4 Léa Petit' }))
    await user.keyboard('3')
    expect(groupe('Serveur').getByRole('button', { name: 'Serveur #4 Léa Petit' })).toHaveAttribute('aria-pressed', 'true')
    expect(groupe('Résultat').getByRole('button', { name: 'Faute directe' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('service : le libéro n’est pas proposé comme serveur', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('s')
    expect(groupe('Serveur').queryByRole('button', { name: /#1 Lou Blanc/ })).not.toBeInTheDocument()
  })

  it('un chiffre sans résultat correspondant ne fait rien', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('b9')
    expect(groupe('Résultat').getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('lettre = action, Entrée = valider', async () => {
    const { api, user } = await ouvrirFeuille()
    regler(3)
    await user.keyboard('r')
    expect(groupe('Action').getByRole('button', { name: 'Réception' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'R', t_video: 3 })
  })

  it('Échap efface la saisie en cours', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('b')
    await user.keyboard('{Escape}')
    expect(groupe('Action').getByRole('button', { name: 'Bloc' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('les lettres tapées dans la note restent du texte', async () => {
    const { user } = await ouvrirFeuille()
    await user.type(screen.getByLabelText('Note'), 'bras')
    expect(screen.getByLabelText('Note')).toHaveValue('bras')
    for (const libelle of ['Bloc', 'Réception', 'Passe']) {
      expect(groupe('Action').getByRole('button', { name: libelle })).toHaveAttribute('aria-pressed', 'false')
    }
  })

  it('Entrée dans la note valide aussi', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.keyboard('s')
    await user.type(screen.getByLabelText('Note'), 'ace{Enter}')
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'S', note: 'ace' })
  })

  it('après une note validée au clic, la lettre suivante choisit une action', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.keyboard('s')
    await user.type(screen.getByLabelText('Note'), 'feinte')
    await user.click(screen.getByRole('button', { name: 'Valider (Entrée)' }))
    await screen.findByRole('row', { name: /feinte/ })
    await user.keyboard('b{Enter}')
    expect(screen.getByLabelText('Note')).toHaveValue('')
    expect(api.appels('POST', '/api/evenements/')[1].corps).toMatchObject({ action: 'B', note: '' })
  })

  it('après Entrée dans la note, on enchaîne au clavier', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.keyboard('s')
    await user.type(screen.getByLabelText('Note'), 'ace{Enter}')
    await screen.findByRole('row', { name: /ace/ })
    await user.keyboard('r{Enter}')
    expect(api.appels('POST', '/api/evenements/')[1].corps).toMatchObject({ action: 'R' })
  })

  it('cliquer un choix pendant l’écriture d’une note fait sortir de la note', async () => {
    const { user } = await ouvrirFeuille()
    await user.type(screen.getByLabelText('Note'), 'x')
    await user.click(groupe('Équipe').getByRole('button', { name: 'Ivry' }))
    await user.keyboard('b')
    expect(screen.getByLabelText('Note')).toHaveValue('x')
    expect(groupe('Action').getByRole('button', { name: 'Bloc' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('Échap dans la note en sort, un second Échap efface la saisie', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('p')
    await user.type(screen.getByLabelText('Note'), 'courte')
    await user.keyboard('{Escape}')
    expect(screen.getByLabelText('Note')).not.toHaveFocus()
    expect(groupe('Action').getByRole('button', { name: 'Passe' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Escape}')
    expect(groupe('Action').getByRole('button', { name: 'Passe' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('Espace et les flèches restent au lecteur après un clic sur la feuille', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(groupe('Action').getByRole('button', { name: 'Passe' }))
    await user.keyboard('{ArrowRight}')
    expect(video().currentTime).toBe(2)
  })
})

describe('journal', () => {
  it('liste les actions, la plus récente en haut', async () => {
    await ouvrirFeuille({ evenements: [evenement({ id: 1, t_video: 10 }), evenement({ id: 2, t_video: 50, action: 'S' })] })
    const lignes = lignesJournal()
    expect(lignes[0]).toHaveTextContent('0:50.00')
    expect(lignes[1]).toHaveTextContent('0:10.00')
    expect(screen.getByRole('heading', { name: 'Journal · 2 actions' })).toBeInTheDocument()
  })

  it("un clic sur une ligne ramène la vidéo au moment de l'action", async () => {
    const { user } = await ouvrirFeuille({ evenements: [evenement({ t_video: 33.5 })] })
    await user.click(lignesJournal()[0])
    expect(video().currentTime).toBe(33.5)
  })

  it('modifie une action sans changer son moment', async () => {
    const { api, user } = await ouvrirFeuille({
      evenements: [evenement({ id: 7, t_video: 33.5, action: 'S', resultat: 'SA' })],
    })
    regler(100)
    await user.click(within(lignesJournal()[0]).getByRole('button', { name: 'Modifier' }))
    const formulaire = await screen.findByRole('form', { name: "Modification d'une action" })
    expect(within(formulaire).getByRole('button', { name: 'Service' })).toHaveAttribute('aria-pressed', 'true')
    expect(groupe('Résultat').getByRole('button', { name: 'Ace' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(groupe('Résultat').getByRole('button', { name: 'Faute directe' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer la modification' }))

    const [patch] = api.appels('PATCH', '/api/evenements/7/')
    expect(patch.corps).toMatchObject({ resultat: 'SF', t_video: 33.5 })
    expect(await screen.findByRole('form', { name: "Saisie d'une action" })).toBeInTheDocument()
  })

  it('annuler une modification revient à la saisie sans rien envoyer', async () => {
    const { api, user } = await ouvrirFeuille({ evenements: [evenement({ id: 7 })] })
    await user.click(within(lignesJournal()[0]).getByRole('button', { name: 'Modifier' }))
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('form', { name: "Saisie d'une action" })).toBeInTheDocument()
    expect(api.appels('PATCH')).toHaveLength(0)
  })

  it('supprime une action après confirmation', async () => {
    const { api, user } = await ouvrirFeuille({ evenements: [evenement({ id: 7 })] })
    await user.click(within(lignesJournal()[0]).getByRole('button', { name: 'Supprimer' }))
    expect(api.appels('DELETE')).toHaveLength(0) // rien avant confirmation
    await user.click(screen.getByRole('button', { name: 'Confirmer la suppression' }))
    expect(api.appels('DELETE', '/api/evenements/7/')).toHaveLength(1)
    expect(await screen.findByText("Aucune action saisie pour l'instant.")).toBeInTheDocument()
  })

  it('« Non » annule la suppression', async () => {
    const { api, user } = await ouvrirFeuille({ evenements: [evenement({ id: 7 })] })
    await user.click(within(lignesJournal()[0]).getByRole('button', { name: 'Supprimer' }))
    await user.click(screen.getByRole('button', { name: 'Non' }))
    expect(api.appels('DELETE')).toHaveLength(0)
    expect(lignesJournal()).toHaveLength(1)
  })
})

describe('choix et création du match', () => {
  it('crée un match associé à la vidéo chargée', async () => {
    const api = creerApiFactice(base())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await chargerVideo(user, 'finale.mp4')
    await user.click(await screen.findByRole('button', { name: 'Nouveau match' }))
    const formulaire = screen.getByRole('form', { name: 'Nouveau match' })
    await user.selectOptions(within(formulaire).getByLabelText('Domicile'), '2')
    await user.selectOptions(within(formulaire).getByLabelText('Extérieur'), '1')
    await user.clear(within(formulaire).getByLabelText('Date'))
    await user.type(within(formulaire).getByLabelText('Date'), '2026-12-01')
    await user.click(within(formulaire).getByRole('button', { name: 'Créer le match' }))

    expect(api.appels('POST', '/api/matchs/')[0].corps).toMatchObject({
      equipe_dom: 2,
      equipe_ext: 1,
      date: '2026-12-01',
      video_nom: 'finale.mp4',
      video_taille: TAILLE,
    })
    expect(await screen.findByRole('heading', { name: 'Ivry – Évry' })).toBeInTheDocument()
  })

  it('demande la vidéo avant de créer un match', async () => {
    creerApiFactice(base())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.click(await screen.findByRole('button', { name: 'Nouveau match' }))
    expect(screen.getByRole('button', { name: 'Créer le match' })).toBeDisabled()
  })

  it("prévient si la vidéo chargée n'est pas celle du match", async () => {
    const api = creerApiFactice(base())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await chargerVideo(user, 'autre.mp4')
    await user.selectOptions(await screen.findByLabelText('Match'), '5')
    expect(await screen.findByRole('alert')).toHaveTextContent("n'est pas celle enregistrée pour ce match")
    expect(api.base.matchs).toHaveLength(1)
  })

  it("renvoie vers l'administration s'il manque des équipes", async () => {
    creerApiFactice({ ...base(), equipes: [{ id: 1, nom: 'Seule', club: '' }] })
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.click(await screen.findByRole('button', { name: 'Nouveau match' }))
    expect(screen.getByRole('link', { name: "l'administration" })).toHaveAttribute('href', '/admin/scouting/equipe/')
  })
})

describe('match sur une vidéo YouTube', () => {
  const ID = 'dQw4w9WgXcQ'
  let yt: ReturnType<typeof simulerYoutube>

  beforeEach(() => {
    yt = simulerYoutube()
  })
  afterEach(() => {
    retirerYoutube()
  })

  function baseAvecYoutube(): BaseFactice {
    const b = base()
    b.matchs.push({
      ...b.matchs[0],
      id: 6,
      date: '2026-11-24',
      video_nom: '',
      video_taille: null,
      video_youtube: ID,
    })
    return b
  }

  it('crée un match lié à la vidéo YouTube affichée', async () => {
    const api = creerApiFactice(base())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.type(screen.getByLabelText('Lien YouTube'), `https://youtu.be/${ID}{Enter}`)
    await user.click(await screen.findByRole('button', { name: 'Nouveau match' }))
    const formulaire = screen.getByRole('form', { name: 'Nouveau match' })
    expect(within(formulaire).getByText(`Vidéo associée : YouTube ${ID}`)).toBeInTheDocument()
    await user.selectOptions(within(formulaire).getByLabelText('Domicile'), '1')
    await user.selectOptions(within(formulaire).getByLabelText('Extérieur'), '2')
    await user.click(within(formulaire).getByRole('button', { name: 'Créer le match' }))
    expect(api.appels('POST', '/api/matchs/')[0].corps).toMatchObject({
      video_youtube: ID,
      video_nom: '',
      video_taille: null,
    })
  })

  it('choisir un match YouTube ouvre sa vidéo tout seul', async () => {
    creerApiFactice(baseAvecYoutube())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '6')
    await waitFor(() => expect(yt.instances()).toHaveLength(1))
    expect(yt.dernier().options.videoId).toBe(ID)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it("horodate les actions avec le temps de la vidéo YouTube", async () => {
    const api = creerApiFactice(baseAvecYoutube())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '6')
    await waitFor(() => expect(yt.instances()).toHaveLength(1))
    act(() => yt.dernier().pret())
    await screen.findByRole('form', { name: "Saisie d'une action" })
    yt.dernier().temps = 42.37
    await user.keyboard('b{Enter}')
    await waitFor(() => expect(api.appels('POST', '/api/evenements/')).toHaveLength(1))
    expect(api.appels('POST', '/api/evenements/')[0].corps).toMatchObject({ action: 'B', match: 6, t_video: 42.37 })
  })

  it('un clic sur le journal ramène la vidéo YouTube au bon moment', async () => {
    const b = baseAvecYoutube()
    b.evenements.push(evenement({ id: 9, match: 6, t_video: 81.5 }))
    creerApiFactice(b)
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '6')
    await waitFor(() => expect(yt.instances()).toHaveLength(1))
    act(() => yt.dernier().pret())
    await user.click((await screen.findAllByRole('row'))[1])
    expect(yt.dernier().seekTo).toHaveBeenLastCalledWith(81.5, true)
  })

  it('prévient si la vidéo affichée est un fichier alors que le match est sur YouTube', async () => {
    creerApiFactice(baseAvecYoutube())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '6')
    await chargerVideo(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(`n'est pas celle enregistrée pour ce match (YouTube ${ID})`)
  })

  it('rappelle quel fichier choisir pour un match lié à un fichier', async () => {
    creerApiFactice(base())
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '5')
    expect(screen.getByText(/Choisissez le fichier « match.mp4 »/)).toBeInTheDocument()
  })
})

describe('gestion des joueurs', () => {
  it('s’ouvre d’office quand aucun joueur n’est saisi', async () => {
    const b = base()
    b.joueurs = []
    creerApiFactice(b)
    const user = userEvent.setup()
    render(<EcranSaisie />)
    await user.selectOptions(await screen.findByLabelText('Match'), '5')
    expect(await screen.findByRole('form', { name: 'Nouveau joueur' })).toBeInTheDocument()
  })

  it('reste fermée s’il y a des joueurs, et s’ouvre à la demande', async () => {
    const { user } = await ouvrirFeuille()
    expect(screen.queryByRole('form', { name: 'Nouveau joueur' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gérer les joueurs' }))
    expect(screen.getByRole('form', { name: 'Nouveau joueur' })).toBeInTheDocument()
  })

  it('ajoute un joueur, qui devient sélectionnable dans la feuille', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.click(screen.getByRole('button', { name: 'Gérer les joueurs' }))
    const formulaire = screen.getByRole('form', { name: 'Nouveau joueur' })
    await user.type(within(formulaire).getByLabelText('Numéro'), '9')
    await user.type(within(formulaire).getByLabelText('Prénom'), 'Zoé')
    await user.type(within(formulaire).getByLabelText('Nom'), 'Pointue')
    await user.selectOptions(within(formulaire).getByLabelText('Poste'), 'POI')
    await user.click(within(formulaire).getByRole('button', { name: 'Ajouter le joueur' }))

    expect(api.appels('POST', '/api/joueurs/')[0].corps).toEqual({
      equipe: 1,
      numero: 9,
      prenom: 'Zoé',
      nom: 'Pointue',
      poste: 'POI',
    })
    await user.click(groupe('Action').getByRole('button', { name: 'Service' }))
    expect(await groupe('Serveur').findByRole('button', { name: 'Serveur #9 Zoé Pointue' })).toBeInTheDocument()
    expect(within(formulaire).getByLabelText('Numéro')).toHaveValue(null)
    expect(within(formulaire).getByLabelText('Poste')).toHaveValue('POI')
  })

  it('ajoute à l’équipe choisie', async () => {
    const { api, user } = await ouvrirFeuille()
    await user.click(screen.getByRole('button', { name: 'Gérer les joueurs' }))
    await user.click(groupe('Équipe à compléter').getByRole('button', { name: 'Ivry' }))
    const formulaire = screen.getByRole('form', { name: 'Nouveau joueur' })
    await user.type(within(formulaire).getByLabelText('Numéro'), '3')
    await user.type(within(formulaire).getByLabelText('Nom'), 'Noir')
    await user.click(within(formulaire).getByRole('button', { name: 'Ajouter le joueur' }))
    expect(api.appels('POST', '/api/joueurs/')[0].corps).toMatchObject({ equipe: 2, numero: 3 })
  })

  it('signale un numéro déjà pris', async () => {
    const { user } = await ouvrirFeuille()
    await user.click(screen.getByRole('button', { name: 'Gérer les joueurs' }))
    const formulaire = screen.getByRole('form', { name: 'Nouveau joueur' })
    await user.type(within(formulaire).getByLabelText('Numéro'), '10')
    await user.type(within(formulaire).getByLabelText('Nom'), 'Double')
    await user.click(within(formulaire).getByRole('button', { name: 'Ajouter le joueur' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce numéro est déjà pris dans cette équipe.')
  })

  it('les chiffres tapés dans le formulaire ne déclenchent pas de raccourci', async () => {
    const { user } = await ouvrirFeuille()
    await user.keyboard('p')
    await user.click(screen.getByRole('button', { name: 'Gérer les joueurs' }))
    await user.type(within(screen.getByRole('form', { name: 'Nouveau joueur' })).getByLabelText('Numéro'), '2')
    expect(groupe('Passe vers').getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })
})
