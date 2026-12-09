import { HttpResponse } from '@angular/common/http';

export function triggerBlobDownload(response: HttpResponse<Blob>, fallbackFilename: string): void {
  const blob = response.body;
  if (!blob) {
    return;
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
