import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { EnTete } from './EnTete'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('EnTete', () => {
  it('affiche le nom de l’application', () => {
    render(<EnTete />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('VolleyAnalytics')
  })

  it('part du thème sombre et propose le clair', () => {
    render(<EnTete />)
    const bouton = screen.getByRole('button', { name: 'Thème clair' })
    expect(bouton).toHaveAttribute('aria-pressed', 'false')
  })

  it('bascule le thème et le mémorise', async () => {
    render(<EnTete />)
    await userEvent.click(screen.getByRole('button', { name: 'Thème clair' }))

    expect(document.documentElement.dataset.theme).toBe('clair')
    expect(localStorage.getItem('volleyanalytics.theme')).toBe('clair')
    expect(screen.getByRole('button', { name: 'Thème sombre' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Thème sombre' }))
    expect(document.documentElement.dataset.theme).toBe('sombre')
  })

  it('reprend le thème mémorisé', () => {
    localStorage.setItem('volleyanalytics.theme', 'clair')
    render(<EnTete />)
    expect(screen.getByRole('button', { name: 'Thème sombre' })).toBeInTheDocument()
  })
})
