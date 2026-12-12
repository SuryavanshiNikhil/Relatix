import type { JSX } from 'react'
import { PRIMARY_NAV } from '../../data/navigation'
import { Container } from '../layout/Container'
import { useRelease } from '../release/ReleaseProvider'
import { LogoMark } from '../ui/LogoMark'

export function Header(): JSX.Element {
  const release = useRelease()
  const releaseLabel =
    release.status === 'ready'
      ? `${release.release.version} available`
      : release.status === 'loading'
        ? 'Checking release'
        : release.status === 'unavailable'
          ? 'Release unavailable'
          : 'Not yet published'
  return (
    <header className="site-header">
      <Container className="site-header__inner">
        <a aria-label="Relatix home Windows" className="brand" href="#top">
          <LogoMark />
          <span aria-hidden="true" className="brand__tag">
            Windows
          </span>
        </a>

        <nav aria-label="Primary" className="site-nav">
          <ul className="site-nav__list">
            {PRIMARY_NAV.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <a className="release-status" href="#availability">
          <span aria-hidden="true" className="release-status__dot" />
          {releaseLabel}
        </a>

        <details className="mobile-nav">
          <summary>Menu</summary>
          <nav aria-label="Mobile" className="mobile-nav__panel">
            <ul>
              {PRIMARY_NAV.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
              <li>
                <a href="#availability">Availability</a>
              </li>
            </ul>
          </nav>
        </details>
      </Container>
    </header>
  )
}
