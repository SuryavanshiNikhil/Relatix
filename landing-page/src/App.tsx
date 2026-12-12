import type { JSX } from 'react'
import { Footer } from './components/layout/Footer'
import { ReleaseProvider } from './components/release/ReleaseProvider'
import { Header } from './components/layout/Header'
import { Availability } from './components/sections/Availability'
import { Faq } from './components/sections/Faq'
import { Features } from './components/sections/Features'
import { FinalCta } from './components/sections/FinalCta'
import { Hero } from './components/sections/Hero'
import { NotationShowcase } from './components/sections/NotationShowcase'
import { Outputs } from './components/sections/Outputs'
import { Principles } from './components/sections/Principles'
import { ProductShowcase } from './components/sections/ProductShowcase'
import { ProofStrip } from './components/sections/ProofStrip'
import { Validation } from './components/sections/Validation'
import { Workflow } from './components/sections/Workflow'

export function App(): JSX.Element {
  return (
    <ReleaseProvider>
      <div className="site" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <ProofStrip />
        <NotationShowcase />
        <Workflow />
        <Features />
        <ProductShowcase />
        <Outputs />
        <Validation />
        <Principles />
        <Availability />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      </div>
    </ReleaseProvider>
  )
}
