import type {
  ApiResponse,
  ExportOrientation,
  ExportPageSize,
  FileOpenResult,
  FileSaveResult,
  SaveExportInput,
} from '../../preload/types'

function unavailable(): ApiResponse<FileSaveResult> {
  return {
    ok: false,
    status: 501,
    error: {
      code: 'FILE_EXPORT_UNAVAILABLE',
      message: 'Native file export is unavailable in this session.',
    },
  }
}

function openUnavailable(): ApiResponse<FileOpenResult> {
  return {
    ok: false,
    status: 501,
    error: {
      code: 'FILE_IMPORT_UNAVAILABLE',
      message: 'Native file import is unavailable in this session.',
    },
  }
}

export class FileService {
  save(input: SaveExportInput): Promise<ApiResponse<FileSaveResult>> {
    return this.bridge()?.save(input) ?? Promise.resolve(unavailable())
  }

  exportPdf(
    suggestedName: string,
    svgMarkup: string,
    pageSize: ExportPageSize,
    orientation: ExportOrientation,
  ): Promise<ApiResponse<FileSaveResult>> {
    return (
      this.bridge()?.exportPdf({ suggestedName, svgMarkup, pageSize, orientation }) ??
      Promise.resolve(unavailable())
    )
  }

  openJson(): Promise<ApiResponse<FileOpenResult>> {
    return this.bridge()?.openJson() ?? Promise.resolve(openUnavailable())
  }

  private bridge() {
    return window.relatix?.file
  }
}
