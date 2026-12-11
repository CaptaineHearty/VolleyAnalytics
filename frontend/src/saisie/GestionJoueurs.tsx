import { useState, type FormEvent } from 'react'
import { ApiError, apiFetch } from '../api/client'
import type { Equipe, Joueur, Poste } from '../api/types'
import { POSTES, messagesErreur } from './libelles'

interface Props {
  equipes: Equipe[]
  joueurs: Joueur[]
  onAjoute: (joueur: Joueur) => void
}

const VIDE = { numero: '', prenom: '', nom: '', poste: '' as Poste }

/** Le seul conflit possible sur un joueur : numéro déjà pris dans l'équipe. */
function erreursAjout(erreur: unknown): string[] {
  if (erreur instanceof ApiError && erreur.status === 400) {
    const details = erreur.details as Record<string, unknown> | null
    if (details && 'non_field_errors' in details) return ['Ce numéro est déjà pris dans cette équipe.']
  }
  return messagesErreur(erreur)
}

/** Ajout des joueurs d'une équipe, sans passer par l'administration Django. */
export function GestionJoueurs({ equipes, joueurs, onAjoute }: Props) {
  const [equipe, setEquipe] = useState(equipes[0].id)
  const [champs, setChamps] = useState(VIDE)
  const [erreurs, setErreurs] = useState<string[]>([])
  const [envoi, setEnvoi] = useState(false)

  const modifier = (partiel: Partial<typeof VIDE>) => {
    setChamps({ ...champs, ...partiel })
    setErreurs([])
  }

  const ajouter = async (e: FormEvent) => {
    e.preventDefault()
    if (envoi) return
    setEnvoi(true)
    try {
      const joueur = await apiFetch<Joueur>('/api/joueurs/', {
        method: 'POST',
        body: JSON.stringify({
          equipe,
          numero: Number(champs.numero),
          prenom: champs.prenom.trim(),
          nom: champs.nom.trim(),
          poste: champs.poste,
        }),
      })
      onAjoute(joueur)
      // On garde le poste : on saisit souvent plusieurs joueurs du même poste à la suite.
      setChamps({ ...VIDE, poste: champs.poste })
      document.getElementById('nouveau-joueur-numero')?.focus()
    } catch (erreur) {
      setErreurs(erreursAjout(erreur))
    } finally {
      setEnvoi(false)
    }
  }

  const effectif = joueurs.filter((j) => j.equipe === equipe).sort((a, b) => a.numero - b.numero)
  const libellePoste = (p: Poste) => POSTES.find((x) => x.code === p)?.libelle

  return (
    <section className="gestion-joueurs" aria-label="Joueurs des équipes">
      <div className="groupe-choix" role="group" aria-label="Équipe à compléter">
        {equipes.map((eq) => (
          <button
            key={eq.id}
            type="button"
            className="choix"
            aria-pressed={equipe === eq.id}
            onClick={() => {
              setEquipe(eq.id)
              setErreurs([])
            }}
          >
            {eq.nom}
          </button>
        ))}
      </div>

      {effectif.length === 0 ? (
        <p className="aide">Aucun joueur pour l'instant.</p>
      ) : (
        <ul className="effectif" aria-label="Effectif">
          {effectif.map((j) => (
            <li key={j.id}>
              <span className="num">#{j.numero}</span> {`${j.prenom} ${j.nom}`.trim()}
              {j.poste && <span className="aide"> · {libellePoste(j.poste)}</span>}
            </li>
          ))}
        </ul>
      )}

      <form className="ajout-joueur" aria-label="Nouveau joueur" onSubmit={ajouter}>
        <label>
          Numéro
          <input
            id="nouveau-joueur-numero"
            type="number"
            min={0}
            max={99}
            required
            value={champs.numero}
            onChange={(e) => modifier({ numero: e.target.value })}
          />
        </label>
        <label>
          Prénom
          <input value={champs.prenom} maxLength={100} onChange={(e) => modifier({ prenom: e.target.value })} />
        </label>
        <label>
          Nom
          <input required value={champs.nom} maxLength={100} onChange={(e) => modifier({ nom: e.target.value })} />
        </label>
        <label>
          Poste
          <select value={champs.poste} onChange={(e) => modifier({ poste: e.target.value as Poste })}>
            <option value="">—</option>
            {POSTES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.libelle}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={envoi}>
          Ajouter le joueur
        </button>
      </form>

      {erreurs.map((m) => (
        <p key={m} role="alert" className="erreur">
          {m}
        </p>
      ))}
    </section>
  )
}
