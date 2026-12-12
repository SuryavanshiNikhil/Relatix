import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProjectSummary } from '../../src/preload/types'
import {
  ProjectManager,
  type DeleteProjectResult,
} from '../../src/renderer/features/projects/ProjectManager'
import { projectStore } from '../../src/renderer/store/projectStore'

const first: ProjectSummary = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'University',
  description: 'Student records',
  revision: 2,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
}

const second: ProjectSummary = {
  id: '223e4567-e89b-42d3-a456-426614174000',
  name: 'Library',
  description: 'Book loans',
  revision: 1,
  createdAt: '2026-11-21T00:00:00Z',
  updatedAt: '2026-11-21T00:00:00Z',
}

async function seedProjects(projects: ProjectSummary[]): Promise<void> {
  window.relatix = {
    api: {
      request: vi.fn().mockResolvedValue({ ok: true, status: 200, data: projects }),
    },
  }
  await projectStore.list()
}

function renderManager(
  onDeleteProject: (projectId: string) => Promise<DeleteProjectResult> = vi
    .fn()
    .mockResolvedValue({ ok: true }),
): { onDeleteProject: ReturnType<typeof vi.fn> } {
  const deleteSpy = vi.fn(onDeleteProject)
  render(
    <ProjectManager
      currentProjectId={null}
      onBack={vi.fn()}
      onDeleteProject={deleteSpy}
      onNewProject={vi.fn()}
      onOpenProject={vi.fn()}
      onRefresh={vi.fn()}
    />,
  )
  return { onDeleteProject: deleteSpy }
}

describe('ProjectManager delete flow', () => {
  beforeEach(async () => {
    await seedProjects([])
  })

  it('asks for confirmation, focuses Cancel, and does nothing when cancelled', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))

    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(`Delete “${first.name}”?`)
    expect(dialog).toHaveTextContent('cannot be undone')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(onDeleteProject).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onDeleteProject).not.toHaveBeenCalled()
  })

  it('deletes the selected project after confirmation and closes the dialog', async () => {
    await seedProjects([first, second])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${second.name}` }))
    await user.click(screen.getByRole('button', { name: `Delete ${second.name} permanently` }))

    expect(onDeleteProject).toHaveBeenCalledTimes(1)
    expect(onDeleteProject).toHaveBeenCalledWith(second.id)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows an actionable error and keeps the dialog open when deletion fails', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    renderManager(
      vi.fn().mockResolvedValue({
        ok: false,
        message: 'This project changed since the list was loaded. Refresh the list and try again.',
      }),
    )

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))
    await user.click(screen.getByRole('button', { name: `Delete ${first.name} permanently` }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This project changed since the list was loaded.',
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Delete ${first.name} permanently` })).toBeEnabled()
    expect(screen.getByRole('button', { name: `Delete ${first.name}` })).toBeInTheDocument()
  })

  it('closes the confirmation with Escape', async () => {
    await seedProjects([first])
    const user = userEvent.setup()
    const { onDeleteProject } = renderManager()

    await user.click(screen.getByRole('button', { name: `Delete ${first.name}` }))
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onDeleteProject).not.toHaveBeenCalled()
  })
})
