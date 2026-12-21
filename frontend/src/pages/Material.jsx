import PageClosing from '../components/common/PageClosing.jsx'
import LandingSockShapes from '../components/landing/LandingSockShapes.jsx'
import CuffTypes from '../components/material/CuffTypes.jsx'
import KnitTypes from '../components/material/KnitTypes.jsx'
import MaterialHero from '../components/material/MaterialHero.jsx'
import MaterialFibres from '../components/material/MaterialFibres.jsx'
import MaterialIntro from '../components/material/MaterialIntro.jsx'

// Material page in the Ihle design: hero, "Our materials", the five yarns (catalogue), knit types, cuffs, the sock shapes (moved here from
// the home page) and a closing call to action.
export default function Material() {
  return (
    <div className="lp">
      <MaterialHero />
      <MaterialIntro />
      <MaterialFibres />
      <KnitTypes />
      <CuffTypes />
      <LandingSockShapes />
      <PageClosing />
    </div>
  )
}
