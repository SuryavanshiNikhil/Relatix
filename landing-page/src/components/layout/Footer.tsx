import type { JSX } from 'react'
import { FOOTER_NAV } from '../../data/navigation'
import { Container } from '../layout/Container'
import { LogoMark } from '../ui/LogoMark'

export function Footer(): JSX.Element {
  return (
    <footer className="site-footer">
      <Container>
        <div className="site-footer__top">
          <div className="site-footer__identity">
            <a aria-label="Relatix home" className="brand" href="#top">
              <LogoMark />
            </a>
            <p>
              Editable Chen ER diagrams, validated schemas, and deterministic SQLite DDL for
              Windows.
            </p>
          </div>

          <div className="site-footer__nav">
            {FOOTER_NAV.map((group) => (
              <nav aria-label={group.title} key={group.title}>
                <p className="site-footer__title">{group.title}</p>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="site-footer__base">
          <p>© 2026 Relatix</p>
          <p>No AI · Offline · SVG-native · Windows 10/11 x64</p>
        </div>
      </Container>
    </footer>
  )
}
