import type { JSX } from 'react'
import {
  formatFileSize,
  formatReleaseDate,
  releaseConfig,
} from '../../config/release'
import { useRelease } from '../release/ReleaseProvider'
import { Section } from '../layout/Section'
import { Reveal } from '../ui/Reveal'

const ENABLE_STEPS = [
  'Publish the repository and a GitHub Release with the Windows installer (.exe) attached.',
  'Set VITE_GITHUB_OWNER and VITE_GITHUB_REPO in the site build environment.',
  'Rebuild and redeploy the site — this section then resolves the latest release automatically.',
] as const

export function Availability(): JSX.Element {
  const release = useRelease()

  const distributionDetail =
    release.status === 'ready'
      ? `${release.release.version} · ${formatReleaseDate(release.release.publishedAt)}`
      : 'Not published'

  const specs = [
    { term: 'Platform', detail: 'Windows 10 / Windows 11, x64' },
    { term: 'Distribution', detail: distributionDetail },
    { term: 'Connectivity', detail: 'Offline by design' },
    { term: 'Project storage', detail: 'Local application data' },
  ]

  return (
    <Section
      className="section--availability"
      eyebrow="Availability"
      id="availability"
      index="08"
      intro="Relatix targets Windows 10 and Windows 11 on x64. The download below appears only when a published GitHub Release with a Windows installer exists."
      title="Available when it is actually available."
    >
      <Reveal>
        <div className="availability">
          <div className="availability__status" data-release-state={release.status}>
            {release.status === 'ready' ? (
              <>
                <p className="availability__state">
                  <span
                    aria-hidden="true"
                    className="availability__dot availability__dot--ready"
                  />
                  {release.release.version} is available
                </p>
                <p className="availability__note">
                  {release.release.fileName} · {formatFileSize(release.release.sizeBytes)} ·
                  Published {formatReleaseDate(release.release.publishedAt)}
                </p>
                {release.release.sha256 ? (
                  <p className="availability__checksum">
                    SHA-256&nbsp;&nbsp;{release.release.sha256}
                  </p>
                ) : null}
                <div className="availability__actions">
                  <a className="button button--primary" href={release.release.downloadUrl}>
                    Download for Windows
                  </a>
                  <a
                    className="button button--ghost"
                    href={release.release.notesUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Release notes
                  </a>
                </div>
              </>
            ) : release.status === 'loading' ? (
              <>
                <p className="availability__state" aria-live="polite">
                  <span aria-hidden="true" className="availability__dot" />
                  Checking for the latest release…
                </p>
                <p className="availability__note">
                  Looking up the published GitHub Release for this repository.
                </p>
              </>
            ) : release.status === 'unavailable' ? (
              <>
                <p className="availability__state">
                  <span aria-hidden="true" className="availability__dot" />
                  Release unavailable
                </p>
                <p className="availability__note">
                  The latest release could not be loaded, or it contains no Windows
                  installer. No download is offered until a published installer asset
                  exists.
                </p>
                {releaseConfig.releasesUrl ? (
                  <div className="availability__actions">
                    <a
                      className="button button--ghost"
                      href={releaseConfig.releasesUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      View releases on GitHub
                    </a>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <p className="availability__state">
                  <span aria-hidden="true" className="availability__dot" />
                  Not yet published
                </p>
                <p className="availability__note">
                  No installer is offered here. No download URL is fabricated, and no
                  release is implied before one exists.
                </p>
                <p className="availability__inactive">No release link is configured.</p>
                <p className="availability__steps-title">
                  What must happen before downloads are enabled:
                </p>
                <ol className="availability__steps">
                  {ENABLE_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </>
            )}
          </div>

          <dl className="availability__specs">
            {specs.map((spec) => (
              <div key={spec.term}>
                <dt>{spec.term}</dt>
                <dd>{spec.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>
    </Section>
  )
}
