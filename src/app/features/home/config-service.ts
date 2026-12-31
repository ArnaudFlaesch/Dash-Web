import { HttpErrorResponse } from "@angular/common/http";
import { DOCUMENT, inject, Service, signal } from "@angular/core";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { settleRequest } from "@shared/http/settle-request";
import { ConfigApi } from "./config-api";

/** Export (as a downloaded file) and import of the dashboard configuration. */
@Service({ autoProvided: false })
export class ConfigService {
  private readonly EXPORT_FILE_NAME = "dashboardConfig.json";

  private readonly ERROR_MESSAGES = {
    exportConfiguration: "Erreur lors de l'export de la configuration.",
    importConfiguration: "Erreur lors de l'import de la configuration."
  };

  private readonly configApi = inject(ConfigApi);
  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly document = inject(DOCUMENT);

  private readonly isUploadingState = signal(false);
  public readonly isUploading = this.isUploadingState.asReadonly();

  /** Downloads the configuration of the dashboard as a JSON file. */
  public downloadConfig(): void {
    this.configApi.exportConfig().subscribe({
      next: (response) => {
        this.downloadFile(response);
      },
      error: (error: HttpErrorResponse) => {
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.exportConfiguration);
      }
    });
  }

  /**
   * Imports a configuration file, resolves to true once it is imported.
   * A configuration already being imported is not sent again.
   */
  public importConfig(file: File): Promise<boolean> {
    if (this.isUploadingState()) {
      return Promise.resolve(false);
    }
    this.isUploadingState.set(true);
    // Still uploading once imported, until the page is reloaded
    return settleRequest(
      this.configApi.importConfig(file),
      () => undefined,
      (error) => {
        this.isUploadingState.set(false);
        this.errorHandlerService.handleError(error, this.ERROR_MESSAGES.importConfiguration);
      }
    );
  }

  private downloadFile(file: Blob): void {
    const downloadLink = this.document.createElement("a");
    downloadLink.href = URL.createObjectURL(file);
    downloadLink.download = this.EXPORT_FILE_NAME;
    this.document.body.appendChild(downloadLink);
    downloadLink.click();
    URL.revokeObjectURL(downloadLink.href);
    downloadLink.remove();
  }
}
