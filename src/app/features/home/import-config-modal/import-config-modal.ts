import { Component, inject, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import {
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle
} from "@angular/material/dialog";
import { ConfigService } from "@features/home/config-service";

@Component({
  selector: "dash-import-config-modal",
  templateUrl: "./import-config-modal.html",
  providers: [ConfigService],
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatDialogClose]
})
export class ImportConfigModal {
  protected readonly labels = {
    importConfig: "Importer la configuration",
    selectConfigFile: "Sélectionner un fichier de configuration",
    cancel: "Annuler",
    upload: "Importer"
  };

  public readonly fileToUpload = signal<File | null>(null);
  private readonly configService = inject(ConfigService);
  public readonly isUploading = this.configService.isUploading;

  private readonly dialogRef = inject<MatDialogRef<ImportConfigModal>>(MatDialogRef);

  public selectFile(event: Event): void {
    // No file when the selection is cleared
    this.fileToUpload.set((event.target as HTMLInputElement).files?.[0] ?? null);
  }

  public async upload(): Promise<void> {
    const file = this.fileToUpload();
    // The configuration is only imported once, even if the button is clicked again meanwhile
    if (file && (await this.configService.importConfig(file))) {
      this.dialogRef.close();
      window.location.reload();
    }
  }
}
