import { EnTete } from './components/EnTete'
import { StatutConnexion } from './components/StatutConnexion'
import { EcranSaisie } from './saisie/EcranSaisie'

function App() {
  return (
    <>
      <EnTete />
      <main>
        <StatutConnexion>
          <EcranSaisie />
        </StatutConnexion>
      </main>
    </>
  )
}

export default App
